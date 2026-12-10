# Spectator Directives Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Dollar Flu into a spectator-first outbreak simulator: step through a run, read rich ISAC events, and issue agency-wide directives in response.

**Architecture:** Events stay engine-produced, but the event model gains scripted beats (`atDay`), repeatable responsive events, prose/lore and directive links. A story track (coded default or authored `RunConfig.script`) decides the deterministic arc. Directives reuse existing interventions and are recorded in a store log merged into the feed. The UI adds a stepper, an event-first feed and a richer dossier.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4, zustand, Base UI, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-10-spectator-directives-design.md`

## Global Constraints

- Dark-only SHD/ISAC AR-overlay style. Semantic colour tokens only (`bg-card`, `text-primary`, `border-border`...); never raw hex in new UI.
- ReUI/shadcn components as installed; never restyle them. State via `Badge` -light variants. `gap-*` spacing on the parent. Nothing below `text-xs`.
- Motion: hover `transition-colors`; reveals `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`; no `transition-all`, no bounce, at most one entrance per view.
- Dark mode only - no `dark:` variants needed for new UI, but keep existing pairs intact.
- 390px, 780px and 1280px must not overflow horizontally.
- Copy is SHD voice: an intelligence analyst briefing the agency - terse, uppercase labels, full-sentence dossier prose.
- Determinism: scripted beats and directives must never consume RNG draws.
- Every task ends with `bun run typecheck && bun run test && bun run check` green, then a commit.
- Repo root: `/home/sredshaw/Work/doller-flu-uno`. Bun lives at `~/.bun/bin`.

## File Structure

- `src/sim/types.ts` - shared event/directive/story shapes.
- `src/sim/events.ts` - event definitions, evaluation, repeat memory.
- `src/sim/stories.ts` - story tracks, script conversion, merge with defaults.
- `src/sim/directives.ts` - directive registry.
- `src/sim/engine.ts` - wires story defs and event memory into a run.
- `src/store/sandbox.ts` - directive issuing and its log.
- `src/lib/feed.ts` - pure feed merge/filter helpers.
- `src/lib/stepper.ts` - pure next/previous-event helpers.
- `src/components/dashboard/EventFeed.tsx` - event-first feed.
- `src/components/dashboard/EventDossier.tsx` - ISAC briefing pane.
- `src/components/dashboard/RunControls.tsx` - the stepper strip.
- `src/components/sandbox/ScenarioPanel.tsx` - story picker.

## Review Focus

1. Issuing a directive while reviewing a past day - must be refused with a visible reason, never applied at the wrong day.
2. Stepping back before an open dossier's event day - the dossier must close instead of showing the future.
3. A scripted beat whose patch is not drawn at the current level - selecting it must switch level (or degrade without a stray reticle).
4. A repeating responsive event at the horizon edge or fired twice on one day - bounded by cooldown and max, unique keys, no infinite loop.
5. A share code carrying a custom script - round-trips exactly, and malformed beats fail validation instead of crashing the run.

---

### Task 1: Repeatable events

**Files:**

- Modify: `src/sim/types.ts` (EventRecord)
- Modify: `src/sim/events.ts`
- Modify: `src/sim/engine.ts:75-85`
- Test: `src/sim/__tests__/events.test.ts`

**Interfaces:**

- Consumes: existing `EventDef`, `EventContext`, `evaluateEvents`.
- Produces:
  - `export type EventNature = "scripted" | "emergent" | "responsive";` in `types.ts`
  - `EventRecord` gains `nature?: EventNature; repeatKey?: string;`
  - `EventDef` gains `nature?: EventNature; repeat?: { cooldownDays: number; max?: number };`
  - `export interface EventMemory { fired: Set<string>; lastDay: Map<string, number>; counts: Map<string, number>; }`
  - `evaluateEvents(defs: readonly EventDef[], ctx: EventContext, memory: EventMemory): EventRecord[]`

- [ ] **Step 1: Write the failing tests**

In `src/sim/__tests__/events.test.ts`, update the `idsFired` helper to build memory and add:

```ts
const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const repeatDef: EventDef = {
  id: "r",
  level: 2,
  title: "Repeat",
  body: "b",
  severity: "info",
  repeat: { cooldownDays: 2 },
  when: () => true,
};

