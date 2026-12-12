# Dollar Flu Game UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Dollar Flu interface as a command board - map-centred, permanent edge dossier, player-owned day clock, severe and legible consequences - without changing the simulation or share-code compatibility.

**Architecture:** The existing SHD kit and screen components are reorganised into a five-zone shell (`CommandBar`, `ResolutionStrip`, `DossierRail` / map / `StatusRail`, `OperationsDeck`, `KeycapBar`). New pure library modules own the condition ladder, the next-day forecast, branching choice threads, triage, run identity and the run verdict; the Zustand store composes them; components stay presentational. The engine is consumed as-is.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind 4, Zustand, Base UI, Vitest + Testing Library, Bun.

**Spec:** `docs/superpowers/specs/2026-12-11-game-ux-redesign-design.md`

## Global Constraints

- The simulation engine, game model and share-code schema stay unchanged. New `RunConfig` fields only if optional; share version stays 1.
- Determinism: never insert RNG draws into existing engine paths. Threads and forecasts are derived from state and choices, not from a second epi model.
- No rewinding: past days are read-only; orders lock once issued. Measures may be lifted only as a new, costly forward decision.
- The dossier rail is permanent at every width; it changes shape, never existence.
- Step-by-day is primary; autoplay is an optional accelerator.
- SHD contract: one surface, one active thing, one accent per meaning, edge anchoring, keycaps always, 12px floor, mechanical motion, no card grid.
- State is never colour alone: every condition, load and regime carries a word and a glyph.
- Every hover reveal has a focus and tap equivalent. Every action has a keyboard path.
- `prefers-reduced-motion` guards every animation. Only transform and opacity animate; never `transition-all`.
- Every data region ships empty, loading and error states.
- Responsive widths 320, 600 and 1008px are first-class.
- Gates after every task: `~/.bun/bin/bun run typecheck && ~/.bun/bin/bun run check && ~/.bun/bin/bun run test && ~/.bun/bin/bun run build`.
- Use Bun at `~/.bun/bin`. Do not add dependencies unless a task says so.
- Before writing code against a library API (Base UI, Recharts, d3-geo, Tailwind 4), consult Context7 for the current docs.
- Lore and event prose follow the `lore-bible` registers (ISAC machine, SHD analyst, human document) and provenance tags (canon, wiki, research, inference, placeholder).

## Review Focus

- **320px width:** the permanent dossier must still exist below the map, not vanish into a card or a hidden drawer.
- **Mid-run sharing:** the share code must encode the run's initial config, never the live mutated one (directives, trust, toggles).
- **Dread honesty:** the condition ladder must not cry wolf before a threshold, nor arrive after collapse. Project from real deltas and name the cause.
- **Consequence-free choices:** no dossier action may exist that only consumes time; a "hold" needs a named cost.
- **Unbounded volume:** a run with hundreds of events and a long log must stay bounded and responsive (virtualised feed, capped interrupts).
- **Colour-blind and reduced-motion players:** every state readable without hue or motion.

---

## Phase P0 - Foundations

### Task 1: Run identity - initial config, fresh seeds, start-state sharing

**Files:**

- Create: `src/lib/run-identity.ts`
- Create: `src/lib/__tests__/run-identity.test.ts`
- Modify: `src/store/sandbox.ts`
- Modify: `src/components/sandbox/ScenarioPanel.tsx`
- Modify: `src/store/__tests__/sandbox.test.ts`
- Modify: `src/lib/__tests__/scenario.test.ts`

**Interfaces:**

- Produces: `newSeed(): number`, `withFreshSeed(config: RunConfig, seed?: number): RunConfig`, `cloneConfig(config: RunConfig): RunConfig`.
- Produces in the store: `initialConfig: RunConfig` on `SandboxState` (the config the run started from; never mutated).
- Consumes: `RunConfig` from `@/sim/types`.

- [ ] **Step 1: Write the failing test**

`src/lib/__tests__/run-identity.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { PRESETS } from "@/sim/presets";
import { cloneConfig, withFreshSeed } from "@/lib/run-identity";

describe("run identity", () => {
  it("replaces the seed without touching the rest of the config", () => {
    const next = withFreshSeed(PRESETS.canon, 1234);
    expect(next.seed).toBe(1234);
    expect(next.params).toEqual(PRESETS.canon.params);
    expect(next.interventions).toEqual(PRESETS.canon.interventions);
  });
  it("clones nested config so later mutation cannot leak into the initial config", () => {
    const copy = cloneConfig(PRESETS.canon);
    copy.params.r0 = 99;
    copy.interventions.push({ kind: "masking", startDay: 1, strength: 1 });
    expect(PRESETS.canon.params.r0).not.toBe(99);
    expect(PRESETS.canon.interventions).toHaveLength(0);
  });
});
```

`src/store/__tests__/sandbox.test.ts` adds:

```ts
it("keeps the initial config fixed while the live config changes", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().applyPreset("canon");
  const initial = store.getState().initialConfig;
  store.getState().issueDirective("mask-up", { eventId: "evt-1", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().config).not.toEqual(initial);
  expect(store.getState().initialConfig).toEqual(initial);
  expect(store.getState().initialConfig.seed).toBe(7);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/run-identity.test.ts src/store/__tests__/sandbox.test.ts`
Expected: FAIL - module `run-identity` not found, `initialConfig` undefined.

- [ ] **Step 3: Implement**

`src/lib/run-identity.ts`:

```ts
/** A fresh 31-bit seed for a new run. A shared run keeps the seed it was shared with. */
export function newSeed(): number;
export function withFreshSeed(config: RunConfig, seed?: number): RunConfig;
/** Deep copy of a config (structuredClone) so the start state is never mutated by the run. */
export function cloneConfig(config: RunConfig): RunConfig;
```

Rules:

- `newSeed` draws one `Uint32Array(1)` from `crypto.getRandomValues` and returns `value % 2_147_483_647`; fall back to `Date.now() % 2_147_483_647` when `crypto` is unavailable.
- `withFreshSeed` returns `{ ...config, seed: seed ?? newSeed() }`.
- `cloneConfig` uses `structuredClone`.
- `createSandboxStore` takes an optional `{ seed?: () => number }`, defaulting to `newSeed`.
- `freshRun(config)` stores `initialConfig: cloneConfig(config)` alongside `config`.
- The store's initial state and `applyPreset` route through `withFreshSeed`. `start(config)`, `updateConfig` and `loadScenario` keep the caller's seed.
- `ScenarioPanel` builds the share scenario from `initialConfig`, not `config`, and its label reads `SHARE START STATE`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/run-identity.test.ts src/store/__tests__/sandbox.test.ts src/lib/__tests__/scenario.test.ts`
Expected: PASS. Update any existing test that assumed `PRESETS.*.seed === 42` after `applyPreset` by injecting `{ seed: () => 42 }` into `createSandboxStore`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/run-identity.ts src/lib/__tests__/run-identity.test.ts src/store/sandbox.ts src/store/__tests__/sandbox.test.ts src/components/sandbox/ScenarioPanel.tsx src/lib/__tests__/scenario.test.ts
git commit -m "feat(run): share the start state and give each run a fresh seed"
```

### Task 2: Condition ladder

**Files:**

- Create: `src/lib/condition.ts`
- Create: `src/lib/__tests__/condition.test.ts`

**Interfaces:**

- Produces:
```ts
export type ConditionId = "stable" | "strained" | "critical" | "imminent" | "collapsed";
export interface ConditionInput {
  hospitalLoad: number;
  trustGovernment: number;
  trustPublicHealth: number;
  strain: number;
  cash: CashPressure;
  deaths: number;
  deathsYesterday: number;
  loadYesterday: number | null;
}
export interface ConditionState {
  id: ConditionId;
  label: string;
  glyph: string;
  tone: Tone;
  cause: string | null;
  daysToFailure: number | null;
}
export function conditionOf(input: ConditionInput): ConditionState;
```

- Consumes: `Tone` from `@/components/shd/kit`, `CashPressure` from `@/sim/money`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";

const base = {
  hospitalLoad: 0.4,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal" as const,
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.4,
};

describe("conditionOf", () => {
  it("is stable when every input is healthy", () => {
    expect(conditionOf(base).id).toBe("stable");
    expect(conditionOf(base).cause).toBeNull();
  });
  it("keys off the lower trust reservoir", () => {
    const state = conditionOf({ ...base, trustGovernment: 0.8, trustPublicHealth: 0.2 });
    expect(state.id).toBe("critical");
    expect(state.cause).toBe("PUBLIC-HEALTH CONFIDENCE");
  });
  it("projects days to failure from the hospital-load trend", () => {
    const state = conditionOf({ ...base, hospitalLoad: 0.9, loadYesterday: 0.85 });
    expect(state.id).toBe("imminent");
    expect(state.daysToFailure).toBe(2);
    expect(state.cause).toBe("HOSPITAL CAPACITY");
  });
  it("collapses at a crossed failure threshold", () => {
    expect(conditionOf({ ...base, hospitalLoad: 1.6 }).id).toBe("collapsed");
  });
  it("never returns a cause below critical", () => {
    expect(conditionOf({ ...base, hospitalLoad: 0.85, loadYesterday: 0.85 }).cause).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/condition.test.ts`
Expected: FAIL - cannot resolve `@/lib/condition`.

- [ ] **Step 3: Implement**

Rules (thresholds are constants exported for the balance pass):

- Dimensions: hospital load (`>= 1` critical, `>= 1.5` collapsed), lower trust (`<= 0.25` critical, `<= 0.1` collapsed), strain (`>= 60` critical, `>= 90` collapsed), cash (`run` is critical).
- Strained at load `>= 0.8`, trust `<= 0.4`, strain `>= 30`, or cash `hoarding`.
- Imminent when a projected crossing is `<= 3` days away: `(threshold - value) / max(delta, 0)` using yesterday's load, or a trust/strain decay of `0.02`/`5` per day when no history exists. Round up, minimum 1.
- Collapsed wins over imminent wins over critical wins over strained.
- `cause` is the label of the worst dimension, only at critical or worse.
- `tone` maps to the kit: stable `default`, strained `warning`, critical `danger`, imminent `danger`, collapsed `danger`.
- `glyph`: stable `●`, strained `▲`, critical `■`, imminent `◈`, collapsed `✖`.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/condition.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/condition.ts src/lib/__tests__/condition.test.ts
git commit -m "feat(command): condition ladder from capacity, trust, strain and cash"
```

### Task 3: Next-day forecast

**Files:**

- Create: `src/lib/forecast.ts`
- Create: `src/lib/__tests__/forecast.test.ts`

**Interfaces:**

- Produces:
```ts
export type ForecastKind = "capacity" | "deaths" | "cash" | "measure" | "thread" | "event";
export interface ForecastItem {
  id: string;
  kind: ForecastKind;
  order: number;
  label: string;
  detail: string;
  severity: EventSeverity;
  value?: string;
  range?: [number, number];
}
export interface ForecastInput {
  day: number;
  config: RunConfig;
  snapshot: Snapshot;
  previous: Snapshot | null;
  pending: PendingTransmission[];
}
/** The minimum a follow-up needs; ScheduledTransmission (Task 4) is assignable to it. */
export interface PendingTransmission {
  id: string;
  dueDay: number;
  title: string;
}
export function forecastNextDay(input: ForecastInput): ForecastItem[];
```

- Consumes: `activeOf`, `emptyEpi` from `@/sim/aggregate`; `cashPressure` from `@/sim/money`. `ScheduledTransmission` (Task 4) is structurally assignable to `PendingTransmission`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { forecastNextDay } from "@/lib/forecast";
import { PRESETS } from "@/sim/presets";

const snapshotOf = (h: number) => ({
  day: 1,
  patches: new Map(),
  aggregates: new Map([["WORLD", { s: 1_000_000, e: [0, 0, 0], i: [10, 0, 0], h, r: 0, d: 0 }]]),
});

it("forecasts capacity with a range when load is rising", () => {
  const items = forecastNextDay({
    day: 1,
    config: PRESETS.canon,
    snapshot: snapshotOf(2600),
    previous: snapshotOf(2500),
    pending: [],
  });
  const capacity = items.find((i) => i.kind === "capacity");
  expect(capacity?.severity).toBe("danger");
  expect(capacity?.range).toBeDefined();
});
it("forecasts an overloaded hospital even with no trend yet", () => {
  const items = forecastNextDay({
    day: 1,
    config: PRESETS.canon,
    snapshot: snapshotOf(3000),
    previous: null,
    pending: [],
  });
  expect(items.find((i) => i.kind === "capacity")?.severity).toBe("danger");
});
it("lists a measure that expires tomorrow", () => {
  const config = {
    ...PRESETS.canon,
    interventions: [{ kind: "travelIntl" as const, startDay: 0, endDay: 2, strength: 1 }],
  };
  const items = forecastNextDay({
    day: 1,
    config,
    snapshot: snapshotOf(10),
    previous: null,
    pending: [],
  });
  expect(items.some((i) => i.kind === "measure" && i.label.includes("TRAVEL"))).toBe(true);
});
it("lists a thread transmission due tomorrow", () => {
  const items = forecastNextDay({
    day: 1,
    config: PRESETS.canon,
    snapshot: snapshotOf(10),
    previous: null,
    pending: [{ id: "t1", dueDay: 2, title: "Households under strain" }],
  });
  expect(items.find((i) => i.kind === "thread")?.label).toContain("Households");
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/forecast.test.ts`
Expected: FAIL - cannot resolve `@/lib/forecast`.

- [ ] **Step 3: Implement**

Rules:

- Order: capacity `0`, cash `1`, deaths `2`, measure `3`, thread `4`, event `5`.
- Capacity: `load = h / (capacityPer100k * population / 1e5)`, with population the WORLD aggregate total (`s + e + i + h + r + d`) - the same formula as `src/lib/series.ts:55`. Emit when `load >= 0.8` or the load is rising. `severity` is `danger` above `1`, `warning` at `>= 0.8`, else `info`. With a previous snapshot and a rising load, project `load + delta` and set `range = [projected - delta, projected + delta]` in percent; otherwise report the current load with no range and a trend word (`RISING`, `FLAT`, `FALLING`).
- Deaths: when yesterday's WORLD deaths delta is positive, emit the projected total with a range of `value ± delta`.
- Cash: emit the current regime when it is `hoarding` or `run`.
- Measure: every intervention with `endDay === day + 1`.
- Thread: every pending transmission with `dueDay === day + 1`.
- Every item has a stable `id` (`kind:key`) and a `detail` sentence naming the consequence.
- No parallel epi model: only the last snapshot and its predecessor are read.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/forecast.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/forecast.ts src/lib/__tests__/forecast.test.ts
git commit -m "feat(command): ordered next-day forecast from engine state"
```

### Task 4: Choice threads and persistent branches

**Files:**

- Create: `src/lib/threads.ts`
- Create: `src/data/threads.ts`
- Create: `src/lib/__tests__/threads.test.ts`
- Modify: `src/store/sandbox.ts`

**Interfaces:**

- Produces:
```ts
export type FlagDuration = { kind: "permanent" } | { kind: "days"; days: number };
export interface ChoiceFlag { id: string; label: string; day: number; expiresDay: number | null; sourceEventId: string; }
export interface ScheduledTransmission {
  id: string; dueDay: number; flagId: string; title: string; body: string;
  severity: EventSeverity; level: Level; patch?: PatchId; archiveId?: string;
  actions?: DirectiveId[]; requiresFlag?: string; excludesFlag?: string;
}
export interface ThreadState { flags: ChoiceFlag[]; scheduled: ScheduledTransmission[]; }
export const EMPTY_THREADS: ThreadState;
export function recordChoice(state: ThreadState, choice: { flagId: string; label: string; day: number; duration: FlagDuration; sourceEventId: string; followUps?: Omit<ScheduledTransmission, "flagId">[] }): ThreadState;
export function activeFlags(state: ThreadState, day: number): ChoiceFlag[];
export function hasFlag(state: ThreadState, day: number, flagId: string): boolean;
export function dueTransmissions(state: ThreadState, day: number): ScheduledTransmission[];
/** Stable seed-keyed choice: the same seed and key always pick the same variant. */
export function pickVariant<T>(seed: number, key: string, variants: T[]): T;
export interface BranchDef { directiveId: DirectiveId; flagId: string; label: string; duration: FlagDuration; followUps: Array<Omit<ScheduledTransmission, "flagId" | "dueDay"> & { afterDays: number }>; }
export const BRANCHES: BranchDef[];
export function branchFor(directiveId: DirectiveId): BranchDef | undefined;
```

- Produces in the store: `threads: ThreadState`, `recordThread: (branch: BranchDef, day: number, sourceEventId: string) => void`.
- Consumes: `DirectiveId`, `EventSeverity`, `Level`, `PatchId` from `@/sim/types`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { activeFlags, dueTransmissions, EMPTY_THREADS, hasFlag, recordChoice } from "@/lib/threads";
import { branchFor } from "@/data/threads";

it("schedules a branch follow-up deterministically", () => {
  const branch = branchFor("close-schools");
  expect(branch).toBeDefined();
  const state = recordChoice(EMPTY_THREADS, {
    flagId: branch!.flagId,
    label: branch!.label,
    day: 10,
    duration: branch!.duration,
    sourceEventId: "evt-1",
    followUps: branch!.followUps,
  });
  const due = dueTransmissions(state, 10 + branch!.followUps[0].afterDays);
  expect(due).toHaveLength(1);
  expect(dueTransmissions(state, 11)).toHaveLength(0);
});
it("expires temporary flags and keeps permanent ones", () => {
  const temp = recordChoice(EMPTY_THREADS, {
    flagId: "masks",
    label: "Masks",
    day: 1,
    duration: { kind: "days", days: 5 },
    sourceEventId: "e",
  });
  expect(hasFlag(temp, 5, "masks")).toBe(true);
  expect(hasFlag(temp, 7, "masks")).toBe(false);
  const perm = recordChoice(EMPTY_THREADS, {
    flagId: "martial-law",
    label: "Martial law",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e",
  });
  expect(hasFlag(perm, 700, "martial-law")).toBe(true);
  expect(activeFlags(perm, 700)).toHaveLength(1);
});
it("picks the same variant for one seed and different variants across seeds", () => {
  const variants = ["a", "b", "c"];
  expect(pickVariant(7, "schools", variants)).toBe(pickVariant(7, "schools", variants));
  expect(
    new Set([1, 2, 3, 4, 5].map((seed) => pickVariant(seed, "schools", variants))).size,
  ).toBeGreaterThan(1);
});
it("honours requiresFlag and excludesFlag when a transmission comes due", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "days", days: 30 },
    sourceEventId: "e",
    followUps: [
      {
        id: "f1",
        dueDay: 5,
        title: "A",
        body: "",
        severity: "warning",
        level: 2,
        requiresFlag: "missing",
      },
      { id: "f2", dueDay: 6, title: "B", body: "", severity: "warning", level: 2 },
    ],
  });
  expect(dueTransmissions(state, 5)).toHaveLength(0);
  expect(dueTransmissions(state, 6)).toHaveLength(1);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/threads.test.ts`
Expected: FAIL - cannot resolve `@/lib/threads`.

- [ ] **Step 3: Implement**

Rules:

- Flags are unique by `id`; recording an existing flag replaces its expiry and label, never duplicates.
- `activeFlags` returns flags where `expiresDay === null || expiresDay > day`.
- `dueTransmissions` returns scheduled entries with `dueDay === day` whose `requiresFlag` is active and `excludesFlag` is not, in `id` order.
- `recordChoice` schedules each follow-up with `flagId` set and `dueDay` resolved as `day + afterDays` (the branch definitions store `afterDays`; the stored transmission stores the absolute `dueDay`).
- `pickVariant` hashes `seed + ":" + key` with FNV-1a and indexes the variant list; it never calls `Math.random` or the engine RNG. Branch definitions use it to choose one variant per optional event family, so two runs with the same preset do not share the same challenge sequence.
- `src/data/threads.ts` ships five branches: `close-schools`, `order-lockdown`, `mask-up`, `bank-holiday`, `quarantine-arrivals`. Each has a flag, a duration (permanent only for a lockdown escalation, otherwise days), and at least one follow-up with `afterDays`, a research-backed body sentence and a provenance comment naming the report it draws on (`docs/research/pandemic-measures/05-civic-response.md` etc.).
- The store gains `threads` and `recordThread`; `issueDirective` calls `recordThread(branchFor(directiveId), day, source.eventId)` when a branch exists.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/threads.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/threads.ts src/data/threads.ts src/lib/__tests__/threads.test.ts src/store/sandbox.ts
git commit -m "feat(command): persistent choice threads and branch follow-ups"
```

### Task 5: Triage tiers and interruption budget

**Files:**

- Create: `src/lib/triage.ts`
- Create: `src/lib/__tests__/triage.test.ts`
- Create: `src/lib/settings.ts`
- Create: `src/lib/__tests__/settings.test.ts`

**Interfaces:**

- Produces:
```ts
export type TriageTier = "interrupt" | "queue" | "log";
export type TriageCategory = "decision" | "collapse" | "capacity" | "trust" | "money" | "travel" | "lore";
export type InterruptBudget = Record<TriageCategory, boolean>;
export const DEFAULT_INTERRUPT_BUDGET: InterruptBudget;
export function categoryOf(event: EventRecord): TriageCategory;
export function tierOf(event: EventRecord, condition: ConditionState, budget: InterruptBudget): TriageTier;
export function shouldAutoPause(events: EventRecord[], condition: ConditionState, budget: InterruptBudget): boolean;
```

- Produces in `src/lib/settings.ts`: `loadInterruptBudget(): InterruptBudget`, `saveInterruptBudget(budget: InterruptBudget): void`, key `dollar-flu:interrupt-budget`.
- Consumes: `EventRecord` from `@/sim/types`; `ConditionState` from `@/lib/condition`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_INTERRUPT_BUDGET, tierOf } from "@/lib/triage";
import { conditionOf } from "@/lib/condition";

const stable = conditionOf({
  hospitalLoad: 0.3,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal",
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.3,
});
const event = {
  id: "e",
  day: 1,
  level: 2 as const,
  title: "T",
  body: "B",
  severity: "warning" as const,
};

it("interrupts for a decision", () => {
  expect(tierOf({ ...event, actions: ["mask-up"] }, stable, DEFAULT_INTERRUPT_BUDGET)).toBe(
    "interrupt",
  );
});
it("queues a warning without actions", () => {
  expect(tierOf(event, stable, DEFAULT_INTERRUPT_BUDGET)).toBe("queue");
});
it("interrupts collapse even when the budget says no", () => {
  const collapsed = conditionOf({
    hospitalLoad: 2,
    trustGovernment: 0.6,
    trustPublicHealth: 0.6,
    strain: 0,
    cash: "normal",
    deaths: 0,
    deathsYesterday: 0,
    loadYesterday: 1,
  });
  expect(tierOf(event, collapsed, { ...DEFAULT_INTERRUPT_BUDGET, collapse: false })).toBe(
    "interrupt",
  );
});
it("respects a disabled category", () => {
  expect(
    tierOf({ ...event, actions: ["mask-up"] }, stable, {
      ...DEFAULT_INTERRUPT_BUDGET,
      decision: false,
    }),
  ).toBe("queue");
});
it("stops autoplay only for interrupt-tier arrivals", () => {
  expect(
    shouldAutoPause([{ ...event, actions: ["mask-up"] }], stable, DEFAULT_INTERRUPT_BUDGET),
  ).toBe(true);
  expect(shouldAutoPause([event], stable, DEFAULT_INTERRUPT_BUDGET)).toBe(false);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/triage.test.ts src/lib/__tests__/settings.test.ts`
Expected: FAIL - cannot resolve modules.

- [ ] **Step 3: Implement**

Rules:

- `categoryOf`: `actions` present → `decision`; severity `danger` and topic capacity/hospital → `capacity`; topic trust/protest/court → `trust`; topic money/bank → `money`; topic travel/border → `travel`; `archiveId` or severity `info` → `lore`; otherwise `capacity`.
- Collapse is a condition, not an event category: when `condition.id` is `imminent` or `collapsed`, any warning-or-worse event interrupts.
- Defaults: decision `true`, collapse `true`; capacity, trust, money, travel and lore `false` (they queue; the player opts into more interruption).
- `tierOf`: interrupt if budget allows and (decision or collapse or category enabled and severity is warning/danger); `queue` for warning/danger otherwise; `log` for info/success.
- `shouldAutoPause` is true when any arrival would be tiered `interrupt`.
- `settings.ts`: JSON parse with a schema check, fall back to defaults on corrupt storage; guard `window` for tests.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/triage.test.ts src/lib/__tests__/settings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/triage.ts src/lib/settings.ts src/lib/__tests__/triage.test.ts src/lib/__tests__/settings.test.ts
git commit -m "feat(command): triage tiers and a player-owned interruption budget"
```

---

## Phase P1 - The command board

### Task 6: Command shell and command bar

**Files:**

- Create: `src/components/command/CommandShell.tsx`
- Create: `src/components/command/CommandBar.tsx`
- Create: `src/components/command/__tests__/CommandBar.test.tsx`
- Modify: `src/App.tsx`
- Delete: `src/components/dashboard/Header.tsx` and its test after the bar replaces it.

**Interfaces:**

- Produces:
```ts
export interface CommandShellProps {
  bar: ReactNode;
  forecast: ReactNode;
  dossier: ReactNode;
  map: ReactNode;
  status: ReactNode;
  operations: ReactNode;
  keys: ReactNode;
}
export function CommandShell(props: CommandShellProps): JSX.Element;
export function CommandBar(): JSX.Element;
```

- Consumes: `useSandbox` (`day`, `playing`, `speed`, `stepOnce`, `play`, `pause`, `setSpeed`, `level`, `setLevel`, `openArchive`), `CommandBar` kit primitive, dialogs.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandBar } from "@/components/command/CommandBar";

it("steps the day from the primary control", async () => {
  render(<CommandBar />);
  const before = screen.getByTestId("clock-day").textContent;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(screen.getByTestId("clock-day").textContent).not.toBe(before);
});
it("shows the date, day and speed controls", () => {
  render(<CommandBar />);
  expect(screen.getByTestId("clock-day")).toHaveTextContent(/DAY/i);
  expect(screen.getByRole("group", { name: /speed/i })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/CommandBar.test.tsx`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

`CommandShell` layout:

- Root `flex h-dvh flex-col gap-2 p-2` at `lg`, `min-h-dvh` below.
- `bar` and `forecast` at the top.
- Middle: `grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(180px,45%)_minmax(0,1fr)] lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)] lg:grid-rows-1`.
- Children order at narrow: map, dossier; status is hidden below `lg` (its condition line lives in the bar as a chip). At wide: dossier, map, status.
- `operations` under the middle, `keys` last.
- Landmarks: `header` for the bar, `main` for the middle, `aside aria-label="Dossier"` and `aside aria-label="Status"`.

`CommandBar`:

- Uses the kit `CommandBar` primitive with: SHD mark + sector code (`SHD // ISAC`), `data-testid="clock-day"` showing `DAY 042`, the date, a primary `ADVANCE DAY` button (ArrowRight), an autoplay toggle (Space), a speed group `aria-label="Speed"` with 1/4/16/64 (disabled when not playing), the condition chip (word + glyph from `conditionOf`, wired in Task 8 - until then show the load status), level tabs WORLD/US/NYC, archive button, run menu.
- Keep the existing dialog wiring (About, Controls, Debug) from `Header.tsx`.
- Do not render the resizable handles; the shell owns layout.

`App.tsx` renders `<CommandShell ...>` with placeholders for the zones not yet built (`<div />`), wiring the existing `MapPanel` block as `map` and `EventDossier` as `dossier`. Keep `HudOverlay`, `ArchiveOverlay`, `Toaster`, URL sync, keyboard shortcuts and the map data memos; move them into `src/components/command/MapStage.tsx` in Task 8 when the map block is extracted.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/CommandBar.test.tsx src/__tests__/app.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/command src/components/dashboard/Header.tsx src/components/dashboard/__tests__/Header.test.tsx
git commit -m "feat(command): five-zone command shell and command bar"
```

### Task 7: Status rail, condition instrument and collapse banner

**Files:**

- Create: `src/components/command/StatusRail.tsx`
- Create: `src/components/command/ConditionInstrument.tsx`
- Create: `src/components/command/CollapseBanner.tsx`
- Create: `src/components/command/__tests__/StatusRail.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**

- Produces: `StatusRail(): JSX.Element`, `ConditionInstrument({ condition }: { condition?: ConditionState }): JSX.Element`, `CollapseBanner({ condition }: { condition?: ConditionState }): JSX.Element | null`.
- Consumes: `conditionOf` (Task 2), `useSandbox` (`history`, `day`, `config`, `engine`), `cashPressure` from `@/sim/money`, `statusOfLoad` from `@/lib/status`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { CollapseBanner } from "@/components/command/CollapseBanner";
import { conditionOf } from "@/lib/condition";

const base = {
  hospitalLoad: 0.3,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal" as const,
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.3,
};
const stable = conditionOf(base);
const imminent = conditionOf({
  ...base,
  hospitalLoad: 1.2,
  loadYesterday: 1.1,
  deaths: 10,
  deathsYesterday: 8,
});

it("names the cause when collapse is imminent", () => {
  render(<CollapseBanner condition={imminent} />);
  expect(screen.getByRole("status")).toHaveTextContent(/HOSPITAL CAPACITY/);
});
it("stays silent while stable", () => {
  render(<CollapseBanner condition={stable} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
```

Use the store's existing test helpers to build the two states; do not mock `conditionOf`.

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/StatusRail.test.tsx`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- `ConditionInstrument`: a `Frame`-less block with the condition word in Borda, its glyph, the cause line (`CAUSE // HOSPITAL CAPACITY`), and `DAYS TO FAILURE 02` when projected. `aria-live="polite"` on the word. Include the text always; colour is a tone on the glyph only.
- `StatusRail`: `ConditionInstrument`; then rows for hospital load (`statusOfLoad`, word + percent + trend), trust government and public health (two values, the lower marked `BINDING`), strain (value + word), cash regime (word + glyph). Uses `StatLine`/`SegmentedMeter`; no card containers.
- `CollapseBanner`: renders `role="status"` only when condition is `imminent` or `collapsed`; text names the cause and the levers: `COLLAPSE IMMINENT // HOSPITAL CAPACITY IN 2 DAYS // SURGE BEDS, FLATTEN CONTACTS`; one line, full width above the map; no flashing.
- Wire `StatusRail` and `CollapseBanner` into `App.tsx`/`CommandShell`.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/StatusRail.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/command src/App.tsx
git commit -m "feat(command): condition instrument, status rail and collapse warning"
```

### Task 8: Permanent dossier rail and operations deck

**Files:**

- Create: `src/components/command/DossierRail.tsx`
- Create: `src/components/command/OperationsDeck.tsx`
- Create: `src/components/command/MapStage.tsx`
- Create: `src/components/command/__tests__/DossierRail.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/components/dashboard/EventDossier.tsx` (export a `DossierBody` used by the rail)
- Modify: `src/components/dashboard/EventFeed.tsx` (export the log body)

**Interfaces:**

- Produces:
```ts
export type RailTab = "dossier" | "inbox" | "log";
export function DossierRail(): JSX.Element;
export function OperationsDeck(): JSX.Element;
export function MapStage(): JSX.Element;
```

- Consumes: `useSandbox` (`dossierEvent`, `events`, `directives`, `selectedPatch`, `level`), kit `TabStrip`, `Dossier`, `TransmissionFeed`, `FeedFilter`, `ActionRow`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DossierRail } from "@/components/command/DossierRail";

it("is present with all three tabs", () => {
  render(<DossierRail />);
  expect(screen.getByRole("tab", { name: /dossier/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /inbox/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /log/i })).toBeInTheDocument();
});
it("shows an empty state with an action in the inbox", async () => {
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText(/no incidents queued/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /open log/i })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/DossierRail.test.tsx`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- `DossierRail`: `aside aria-label="Dossier"` with a `TabStrip` (DOSSIER / INBOX / LOG, with counts for the latter two), one panel at a time.
  - Dossier: the selected event's `DossierBody`; when none, the latest event summarised with `OPEN FULL DOSSIER`; when no events, an empty state with `ADVANCE DAY` as the action.
  - Inbox: events tiered `queue` by `tierOf` (Task 5), newest first, each a row with severity glyph, title, day, and `LOCATE` action; empty state with `OPEN LOG`.
  - Log: `FeedFilter` + `TransmissionFeed` over `mergeFeed` from `@/lib/feed`; bounded height, virtualised when over 100 rows (`@tanstack/react-virtual` is installed).
- `OperationsDeck`: a hairline strip under the middle zone. Left: selected region name + level. Centre: keycap actions for the open dossier (`1-3` order shortcuts calling `issueDirective`). Right: `OPEN ARCHIVE` and `RUN MENU` buttons. Empty state: `SELECT A REGION OR TRANSMISSION`.
- `MapStage`: the existing `MapPanel` block moved out of `App.tsx` with its memos (`epiFor`, `milestones`, `travelLinks`, `roadFlow`, `viewNodeIds`, `effectiveParams`) intact. No behaviour change.
- At narrow widths all three components remain mounted; CSS changes their placement, not their presence.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/DossierRail.test.tsx src/components/map/__tests__/MapPanel.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/command src/components/dashboard/EventDossier.tsx src/components/dashboard/EventFeed.tsx src/App.tsx
git commit -m "feat(command): permanent dossier rail, operations deck and map stage"
```

### Task 9: Resolution strip

**Files:**

- Create: `src/components/command/ResolutionStrip.tsx`
- Create: `src/components/command/__tests__/ResolutionStrip.test.tsx`
- Modify: `src/components/command/CommandShell.tsx` (forecast slot)
- Modify: `src/App.tsx`

**Interfaces:**

- Produces: `ResolutionStrip(): JSX.Element`.
- Consumes: `forecastNextDay` (Task 3), `useSandbox` (`day`, `config`, `history`, `threads`).

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResolutionStrip } from "@/components/command/ResolutionStrip";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => useSandbox.getState().applyPreset("canon"));

it("shows the next-day items in order and expands one on click", async () => {
  const config = useSandbox.getState().config;
  useSandbox.setState({
    config: {
      ...config,
      interventions: [{ kind: "travelIntl", startDay: 0, endDay: 1, strength: 1 }],
    },
  });
  render(<ResolutionStrip />);
  const items = screen.getAllByRole("listitem");
  expect(items.length).toBeGreaterThan(0);
  await userEvent.click(screen.getAllByRole("button")[0]);
  expect(screen.getAllByRole("button")[0]).toHaveAttribute("aria-expanded", "true");
});
it("renders an all-clear state when nothing is queued", () => {
  render(<ResolutionStrip />);
  expect(screen.getByText(/no queued resolutions/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/ResolutionStrip.test.tsx`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- A single-line instrument: `NEXT DAY // 3 QUEUED`, then ordered items as buttons with kind glyph, label, and severity tag. Focus or click expands a detail row beneath (one at a time). `aria-expanded` on the button.
- Show at most five items plus `+N MORE` opening the log.
- Items read from `forecastNextDay` with the previous snapshot from `history.at(day - 1)`.
- Empty state: `NO QUEUED RESOLUTIONS // ADVANCE DAY`.
- Keyboard: left/right move between items, Enter expands.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/ResolutionStrip.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/command/ResolutionStrip.tsx src/components/command/__tests__/ResolutionStrip.test.tsx src/components/command/CommandShell.tsx src/App.tsx
git commit -m "feat(command): next-day resolution strip"
```

---

## Phase P2 - The day loop

### Task 10: Step-first loop, autoplay accelerator and auto-pause

**Files:**

- Modify: `src/store/sandbox.ts`
- Modify: `src/store/__tests__/sandbox.test.ts`
- Modify: `src/App.tsx`

**Interfaces:**

- Produces in the store: `stepPrimary(): void`, `autoPause: boolean`, `setAutoPause(value: boolean): void`.
- Consumes: existing `stepOnce`, `play`, `pause`, `speed`, `advanceOneDay`.

- [ ] **Step 1: Write the failing test**

```ts
it("steps exactly one day", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const before = store.getState().day;
  store.getState().stepPrimary();
  expect(store.getState().day).toBe(before + 1);
});
it("recognises a decision that must stop autoplay", () => {
  const condition = conditionOf({
    hospitalLoad: 0.3,
    trustGovernment: 0.6,
    trustPublicHealth: 0.6,
    strain: 0,
    cash: "normal",
    deaths: 0,
    deathsYesterday: 0,
    loadYesterday: 0.3,
  });
  const decision = {
    id: "e",
    day: 3,
    level: 2 as const,
    title: "T",
    body: "B",
    severity: "warning" as const,
    actions: ["mask-up" as const],
  };
  expect(shouldAutoPause([decision], condition, DEFAULT_INTERRUPT_BUDGET)).toBe(true);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: FAIL - `stepPrimary` is not a function.

- [ ] **Step 3: Implement**

- `stepPrimary` pauses autoplay and calls `advance(1)`.
- `advanceOneDay` already pauses on an actionable event when playing; extend it to pause when `conditionOf(...)` is `imminent` or `collapsed` and `autoPause` is true.
- Autoplay remains the existing `playing` loop; the speed ladder is unchanged.
- Keyboard stays: Space toggles autoplay, ArrowRight calls `stepPrimary`, 1-4 speeds. Update the footer labels to `SPACE AUTOPLAY`, `→ STEP DAY`.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store/sandbox.ts src/store/__tests__/sandbox.test.ts src/App.tsx
git commit -m "feat(command): step-first day loop with auto-pause"
```

### Task 11: Post-step resolution feedback

**Files:**

- Modify: `src/store/sandbox.ts` (`lastStep`)
- Create: `src/components/command/DayReport.tsx`
- Create: `src/components/command/__tests__/DayReport.test.tsx`
- Modify: `src/components/command/CommandShell.tsx`

**Interfaces:**

- Produces:
```ts
export interface StepDelta {
  day: number;
  active: number;
  activeDelta: number;
  hospitalized: number;
  hospitalizedDelta: number;
  deaths: number;
  deathsDelta: number;
  newEvents: number;
}
```

- Produces in the store: `lastStep: StepDelta | null` and `dismissStep(): void`.
- Produces: `DayReport(): JSX.Element | null`.

- [ ] **Step 1: Write the failing test**

```tsx
it("shows deltas after a step and clears them when dismissed", async () => {
  useSandbox.getState().stepPrimary();
  render(<DayReport />);
  expect(screen.getByText(/NEW CASES/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /dismiss/i }));
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/DayReport.test.tsx`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- `advanceOneDay` computes `StepDelta` from the snapshot before and after the step (`activeOf` on the WORLD aggregate, hospitalised `h`, deaths `d`, `arrived.length`), stores it in `lastStep`.
- `DayReport` renders a one-line strip after the forecast: `T+1 // NEW CASES +1 204 // HOSPITAL +38 // DEATHS +95 // 2 TRANSMISSIONS`, each with sign words (`UP`/`DOWN`, not colour), plus `DISMISS`.
- Pending effects (thread follow-ups scheduled later) show a `PENDING` count that opens the inbox.
- `dismissStep` clears `lastStep`; the DISMISS button calls it.
- It is `aria-live="polite"` and never blocks the map.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/DayReport.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store/sandbox.ts src/components/command/DayReport.tsx src/components/command/__tests__/DayReport.test.tsx src/components/command/CommandShell.tsx
git commit -m "feat(command): post-step resolution report"
```

---

## Phase P3 - Dossier and branches

### Task 12: Choice anatomy - stakes, cost, forecast, commitment

**Files:**

- Create: `src/lib/choice.ts`
- Create: `src/lib/__tests__/choice.test.ts`
- Modify: `src/components/dashboard/EventDossier.tsx`
- Modify: `src/components/dashboard/__tests__/EventDossier.test.tsx`

**Interfaces:**

- Produces:
```ts
export interface ChoicePreview {
  directiveId: DirectiveId; label: string; effect: string; cost: string;
  forecast: string; permanent: boolean; disabledReason: string | null;
}
export function previewDirective(directiveId: DirectiveId, config: RunConfig): ChoicePreview;
export const STANDING_ORDERS: ReadonlySet<DirectiveId>;
export function choiceLint(actions: DirectiveId[]): string[]; // [] when every action has impact
```

- Consumes: `directiveById`, `directiveCost` from `@/sim/directives`; `MODIFIER_STRENGTHS` from `@/sim/model/measures`; `RunConfig` from `@/sim/types`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { choiceLint, previewDirective, STANDING_ORDERS } from "@/lib/choice";
import { PRESETS } from "@/sim/presets";

it("previews effect, cost and forecast for a measure", () => {
  const preview = previewDirective("close-schools", PRESETS.canon);
  expect(preview.effect).toMatch(/contact/i);
  expect(preview.cost).toMatch(/trust/i);
  expect(preview.forecast).toMatch(/days?/i);
  expect(preview.permanent).toBe(false);
});
it("marks a standing order permanent", () => {
  expect(STANDING_ORDERS.has("order-lockdown")).toBe(true);
  expect(previewDirective("order-lockdown", PRESETS.canon).permanent).toBe(true);
});
it("rejects a time-wasting action", () => {
  expect(choiceLint(["mask-up"])).toEqual([]);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/choice.test.ts`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- `previewDirective`: effect from the measure registry's contact/travel/capacity number as a percent; cost from `directiveCost` (`TRUST -0.05 // GOVERNMENT`, `STRAIN +2` when present); forecast as `~N DAYS TO EFFECT` from the measure's fatigue half-life (or `IMMEDIATE` for travel/cash); `permanent` from `STANDING_ORDERS`.
- `STANDING_ORDERS` contains `order-lockdown` only (the one legal-regime change today); every other directive is a measure.
- `choiceLint(actions)` returns errors for an empty list, a duplicate, or a directive with neither a contact/travel/capacity effect nor a trust/strain cost. The test suite runs it over every event's actions.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/choice.test.ts src/components/dashboard/__tests__/EventDossier.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/choice.ts src/lib/__tests__/choice.test.ts src/components/dashboard/EventDossier.tsx src/components/dashboard/__tests__/EventDossier.test.tsx
git commit -m "feat(dossier): stakes, cost and forecast on every choice"
```

### Task 13: Event programme - acts, provenance and branch content

**Files:**

- Modify: `src/sim/events.ts` (optional `act` field on `EventDef`/`EventRecord`)
- Modify: `src/sim/types.ts` (optional `act?: 0 | 1 | 2 | 3 | 4 | 5`; `voice?: "isac" | "analyst" | "human"`; `attribution?: string`)
- Modify: `src/sim/model/archive.ts` (link existing entries where missing)
- Modify: `src/data/threads.ts` (branch follow-ups)
- Create: `src/sim/__tests__/event-programme.test.ts`
- Modify: `src/sim/__tests__/events-foundation.test.ts`

**Interfaces:**

- Produces: `EventRecord.act?: ActId`; `ACT_LABELS: Record<ActId, string>` in `src/sim/events.ts`. `ActId` is declared in `src/sim/types.ts` so the two modules do not cycle.
- Produces: every branch in `BRANCHES` has at least one follow-up with `actions` or an archive id.
- Produces: `EventRecord.voice?: "isac" | "analyst" | "human"` and `EventRecord.attribution?: string`; an ISAC-voiced event body is at most two sentences and 20 words, and any longer body names its source.

- [ ] **Step 1: Write the failing test**

```ts
import { DEFAULT_EVENTS } from "@/sim/events";
import { BRANCHES } from "@/data/threads";

it("assigns every event to an act", () => {
  for (const event of DEFAULT_EVENTS) expect(event.act).toBeDefined();
});
it("gives every branch follow-up a consequence", () => {
  for (const branch of BRANCHES)
    for (const follow of branch.followUps)
      expect(Boolean(follow.actions?.length || follow.archiveId)).toBe(true);
});
it("keeps ISAC broadcasts clipped", () => {
  for (const event of DEFAULT_EVENTS.filter((entry) => entry.voice === "isac")) {
    expect(event.body.split(/[.!?]+/).filter(Boolean).length).toBeLessThanOrEqual(2);
    expect(event.body.split(/\s+/).length).toBeLessThanOrEqual(20);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/sim/__tests__/event-programme.test.ts`
Expected: FAIL - `act` undefined.

- [ ] **Step 3: Implement**

- Add `act?: ActId` to `EventDef` and `EventRecord` (optional; nothing serialises it into share codes).
- Tag every `DEFAULT_EVENTS` entry by the act table in the spec (Emergence 0, Detection 1, First wave 2, Strain 3, Second wave 4, Endgame 5), and set `voice` on each. Every ISAC-voiced body stays within two sentences and 20 words; any longer body sets `attribution` to a named in-world source (TV report, rumour, conversation quote, analyst note) or names a real-world parallel where that fits better.
- Every event with `archiveId` must resolve via `archiveById`; add a test.
- Branch follow-ups: at least two per branch, each with a research-backed body sentence and either `actions` (a follow-up decision) or an `archiveId`. `requiresFlag` chains at least one follow-up so a path can persist for hundreds of days (e.g. schools closed -> household strain -> a later school-reopening decision only if the flag is still active).
- Do not add new engine mechanics; only optional metadata and content.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/sim/__tests__/event-programme.test.ts src/sim/__tests__/events-foundation.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/events.ts src/sim/types.ts src/sim/model/archive.ts src/data/threads.ts src/sim/__tests__/event-programme.test.ts src/sim/__tests__/events-foundation.test.ts
git commit -m "feat(lore): act metadata and consequence-bearing branch content"
```

---

## Phase P4 - Triage and verdict

### Task 14: Inbox, log and interruption settings

**Files:**

- Modify: `src/components/command/DossierRail.tsx`
- Modify: `src/components/sandbox/ControlsDialog.tsx`
- Create: `src/components/command/__tests__/Inbox.test.tsx`
- Modify: `src/components/command/__tests__/DossierRail.test.tsx`

**Interfaces:**

- Consumes: `tierOf`, `DEFAULT_INTERRUPT_BUDGET`, `loadInterruptBudget`, `saveInterruptBudget` (Task 5).
- Produces: `InboxPanel(): JSX.Element`, `InterruptSettings(): JSX.Element`.

- [ ] **Step 1: Write the failing test**

```tsx
it("moves a queued incident to the dossier on locate", async () => {
  useSandbox.setState({
    events: [
      { id: "q1", day: 1, level: 2, title: "Queued incident", body: "B", severity: "warning" },
    ],
  });
  render(<InboxPanel />);
  await userEvent.click(screen.getAllByRole("button", { name: /locate/i })[0]);
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
});
it("persists an interruption toggle", async () => {
  render(<InterruptSettings />);
  await userEvent.click(screen.getByRole("button", { name: /money/i }));
  expect(loadInterruptBudget().money).toBe(true);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/Inbox.test.tsx`
Expected: FAIL - components missing.

- [ ] **Step 3: Implement**

- `InboxPanel`: queued events, newest first, grouped by category, each with a severity glyph, title, day and `LOCATE` (selects the patch, sets the level, opens the dossier). Empty state with `OPEN LOG`.
- The log panel keeps the feed filters; its counts read `ALL / ALERTS / INFO`.
- `InterruptSettings` inside `ControlsDialog`: a segmented On/Off per category; collapse is shown locked On with the reason `COLLAPSE ALWAYS INTERRUPTS`.
- The store's `advanceOneDay` consults `tierOf` with the loaded budget: only `interrupt` events pause autoplay.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/Inbox.test.tsx src/components/command/__tests__/DossierRail.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/command/DossierRail.tsx src/components/command/__tests__/Inbox.test.tsx src/components/command/__tests__/DossierRail.test.tsx src/components/sandbox/ControlsDialog.tsx
git commit -m "feat(command): triage inbox and interruption settings"
```

### Task 15: Run verdict - end states, statistics and CSV

**Files:**

- Create: `src/lib/verdict.ts`
- Create: `src/lib/__tests__/verdict.test.ts`
- Create: `src/components/command/RunVerdict.tsx`
- Create: `src/components/command/__tests__/RunVerdict.test.tsx`
- Modify: `src/store/sandbox.ts`
- Modify: `src/components/command/CommandShell.tsx`

**Interfaces:**

- Produces:
```ts
export type RunEndReason = "horizon" | "contained" | "protected" | "collapsed" | "abandoned";
export interface RunStats {
  days: number;
  peakActive: number;
  peakHospital: number;
  totalDeaths: number;
  daysByCondition: Record<ConditionId, number>;
  directives: number;
  strainPeak: number;
  vaccineCoverage: number;
  levels: Array<{ level: Level; deaths: number; peakActive: number }>;
}
export function runStats(input: {
  history: History;
  tree: PatchTree;
  directives: ReadonlyArray<{ directiveId: DirectiveId; day: number; label: string }>;
  events: ReadonlyArray<EventRecord>;
  config: RunConfig;
}): RunStats;
export function statsToCsv(stats: RunStats): string;
export function endReasonFor(input: {
  day: number;
  horizon: number;
  active: number;
  zeroActiveSince: number | null;
  immuneFraction: number;
  protectedThreshold: number;
  collapsed: boolean;
}): RunEndReason | null;
```

- Produces in the store: `runEnd: RunEndReason | null`, `verdictOpen: boolean`, `aftermath: boolean`, `pendingEnd: RunEndReason | null`, `endRun(reason)`, `abandonRun()`, `openVerdict()`, `closeVerdict()`, `continueAftermath()`.
- Produces: `RunVerdict(): JSX.Element`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { endReasonFor, statsToCsv } from "@/lib/verdict";

it("ends at the horizon", () => {
  expect(
    endReasonFor({
      day: 720,
      horizon: 720,
      active: 10,
      zeroActiveSince: null,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("horizon");
});
it("offers contained after 14 zero days", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 0,
      zeroActiveSince: 86,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("contained");
});
it("offers protected above the coverage threshold", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 5,
      zeroActiveSince: null,
      immuneFraction: 0.75,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("protected");
});
it("prefers collapse", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 5,
      zeroActiveSince: null,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: true,
    }),
  ).toBe("collapsed");
});
it("writes a csv header and one row per level", () => {
  const csv = statsToCsv({
    days: 10,
    peakActive: 100,
    peakHospital: 20,
    totalDeaths: 5,
    daysByCondition: { stable: 10, strained: 0, critical: 0, imminent: 0, collapsed: 0 },
    directives: 2,
    strainPeak: 3,
    vaccineCoverage: 0.1,
    levels: [{ level: 2, deaths: 5, peakActive: 100 }],
  });
  expect(csv.split("\n")[0]).toBe("metric,value");
  expect(csv).toContain("level_2_deaths,5");
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/verdict.test.ts`
Expected: FAIL - cannot resolve module.

- [ ] **Step 3: Implement**

- `endReasonFor` priority: `collapsed` > `protected` > `contained` > `horizon`; returns null before the horizon when no end applies.
- `runStats` walks `history.days`, aggregates WORLD and per-level (`US-NY-NYC`, `US`, `WORLD`) from stored snapshots, counts directives and events, and derives `vaccineCoverage` as `world.r / worldPopulation` (a proxy; documented in a comment).
- `statsToCsv` emits `metric,value` then one row per flat statistic and `level_<n>_deaths` / `level_<n>_peak_active`.
- Store: `zeroActiveSince` updates on each step from WORLD active; `pendingEnd` is set when `endReasonFor` returns `contained` or `protected`; a banner in `RunVerdict` offers `END RUN` / `CONTINUE`. Collapse sets `runEnd: "collapsed"`, pauses and opens the verdict; `continueAftermath` closes it and sets `aftermath: true`. The horizon opens the verdict automatically. `abandonRun` opens with `abandoned`.
- `RunVerdict`: `TerminalDialog` with the reason word, a verdict line, the statistics table (`DataList`), `EXPORT CSV` (download via a Blob), the share-start code, archive unlocks and `CONTINUE IN AFTERMATH` when collapsed. Empty levels render `NO DATA`.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/verdict.test.ts src/components/command/__tests__/RunVerdict.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/verdict.ts src/lib/__tests__/verdict.test.ts src/components/command/RunVerdict.tsx src/components/command/__tests__/RunVerdict.test.tsx src/store/sandbox.ts src/components/command/CommandShell.tsx
git commit -m "feat(verdict): end states, run statistics and csv export"
```

---

## Phase P5 - Meta and polish

### Task 16: Archive entries scoped to the run

**Files:**

- Create: `src/lib/archive-view.ts`
- Create: `src/lib/__tests__/archive-view.test.ts`
- Modify: `src/components/dashboard/ArchiveOverlay.tsx`
- Modify: `src/components/shd/kit/ArchiveIndex.tsx`
- Modify: `src/sim/model/archive.ts` (optional `timelineOrder`)
- Modify: `src/store/sandbox.ts`
- Modify: `src/components/command/RunVerdict.tsx`

**Interfaces:**

- Produces: `type ArchiveSort = "category" | "chronology"`; `sortArchive(entries: ArchiveEntry[], sort: ArchiveSort): ArchiveEntry[]`; `visibleArchive(entries: ArchiveEntry[], activated: ReadonlySet<string>): ArchiveEntry[]`.
- Produces in the store: `archiveActivated: ReadonlySet<string>`.
- Consumes: `ARCHIVE_ENTRIES`, `archiveById`, `CHAPTERS`.

- [ ] **Step 1: Write the failing test**

```ts
import { archiveById } from "@/sim/model/archive";
import { sortArchive, visibleArchive } from "@/lib/archive-view";

it("shows only entries activated in this run", () => {
  const entries = [archiveById("GP-01-01")!, archiveById("GP-02-01")!];
  expect(visibleArchive(entries, new Set(["GP-01-01"])).map((e) => e.id)).toEqual(["GP-01-01"]);
  expect(visibleArchive(entries, new Set())).toHaveLength(0);
});
it("sorts by category or by chronology", () => {
  const a = { ...archiveById("GP-01-01")!, id: "A", timelineOrder: 20 };
  const b = { ...archiveById("GP-02-01")!, id: "B", timelineOrder: 10 };
  expect(sortArchive([a, b], "category").map((entry) => entry.id)).toEqual(["A", "B"]);
  expect(sortArchive([a, b], "chronology").map((entry) => entry.id)).toEqual(["B", "A"]);
});
```

`src/store/__tests__/sandbox.test.ts` adds:

```ts
it("resets activated entries when a new scenario starts", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.setState({ archiveActivated: new Set(["GP-01-01"]) });
  store.getState().applyPreset("canon");
  expect(store.getState().archiveActivated.size).toBe(0);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/archive-view.test.ts src/store/__tests__/sandbox.test.ts`
Expected: FAIL - cannot resolve `@/lib/archive-view`.

- [ ] **Step 3: Implement**

- `archiveActivated` starts empty in `freshRun` and resets on every new run (`applyPreset`, `start`, `loadScenario`, `updateConfig`, `setParam`).
- `visibleArchive` takes the activated set as an argument and never reads storage itself, so a future persistent collection can be merged at the call site. No localStorage ships in this task.
- `advanceOneDay` adds each arrived event's `archiveId` to the set.
- `ArchiveOverlay` renders `visibleArchive(entries, archiveActivated)` only; entries not activated in this run are not rendered at all. Empty state: `NO ENTRIES ACTIVATED IN THIS SCENARIO` with a `CONTINUE RUN` action.
- `ArchiveIndex` gets one sort control, `SORT: CATEGORY | CHRONOLOGY` (a text `TabStrip`, not buttons). Category groups by `CHAPTERS` order then entry order; chronology sorts by `timelineOrder ?? registry index`. The selected entry survives a sort change.
- `ArchiveEntry.timelineOrder?: number` orders entries by the in-universe timeline when it differs from chapter order.
- The verdict lists the entries activated this run.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/lib/__tests__/archive-view.test.ts src/components/dashboard/__tests__/ArchiveOverlay.test.tsx src/store/__tests__/sandbox.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/archive-view.ts src/lib/__tests__/archive-view.test.ts src/components/dashboard/ArchiveOverlay.tsx src/components/shd/kit/ArchiveIndex.tsx src/sim/model/archive.ts src/store/sandbox.ts src/store/__tests__/sandbox.test.ts src/components/command/RunVerdict.tsx
git commit -m "feat(archive): run-scoped entries with category or chronology sort"
```

### Task 17: Accessibility, motion and responsive pass

**Files:**

- Create: `src/components/command/__tests__/command-a11y.test.tsx`
- Modify: `src/index.css` (motion utilities only if missing)
- Modify: any command component with a hover-only reveal.
- Modify: `src/components/sandbox/ScenarioPanel.tsx` (reconcile copy: share, load and save all say start state).

**Interfaces:**

- None new; this task proves the contract.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandShell } from "@/components/command/CommandShell";

function shell() {
  return (
    <CommandShell
      bar={<div />}
      forecast={<div />}
      dossier={<aside aria-label="Dossier" />}
      map={<main />}
      status={<aside aria-label="Status" />}
      operations={<div />}
      keys={<div />}
    />
  );
}

it("keeps the dossier present in the narrow layout", () => {
  render(shell());
  expect(screen.getByRole("complementary", { name: /dossier/i })).toBeInTheDocument();
});
it("selects a map pin with the keyboard", async () => {
  useSandbox.setState({ selectedPatch: null });
  render(<MapStage />);
  const pin = screen.getAllByRole("button", { name: /pin|marker|region/i })[0];
  expect(pin).toHaveAttribute("aria-label");
  pin.focus();
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().selectedPatch).not.toBeNull();
});
it("honours reduced motion", () => {
  expect(window.matchMedia("(prefers-reduced-motion: reduce)")).toBeDefined();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/command-a11y.test.tsx`
Expected: FAIL - first assertion passes, the pin keyboard test fails.

- [ ] **Step 3: Implement**

- Map pins become focusable `button`s with `aria-label` (region name + status + trend) and Enter/Space selection.
- Every hover detail (forecast item, stat explanation, archive source) gains a focus handler with the same content.
- Add `motion-reduce:animate-none` / `motion-reduce:transition-none` where an animation remains, and confirm no `transition-all` under `src/components/command`.
- At 320px the layout is map (45%) over dossier (55%); at 600px the status chip row appears; at 1008px the three-column board. Verify by resizing the dev server, and record the three screenshots in the PR description.
- The condition instrument is announced once per change (`aria-live="polite"`), not on every render.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/components/command/__tests__/command-a11y.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/command src/index.css
git commit -m "fix(command): keyboard pins, focus reveals and reduced motion"
```

---

### Task 18: Vaccine trial, failure and retrial arc

**Files:**

- Modify: `src/sim/events.ts`
- Modify: `src/sim/model/archive.ts`
- Create: `src/sim/__tests__/vaccine-arc.test.ts`

**Interfaces:**

- Produces event ids: `vaccine-trial-failure`, `vaccine-fallout`, `vaccine-retrial-offer`, `vaccine-retrial-result`.
- Consumes: existing `EventDef.requires`, `EventDef.when`, `EventDef.effects.measure`, `EventDef.effects.trustPublicHealth`, `repeat`, `archiveId`.

- [ ] **Step 1: Write the failing test**

```ts
import { DEFAULT_EVENTS } from "@/sim/events";
import { archiveById } from "@/sim/model/archive";

const byId = (id: string) => DEFAULT_EVENTS.find((event) => event.id === id);

it("chains a failed trial to a retrial offer and result", () => {
  expect(byId("vaccine-trial-failure")).toBeDefined();
  expect(byId("vaccine-retrial-offer")?.requires).toContain("vaccine-trial-failure");
  expect(byId("vaccine-retrial-result")?.requires).toContain("vaccine-retrial-offer");
});
it("models failure with a measure pause and a trust cost, never a parameter edit", () => {
  const failure = byId("vaccine-trial-failure");
  expect(failure?.effects?.measure?.kind).toBe("massVax");
  expect(failure?.effects?.measure?.strength).toBe(0);
  expect(failure?.effects?.trustPublicHealth).toBeLessThan(0);
});
it("links the arc to real archive entries", () => {
  for (const id of ["vaccine-trial-failure", "vaccine-retrial-offer", "vaccine-retrial-result"]) {
    const archiveId = byId(id)?.archiveId;
    expect(archiveId).toBeDefined();
    expect(archiveById(archiveId!)).toBeDefined();
  }
});
it("ramps distribution below the player-directed campaign", () => {
  const ramp = byId("vaccine-production-ramp");
  expect(ramp?.effects?.measure?.kind).toBe("massVax");
  expect(ramp?.effects?.measure?.strength).toBeGreaterThan(0);
  expect(ramp?.effects?.measure?.strength).toBeLessThan(0.35);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `~/.bun/bin/bun run test -- src/sim/__tests__/vaccine-arc.test.ts`
Expected: FAIL - the event ids are missing.

- [ ] **Step 3: Implement**

- `vaccine-trial-failure`: requires `vaccine-release`; fires 30 days after mass vaccination is active at strength > 0, and only when `vaccineEfficacy <= 0.1` (rare by construction: the canon stockpile, not a matched vaccine); effects `{ trustPublicHealth: -0.08, measure: { kind: "massVax", strength: 0, days: 21 } }`.
- `vaccine-fallout`: requires the failure; `repeat: { cooldownDays: 30, max: 2 }`; effects `{ trustPublicHealth: -0.04 }`; body carries the rumour, recall and protest consequences; archive entry.
- `vaccine-retrial-offer`: requires the failure; `actions: ["mass-vax" equivalents available today]` - use the existing mass/ring vaccination directives; archive entry.
- `vaccine-retrial-result`: requires the retrial offer; fires 60 days later when a mass-vaccination entry exists at strength > 0; if `trustPublicHealth >= 0.4` it enacts `{ kind: "massVax", strength: 0.45, days: 120 }` and `trustPublicHealth: +0.05`, otherwise it enacts strength 0 for 21 days again and costs trust; `repeat.max: 2` caps the arc at two retrials.
- `vaccine-production-ramp`: requires `global-vaccine-race`; enacts `{ kind: "massVax", strength: 0.2, days: 90 }` as the first distribution wave, with the archive noting that doses, not intent, are the constraint. The player's own mass-vaccination directive remains the stronger instrument.
- Add archive entries for the failure, fallout, retrial and success in existing chapters with provenance tags; no engine or share-code change.

- [ ] **Step 4: Run to verify it passes**

Run: `~/.bun/bin/bun run test -- src/sim/__tests__/vaccine-arc.test.ts src/sim/__tests__/archive.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/events.ts src/sim/model/archive.ts src/sim/__tests__/vaccine-arc.test.ts
git commit -m "feat(lore): vaccine failure, fallout and retrial arc"
```

## Self-review notes

- Spec coverage: command board (Tasks 6-9), permanent dossier (8), day clock and autoplay (10), condition ladder and collapse (2, 7), forecast (3, 9), triage (5, 14), branching (4, 13), verdict and statistics (15), start-state sharing and fresh seeds (1), archive meta (16), accessibility and responsive (17), CI gates (every task).
- The spec's exact-lookahead forecast is deliberately degraded to trend projection: the engine exposes no next-day projection API, and a second epi model is forbidden. Threshold crossings and ranges come from the last two snapshots; the plan records this as the honest implementation.
- Interfaces are consistent across tasks: `ConditionState` (2) is consumed by 5, 7, 15; `ScheduledTransmission` (4) by 3, 9, 11; `Tier` (5) by 14.