it("re-fires a repeating event after its cooldown", () => {
  const m = memory();
  expect(evaluateEvents([repeatDef], makeCtx({ day: 3 }), m)).toHaveLength(1);
  expect(evaluateEvents([repeatDef], makeCtx({ day: 4 }), m)).toHaveLength(0);
  const again = evaluateEvents([repeatDef], makeCtx({ day: 5 }), m);
  expect(again).toHaveLength(1);
  expect(again[0]?.repeatKey).toBe("r:2");
});

it("caps a repeating event at its max", () => {
  const m = memory();
  const def = { ...repeatDef, repeat: { cooldownDays: 1, max: 2 } };
  expect(evaluateEvents([def], makeCtx({ day: 1 }), m)).toHaveLength(1);
  expect(evaluateEvents([def], makeCtx({ day: 2 }), m)).toHaveLength(1);
  expect(evaluateEvents([def], makeCtx({ day: 3 }), m)).toHaveLength(0);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `bun run test -- src/sim/__tests__/events.test.ts`
Expected: FAIL - `EventMemory` is not exported / `repeat` does not exist.

- [ ] **Step 3: Implement memory and repeat logic**

In `events.ts`: one-shot defs keep using `memory.fired`; a def with `repeat` checks `memory.counts` against `repeat.max` and `ctx.day - (memory.lastDay.get(id) ?? -Infinity) >= repeat.cooldownDays`. On fire: add to `fired`, set `lastDay`, increment `counts`, and set `repeatKey: def.repeat ? `${def.id}:${count}` : undefined` plus `nature` on the record. In `engine.ts`, replace the `fired` field with `private readonly eventMemory: EventMemory = { fired: new Set(), lastDay: new Map(), counts: new Map() };` and pass it to `evaluateEvents`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `bun run test -- src/sim/__tests__/events.test.ts src/sim/__tests__/engine.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(sim): repeatable events with cooldown and cap memory"`

---

### Task 2: Scripted beats (`atDay`)

**Files:**

- Modify: `src/sim/events.ts`
- Test: `src/sim/__tests__/events.test.ts`

**Interfaces:**

- Consumes: `EventMemory` from Task 1.
- Produces: `EventDef.when?: (ctx: EventContext) => boolean;` (now optional) and `EventDef.atDay?: number;` A def fires when `when(ctx)` is true **or** `ctx.day >= atDay`. A def with neither never fires.

- [ ] **Step 1: Write the failing tests**

```ts
const beatDef: EventDef = {
  id: "beat",
  level: 0,
  title: "Beat",
  body: "b",
  severity: "info",
  atDay: 5,
};

it("fires a scripted beat on its day regardless of state", () => {
  expect(evaluateEvents([beatDef], makeCtx({ day: 4 }), memory())).toHaveLength(0);
  expect(evaluateEvents([beatDef], makeCtx({ day: 5 }), memory())[0]?.id).toBe("beat");
});

it("lets a condition fire a scripted beat early", () => {
  const early = { ...beatDef, when: (ctx: EventContext) => ctx.day >= 3 };
  expect(evaluateEvents([early], makeCtx({ day: 3 }), memory())).toHaveLength(1);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/sim/__tests__/events.test.ts`
Expected: FAIL - beats never fire / `atDay` unknown.

- [ ] **Step 3: Implement the firing rule**

In `evaluateEvents`:

```ts
const conditionMet = def.when?.(ctx) ?? false;
const due = def.atDay !== undefined && ctx.day >= def.atDay;
if (!conditionMet && !due) continue;
```
Keep `requires` and the memory checks before it.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/sim/__tests__/events.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(sim): scripted story beats that fire on a day"`

---

### Task 3: Story tracks and the run config

**Files:**

- Modify: `src/sim/types.ts` (RunConfig)
- Create: `src/sim/stories.ts`
- Modify: `src/sim/engine.ts` (constructor + `collectEvents`)
- Test: `src/sim/__tests__/stories.test.ts`, `src/lib/__tests__/scenario.test.ts`

**Interfaces:**

- Consumes: `EventDef`, `DEFAULT_EVENTS` (`events.ts`), `RunConfig`.
- Produces:
  - `export type DirectiveId = "suspend-intl-travel" | "ground-domestic-travel" | "close-schools" | "close-workplaces" | "mask-up" | "isolate-cases" | "surge-beds" | "bank-holiday" | "guarantee-deposits";` (the union lands here because `ScriptedBeat` needs it; Task 4 fills the registry)
  - `export type StoryId = "canon" | "containment";`
  - `export interface ScriptedBeat { id: string; day: number; level: Level; patch?: PatchId; title: string; body: string; lore?: string; severity: EventSeverity; topic?: string; chapter?: string; actions?: DirectiveId[]; }`
  - `RunConfig.story?: StoryId; RunConfig.script?: ScriptedBeat[];`
  - `export interface Story { id: StoryId; label: string; beats: EventDef[]; suppress?: string[]; }`
  - `export const STORIES: Record<StoryId, Story>;`
  - `export function scriptToDefs(beats: ScriptedBeat[]): EventDef[];`
  - `export function mergeEventDefs(base: EventDef[], story: Story, script?: ScriptedBeat[]): EventDef[];`
  - `export function eventDefsFor(config: RunConfig): EventDef[];`
  - Engine field `eventDefs: EventDef[]` used by `collectEvents`.

- [ ] **Step 1: Write the failing tests**

`src/sim/__tests__/stories.test.ts`:

```ts
import { DEFAULT_EVENTS } from "@/sim/events";
import { eventDefsFor, mergeEventDefs, STORIES } from "@/sim/stories";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";

it("gives every built-in track unique beat ids", () => {
  for (const story of Object.values(STORIES)) {
    const ids = story.beats.map((beat) => beat.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(story.beats.every((beat) => beat.atDay !== undefined)).toBe(true);
  }
});

it("merges a track additively and honours suppress", () => {
  const base = DEFAULT_EVENTS;
  const story = { id: "canon" as const, label: "x", beats: [], suppress: [base[0].id] };
  const merged = mergeEventDefs(base, story).map((def) => def.id);
  expect(merged).not.toContain(base[0].id);
  expect(merged).toContain(base[1].id);
});

it("lets an authored script replace the track", () => {
  const script = [
    { id: "x", day: 2, level: 0 as const, title: "X", body: "Y", severity: "info" as const },
  ];
  const ids = eventDefsFor({ ...TEST_CONFIG, story: "canon", script }).map((def) => def.id);
  expect(ids).toContain("x");
  expect(ids).not.toContain(STORIES.canon.beats[0]?.id);
});
```

In `src/lib/__tests__/scenario.test.ts`, add a round-trip:

```ts
const beat = {
  id: "x",
  day: 2,
  level: 0 as const,
  title: "X",
  body: "Y",
  severity: "info" as const,
};

it("round-trips an authored script through a share code", () => {
  const config = { ...TEST_CONFIG, script: [beat] };
  expect(decodeShareCode(encodeShareCode(config)).script).toEqual(config.script);
});

it("rejects a script beat outside the horizon", () => {
  expect(() =>
    decodeShareCode(encodeShareCode({ ...TEST_CONFIG, script: [{ ...beat, day: 9999 }] })),
  ).toThrow();
});
```
(Use the helpers those tests already import; `encodeShareCode` exists next to `decodeShareCode`.)

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/sim/__tests__/stories.test.ts src/lib/__tests__/scenario.test.ts`
Expected: FAIL - `@/sim/stories` does not exist.

- [ ] **Step 3: Implement**

- `types.ts`: add `DirectiveId` (the union above), `StoryId`, `ScriptedBeat`, and the two `RunConfig` fields.
- `stories.ts`: a `Story` record with `canon` and `containment` (beats may be empty for now - Task 6 fills them), `scriptToDefs` mapping each beat to
  `{ ...beat, when: undefined, atDay: beat.day, nature: "scripted" }`, `mergeEventDefs` = base minus `story.suppress` plus beats (script replaces beats), and `eventDefsFor` reading `config.story ?? "canon"`.
- `engine.ts`: in the constructor store `this.eventDefs = eventDefsFor(config)`, and `collectEvents` calls `evaluateEvents(this.eventDefs, ctx, this.eventMemory)`.
- `scenario.ts` already validates `RunConfig` with Zod - add `story` and `script` to the schema with the same ranges the types imply (`day` 0-720, `level` 0-2).

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/sim/__tests__/stories.test.ts src/lib/__tests__/scenario.test.ts src/sim/__tests__/events.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(sim): story tracks, authorable scripts and engine merge"`

---

### Task 4: Directive registry

**Files:**

- Modify: `src/sim/types.ts`
- Create: `src/sim/directives.ts`
- Test: `src/sim/__tests__/directives.test.ts`

**Interfaces:**

- Consumes: `DirectiveId` (declared in Task 3), `InterventionKind`, `PatchId`, `DiseaseParams`.
- Produces:
  - `export interface Directive { id: DirectiveId; label: string; description: string; scope: "agency" | PatchId; intervention: { kind: InterventionKind; strength: number; days?: number }; params?: Partial<DiseaseParams>; }`
  - `export const DIRECTIVES: Record<DirectiveId, Directive>;`
  - `export function directiveById(id: DirectiveId): Directive;`

- [ ] **Step 1: Write the failing test**

```ts
import { DIRECTIVES, directiveById } from "@/sim/directives";

it("registers one complete directive per id", () => {
  for (const [key, directive] of Object.entries(DIRECTIVES)) {
    expect(directive.id).toBe(key);
    expect(directive.label.length).toBeGreaterThan(0);
    expect(directive.description.length).toBeGreaterThan(0);
    expect(directive.intervention.strength).toBeGreaterThanOrEqual(0);
    expect(directive.intervention.strength).toBeLessThanOrEqual(1);
    expect(directiveById(directive.id)).toBe(directive);
  }
});

it("keeps directives agency-wide for now", () => {
  for (const directive of Object.values(DIRECTIVES)) expect(directive.scope).toBe("agency");
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/sim/__tests__/directives.test.ts`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement**

Create the registry with one entry per id, mapping to existing kinds: `suspend-intl-travel` → `travelIntl`, `ground-domestic-travel` → `travelDomestic`, `close-schools` → `schoolClosure`, `close-workplaces` → `workplace`, `mask-up` → `masking`, `isolate-cases` → `isolation`, `surge-beds` → `surge`, `bank-holiday` → `bankHoliday` (days: 14), `guarantee-deposits` → `depositGuarantee`. Strengths: 0.7 for contact measures, 1 for travel, 0.8 for surge. Descriptions in SHD voice with the real effect, e.g. "Agency-wide: close schools and universities - contact rate down 70%".

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/sim/__tests__/directives.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(sim): directive registry"`

---

### Task 5: Issue directives from the store

**Files:**

- Modify: `src/store/sandbox.ts`
- Test: `src/store/__tests__/sandbox.test.ts`

**Interfaces:**

- Consumes: `DIRECTIVES`/`directiveById`, `applyIntervention`.
- Produces:
  - `export interface DirectiveRecord { key: string; directiveId: DirectiveId; day: number; level: Level; patch?: PatchId; label: string; eventId: string; }`
  - state `directives: DirectiveRecord[]` (cleared by `freshRun`)
  - action `issueDirective: (directiveId: DirectiveId, source: { eventId: string; level: Level; patch?: PatchId }) => boolean` - returns false while reviewing a past day (`day < engine.day`), true when applied.

- [ ] **Step 1: Write the failing test**

In `src/store/__tests__/sandbox.test.ts`:

```ts
it("issues a directive at the live day and logs it", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  expect(store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 })).toBe(true);
  expect(store.getState().config.interventions.some((i) => i.kind === "schoolClosure")).toBe(true);
  expect(store.getState().directives).toHaveLength(1);
  expect(store.getState().directives[0]?.eventId).toBe("e1");
});

it("refuses a directive while reviewing a past day", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().advanceDays(5);
  store.getState().seek(2);
  expect(store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 })).toBe(false);
  expect(store.getState().directives).toHaveLength(0);
});

it("clears the directive log when the run restarts", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 });
  store.getState().start(PRESETS.canon);
  expect(store.getState().directives).toHaveLength(0);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: FAIL - `issueDirective` is not a function.

- [ ] **Step 3: Implement**

Add `directives: []` to `freshRun`'s return. Implement `issueDirective` as described in the Interfaces block: refuse in review, `applyIntervention(config, kind, day, strength, days ? day + days : undefined)`, `engine.setInterventions(next.interventions)`, append the record with `key: `${directiveId}-${day}-${directives.length}``, and `debugLog.info("response", "directive issued", { directiveId, patch })`.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(store): issue directives with a run log"`

---

### Task 6: Story content and dossier prose

**Files:**

- Modify: `src/sim/stories.ts`
- Modify: `src/sim/events.ts` (lore/actions on existing beats)
- Test: `src/sim/__tests__/stories.test.ts`

**Interfaces:**

- Consumes: `EventDef`, `DirectiveId`, `Story`.
- Produces: canon and containment tracks with beats, and `lore`/`actions` on the most significant default events.

- [ ] **Step 1: Write the failing tests**

```ts
it("gives every canon beat prose and a unique day", () => {
  const days = STORIES.canon.beats.map((beat) => beat.atDay);
  expect(new Set(days).size).toBe(days.length);
  expect(STORIES.canon.beats.every((beat) => (beat.lore ?? "").length > 80)).toBe(true);
});

it("only links directives that exist", () => {
  for (const story of Object.values(STORIES)) {
    for (const beat of story.beats) {
      for (const id of beat.actions ?? []) expect(DIRECTIVES[id]).toBeDefined();
    }
  }
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/sim/__tests__/stories.test.ts`
Expected: FAIL - beats are empty.

- [ ] **Step 3: Write the content**

Canon (~8 beats, days 0, 2, 5, 9, 14, 21, 30, 45): index cluster in Manhattan, ER surge, first US cases, PHEIC, bank run, pandemic declared, city lockdown pressure, global vaccine effort. Each has `level`, `patch` where it happens, `title`, `body` (one line), `lore` (2-4 SHD-voice sentences), `topic`, `chapter`, and 1-3 `actions`.

Containment (~8 beats): a faster response arc - early isolation, ring vaccination, travel bans, successful containment pressure, complacency beat, second wave, exhaustion, resolution.

Also add `lore` and `actions` to the most significant `DEFAULT_EVENTS` (at least `index-cluster`, `er-surge`, `bank-run`).

While writing the copy, make each directive description state the real engine effect (strength times the measure's modifier), not the raw strength: close-schools at 0.7 strength cuts contacts by about 14%, not 70%.

Then make the record carry the new fields: `evaluateEvents` currently drops `lore`, `actions`, `topic` and `chapter` when it builds the `EventRecord` (Task 1 already copies `nature`/`repeatKey`). Extend the record construction so all of them reach the UI, and add one assertion to the stories test that a beat's `lore` and `actions` survive `evaluateEvents`.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/sim/__tests__/stories.test.ts src/sim/__tests__/events.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(sim): canon and containment story tracks with ISAC prose"`

---

### Task 7: The event-first feed

**Files:**

- Create: `src/lib/feed.ts`
- Modify: `src/components/dashboard/EventFeed.tsx`
- Test: `src/lib/__tests__/feed.test.ts`, `src/components/dashboard/__tests__/EventFeed.test.tsx`

**Interfaces:**

- Consumes: `EventRecord`, `DirectiveRecord`, `Level`.
- Produces:
  - `export type FeedEntry = { key: string; day: number; kind: "event" | "directive"; event?: EventRecord; directive?: DirectiveRecord; };`
  - `export function mergeFeed(events: EventRecord[], directives: DirectiveRecord[]): FeedEntry[];` (newest first, ties: events before directives)
  - `export interface FeedFilters { severity: "all" | "alerts" | "info"; level: Level | "all"; topic: string | "all"; }`
  - `export function filterFeed(entries: FeedEntry[], filters: FeedFilters): FeedEntry[];`

- [ ] **Step 1: Write the failing tests**

```ts
it("merges events and directives newest first", () => {
  const merged = mergeFeed(
    [{ id: "a", day: 2, level: 0, title: "A", body: "", severity: "info" }],
    [{ key: "d", directiveId: "mask-up", day: 3, level: 0, label: "Masks", eventId: "a" }],
  );
  expect(merged.map((entry) => entry.key)).toEqual(["d", "a"]);
});

it("filters by severity, level and topic", () => {
  const entries = mergeFeed(
    [
      { id: "a", day: 1, level: 0, title: "A", body: "", severity: "danger", topic: "collapse" },
      { id: "b", day: 2, level: 2, title: "B", body: "", severity: "info" },
    ],
    [],
  );
  expect(filterFeed(entries, { severity: "alerts", level: "all", topic: "all" })).toHaveLength(1);
  expect(filterFeed(entries, { severity: "all", level: 2, topic: "all" })[0]?.key).toBe("b");
  expect(filterFeed(entries, { severity: "all", level: "all", topic: "collapse" })[0]?.key).toBe(
    "a",
  );
});
```

Component tests in `EventFeed.test.tsx`:

```tsx
it("switches level when the event's patch lives elsewhere", () => {
  useSandbox.setState({
    level: 2,
    events: [
      {
        id: "e2",
        day: 0,
        level: 0,
        patch: "GB",
        title: "London cluster",
        body: "",
        severity: "warning",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<EventFeed />);
  fireEvent.click(screen.getByText("London cluster"));
  expect(useSandbox.getState().level).toBe(0);
});

it("opens the dossier in one click", () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "Emergency rooms overwhelmed",
        body: "",
        severity: "danger",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<EventFeed />);
  fireEvent.click(screen.getByText("Emergency rooms overwhelmed"));
  expect(useSandbox.getState().dossierEvent).toBe("e1");
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/lib/__tests__/feed.test.ts src/components/dashboard/__tests__/EventFeed.test.tsx`
Expected: FAIL - `@/lib/feed` missing; two clicks required.

- [ ] **Step 3: Implement**

- `feed.ts` as specified.
- `EventFeed`: derive entries from `mergeFeed(events, directives)` then `filterFeed`; the first click calls `focusEvent`, `selectPatch` (with level switch as today) **and** `openDossier`; keep the severity chips, add a level chip row (All / World / US / NYC) and a topic `Select` (only when the visible events have topics); render directive entries as their own row ("ORDER ISSUED" + label + day); keep the empty states and the New badge, but base it on filtered entries.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/lib/__tests__/feed.test.ts src/components/dashboard/__tests__/EventFeed.test.tsx`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(ui): event-first feed with directives, level and topic filters"`

---

### Task 8: The ISAC dossier briefing

**Files:**

- Modify: `src/components/dashboard/EventDossier.tsx`
- Test: `src/components/dashboard/__tests__/EventDossier.test.tsx`

**Interfaces:**

- Consumes: `directiveById`, `DIRECTIVES`, store `issueDirective`, `day`, `engine`.
- Produces: the dossier shows chapter/topic, lore, stats, a Directives section (disabled in review with "Return to live to issue"), related transmissions and previous/next event buttons.

- [ ] **Step 1: Write the failing test**

```tsx
const event = {
  id: "e1",
  day: 1,
  level: 2 as const,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "Beds are full.",
  lore: "Analysts note the first ward closures.",
  severity: "danger" as const,
  actions: ["surge-beds" as const],
};

it("shows lore and issues a directive", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventDossier />);
  expect(screen.getByText(/first ward closures/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /surge beds/i }));
  expect(useSandbox.getState().config.interventions.some((i) => i.kind === "surge")).toBe(true);
});

it("disables directives while reviewing a past day", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1" });
  useSandbox.getState().advanceDays(5);
  useSandbox.setState({ day: 1 }); // displayed day behind the live day 5
  render(<EventDossier />);
  expect(screen.getByRole("button", { name: /surge beds/i })).toBeDisabled();
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/components/dashboard/__tests__/EventDossier.test.tsx`
Expected: FAIL - no lore, no directive buttons.

- [ ] **Step 3: Implement**

Keep the pane shell. Add: a meta line with `chapter`/topic, a lore paragraph (`text-sm text-muted-foreground italic?` - no, keep plain), a Directives block mapping `event.actions` through `directiveById`, each button showing label + description and calling `issueDirective(id, { eventId: event.id, level: event.level, patch: event.patch })`; disable when `day < engine.day` with a title. Add prev/next buttons over the level-filtered, day-ordered event list calling `openDossier` + `selectPatch` + `setLevel(levelForRegion(...))`. Keep the existing Resume footer, related list and close button.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/components/dashboard/__tests__/EventDossier.test.tsx`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(ui): ISAC briefing dossier with lore, directives and event navigation"`

---

### Task 9: The stepper

**Files:**

- Create: `src/lib/stepper.ts`
- Create: `src/components/dashboard/RunControls.tsx`
- Modify: `src/App.tsx` (render below the map)
- Test: `src/lib/__tests__/stepper.test.ts`, `src/components/dashboard/__tests__/RunControls.test.tsx`

**Interfaces:**

- Consumes: `EventRecord`, store `day`, `seek`, `playing`, `play`, `pause`.
- Produces:
  - `export function nextEventDay(events: EventRecord[], day: number): number | null;` (earliest event day strictly after `day`)
  - `export function previousEventDay(events: EventRecord[], day: number): number | null;` (latest event day strictly before `day`)
  - `<RunControls />` with buttons: Previous day, Next day, Previous event, Next event, Play/Pause.

- [ ] **Step 1: Write the failing tests**

```ts
it("finds the next and previous event days", () => {
  const events = [3, 7, 12].map((day, index) => ({
    id: `${index}`,
    day,
    level: 0 as const,
    title: "",
    body: "",
    severity: "info" as const,
  }));
  expect(nextEventDay(events, 4)).toBe(7);
  expect(nextEventDay(events, 12)).toBeNull();
  expect(previousEventDay(events, 8)).toBe(7);
  expect(previousEventDay(events, 1)).toBeNull();
});
```

RunControls test with a stubbed seek:

```tsx
it("seeks to the next event", () => {
  const seek = vi.fn();
  const original = useSandbox.getState().seek;
  useSandbox.setState({
    day: 2,
    events: [{ id: "e", day: 5, level: 0, title: "", body: "", severity: "info" }],
    seek,
  });
  render(<RunControls />);
  fireEvent.click(screen.getByRole("button", { name: /next event/i }));
  expect(seek).toHaveBeenCalledWith(5);
  useSandbox.setState({ seek: original });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/lib/__tests__/stepper.test.ts src/components/dashboard/__tests__/RunControls.test.tsx`
Expected: FAIL - modules missing.

- [ ] **Step 3: Implement**

`stepper.ts` as specified (filter finite days, sort, find). `RunControls` as a slim SHD strip: `Button size="icon-sm" variant="ghost"` with lucide icons (`SkipBack`, `SkipForward`, `ChevronLeft`, `ChevronRight`, `Play`, `Pause`) and `aria-label`s; previous day = `seek(Math.max(0, day - 1))`, next day = `seek(day + 1)`, event buttons use the helpers and no-op when null; disable previous at day 0 and next at `HORIZON_DAYS`. Render it in `App.tsx` right after `<MapPanel />` inside the left column.

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/lib/__tests__/stepper.test.ts src/components/dashboard/__tests__/RunControls.test.tsx`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(ui): run stepper with day and event navigation"`

---

### Task 10: Story picker in the Scenario panel

**Files:**

- Modify: `src/components/sandbox/ScenarioPanel.tsx`
- Test: `src/store/__tests__/sandbox.test.ts`

**Interfaces:**

- Consumes: `STORIES`, `updateConfig`.
- Produces: a `Select` labelled "Story track" whose change calls `updateConfig({ story: value })` (which restarts the run).

- [ ] **Step 1: Add the guard test**

`RunConfig.story` is already wired from Task 3, so this is a regression guard, not a red test:

```ts
it("restarts the run when the story track changes", () => {
  const store = createSandboxStore();
  store.getState().advanceDays(4);
  store.getState().updateConfig({ story: "containment" });
  expect(store.getState().config.story).toBe("containment");
  expect(store.getState().day).toBe(0);
});
```

Run: `bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: PASS.

- [ ] **Step 2: Implement the picker**

Add the `Select` above the saved-scenarios list: items from `STORIES` (label), value `config.story ?? "canon"`, `onValueChange={(value) => updateConfig({ story: value as StoryId })}`, with a one-line hint that it restarts the run.

- [ ] **Step 3: Verify the UI**

Run `bun run dev`, then Controls, Scenario, change the track. The run restarts at day 0 and the select shows the new track.

- [ ] **Step 4: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "feat(ui): story track picker"`

---

### Task 11: The dossier follows the day

**Files:**

- Modify: `src/store/sandbox.ts` (`seek`)
- Test: `src/store/__tests__/sandbox.test.ts`

**Interfaces:**

- Consumes: `dossierEvent`, `events`, `seek`.
- Produces: seeking to a day before the dossier's event closes it (`dossierEvent: null`).

- [ ] **Step 1: Write the failing test**

```ts
it("closes the dossier when stepping before its event", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().advanceDays(10);
  const event = store.getState().events.find((entry) => entry.day > 0);
  expect(event).toBeDefined();
  store.getState().openDossier(event!.id);
  store.getState().seek(0);
  expect(store.getState().dossierEvent).toBeNull();
});
```

- [ ] **Step 2: Run to verify failure**

Run: `bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: FAIL - the dossier stays open.

- [ ] **Step 3: Implement**

At the end of `seek`, look up the dossier event in `get().events`; if it exists and `target < entry.day`, `set({ dossierEvent: null })` (the focused event may stay).

- [ ] **Step 4: Run to verify pass**

Run: `bun run test -- src/store/__tests__/sandbox.test.ts`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

Run: `bun run typecheck && bun run test && bun run check`
Then: `git add -A && git commit -m "fix(store): close the dossier when stepping before its event"`

---

### Task 12: Integration, visual pass and release

**Files:**

- Modify: `package.json`, `src/config/app.ts` (version)
- Test: full suite

- [ ] **Step 1: Full gates**

Run: `bun run typecheck && bun run test && bun run check && bun run build`
Expected: all green, build succeeds.

- [ ] **Step 2: Visual pass**

Run `bun run dev` and check at 390, 780 and 1280: feed filters wrap, dossier fits the rail, stepper is reachable, no horizontal overflow (`document.documentElement.scrollWidth === clientWidth`), directives are disabled in review.

- [ ] **Step 3: Bump the version and commit**

Set `0.3.0` in `package.json` and `src/config/app.ts`, then:
`git add -A && git commit -m "chore(release): v0.3.0 - spectator directives"`
