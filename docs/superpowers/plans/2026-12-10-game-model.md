# Dollar Flu: Game Model Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the game model design into a working, tested foundation: declarative registries for measures, resources, severity and archive, wired into the existing engine without breaking share codes or determinism.

**Architecture:** Add a `src/sim/model/` registry layer that becomes the single authority for measures and lore. Extend `RunConfig` with optional fields (old `DF1` codes keep decoding), extend the engine to read the registries, and add validation tests that pin registry completeness, determinism and backward compatibility.

**Tech Stack:** TypeScript 7, React 19, Vite 8, Vitest 5, Zod 4, Bun at `~/.bun/bin`.

**Spec:** `docs/superpowers/specs/2026-12-10-game-model-design.md`

## Global Constraints

- Bun lives at `~/.bun/bin/bun`; run every script through it.
- New `RunConfig` fields are optional with runtime defaults; share-code version stays 1.
- Never change RNG draw order. Counter-based draws may use new slots only.
- `PatchEpi` and History keep their current compartments and 10-field layout.
- No ReUI additions. Base UI only if a control is needed.
- Every new mechanic ships with at least one event and one archive entry.
- Every registry number carries `EvidenceRef` provenance: canon, research or placeholder.
- One owner per file. Workstreams run in separate worktrees.
- Determinism means repeat-run determinism: same seed and config, same run twice.
- Never use port 3001. `GITHUB_TOKEN` is invalid; push with `env -u GITHUB_TOKEN git push`.

## Review Focus

1. An old `DF1` share code with no trust fields decodes and behaves exactly as before after the trust split. Test in Task 2.
2. An intervention with no severity profile accrues no strain and keeps its contact effect. Test in Task 3.
3. A bundle of every measure at full strength never drops remaining contacts below 0.22 and never goes negative. Test in Task 5.
4. The CFR ramp is continuous and monotone at exactly 50% and 150% hospital capacity. Test in Task 6.
5. Two runs with the same seed and the new event detectors produce identical event sequences. Test in Task 11.

---

### Task 1: Evidence types and the measure registry

**Files:**

- Create: `src/sim/model/evidence.ts`
- Create: `src/sim/model/measures.ts`
- Create: `src/sim/__tests__/model-measures.test.ts`
- Modify: `src/sim/interventions.ts` (re-export derived maps)

**Interfaces:**

- Produces: `Provenance`, `Confidence`, `EvidenceRef` (evidence.ts)
- Produces: `MeasureFamily`, `MeasureRung`, `MeasureDef`, `MEASURES: Record<InterventionKind, MeasureDef>`
- Produces: `MODIFIER_STRENGTHS` and `FATIGUE_HALF_LIFE_DAYS` derived from `MEASURES` and re-exported by `interventions.ts` with the same names and types as today.

- [ ] **Step 1: Write the failing test**

```ts
// src/sim/__tests__/model-measures.test.ts
import { describe, expect, it } from "vitest";
import { MEASURES } from "@/sim/model/measures";
import { MODIFIER_STRENGTHS, FATIGUE_HALF_LIFE_DAYS } from "@/sim/interventions";

describe("measure registry", () => {
  it("defines every intervention kind", () => {
    const kinds = [
      "isolation",
      "ringVax",
      "massVax",
      "schoolClosure",
      "workplace",
      "masking",
      "travelDomestic",
      "travelIntl",
      "surge",
      "bankHoliday",
      "depositGuarantee",
    ];
    for (const kind of kinds) expect(MEASURES[kind as keyof typeof MEASURES]).toBeDefined();
    expect(Object.keys(MEASURES).sort()).toEqual([...kinds].sort());
  });

  it("derives the legacy maps unchanged", () => {
    expect(MODIFIER_STRENGTHS.schoolClosure).toBe(0.38);
    expect(MODIFIER_STRENGTHS.masking).toBe(0.3);
    expect(FATIGUE_HALF_LIFE_DAYS.isolation).toBe(54);
    expect(FATIGUE_HALF_LIFE_DAYS.masking).toBe(Number.POSITIVE_INFINITY);
  });

  it("gives every measure evidence and sane numbers", () => {
    for (const def of Object.values(MEASURES)) {
      expect(def.evidence.source.length).toBeGreaterThan(0);
      expect(def.contactAtFull).toBeGreaterThanOrEqual(0);
      expect(def.contactAtFull).toBeLessThan(1);
      expect(def.fatigueHalfLifeDays).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/model-measures.test.ts`
Expected: FAIL, cannot resolve `@/sim/model/measures`.

- [ ] **Step 3: Implement the registry**

`evidence.ts` exports the three types with `Provenance = "canon" | "research" | "placeholder"`, `Confidence = "high" | "medium" | "low"`, and `EvidenceRef { provenance; confidence; source; note? }`.

`measures.ts` exports `MEASURES` with one entry per existing kind, copying the current values from `interventions.ts` verbatim (`isolation` 0.25/54, `ringVax` 0.15/Infinity, `massVax` 0.35/Infinity, `schoolClosure` 0.38/54, `workplace` 0.22/45, `masking` 0.3/Infinity with `adherenceCurve: "ramp"`, `travelDomestic` 0/54, `travelIntl` 0/54, `surge` 0/Infinity, `bankHoliday` 0.08/Infinity, `depositGuarantee` 0/Infinity), each with a family, a label and an `EvidenceRef` citing the research section. Derive both legacy maps with `Object.fromEntries`.

In `interventions.ts`, delete the two literal maps and re-export the derived ones.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/model-measures.test.ts src/sim/__tests__/interventions.test.ts`
Expected: PASS, including the existing adherence tests.

- [ ] **Step 5: Commit**

```bash
git add src/sim/model src/sim/__tests__/model-measures.test.ts src/sim/interventions.ts
git commit -m "feat(sim): measure registry with evidence provenance"
```

---

### Task 2: Resource state and the trust split

**Files:**

- Create: `src/sim/resources.ts`
- Create: `src/sim/__tests__/resources.test.ts`
- Modify: `src/sim/types.ts` (RunConfig fields)
- Modify: `src/sim/engine.ts` (setters)
- Modify: `src/sim/interventions.ts` (trust per measure)
- Modify: `src/lib/scenario.ts` (optional schema fields)
- Modify: `src/store/sandbox.ts` (directive trust target)

**Interfaces:**

- Produces: `Resources` type and `resolveTrust(config: RunConfig, use: "contact" | "medical"): number`
- Produces: `engine.setTrustReservoir(target: "government" | "publicHealth", value: number): void`
- RunConfig gains `trustGovernment?`, `trustPublicHealth?`, `strain?`, `vaccineDoses?`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { resolveTrust } from "@/sim/resources";
import { PRESETS } from "@/sim/presets";
import { combinedModifier } from "@/sim/interventions";
import { encodeShareCode, decodeShareCode } from "@/lib/scenario";

describe("resources", () => {
  it("falls back to the legacy trust scalar", () => {
    expect(resolveTrust({ ...PRESETS.extrapolated, trust: 0.5 }, "contact")).toBe(0.5);
    expect(resolveTrust({ ...PRESETS.extrapolated, trust: 0.5 }, "medical")).toBe(0.5);
  });

  it("separates government and public-health trust", () => {
    const config = { ...PRESETS.extrapolated, trustGovernment: 0.2, trustPublicHealth: 0.9 };
    expect(resolveTrust(config, "contact")).toBe(0.2);
    expect(resolveTrust(config, "medical")).toBe(0.9);
  });

  it("keeps old share codes decoding", () => {
    const oldCode = encodeShareCode({
      v: 1,
      name: "old",
      createdAt: "2026-12-08",
      config: PRESETS.extrapolated,
    });
    const decoded = decodeShareCode(oldCode);
    expect(decoded.config.trustGovernment).toBeUndefined();
    expect(combinedModifier(decoded.config, 1)).toBe(combinedModifier(PRESETS.extrapolated, 1));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/resources.test.ts`
Expected: FAIL, cannot resolve `@/sim/resources`.

- [ ] **Step 3: Implement**

`resolveTrust` reads the reservoir, then the legacy `trust`, then `DEFAULT_TRUST`. Contact measures use `contact`; `massVax`, `ringVax` and `isolation` use `medical` in `combinedModifier` and in the directive cost. Add the optional fields to `RunConfig` and to `RunConfigSchema` as `.optional()`. Add `setTrustReservoir` next to the existing `setTrust`, which stays. Directive records gain a `trustTarget?: "government" | "publicHealth"` defaulting to government; `issueDirective` writes to that reservoir.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/resources.test.ts src/lib/__tests__/scenario.test.ts src/sim/__tests__/directives.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/resources.ts src/sim/__tests__/resources.test.ts src/sim/types.ts src/sim/engine.ts src/sim/interventions.ts src/lib/scenario.ts src/store/sandbox.ts
git commit -m "feat(sim): split trust into government and public-health reservoirs"
```

---

### Task 3: Severity profile and strain

**Files:**

- Create: `src/sim/severity.ts`
- Create: `src/sim/__tests__/severity.test.ts`
- Modify: `src/sim/types.ts` (`SeverityProfile`, `Intervention.severity`)
- Modify: `src/sim/interventions.ts` (fatigue by restriction)
- Modify: `src/sim/events.ts` (protest and court detectors)
- Modify: `src/lib/scenario.ts` (severity schema)

**Interfaces:**

- Produces: `SeverityProfile { restriction: 0..5; enforcement: 0..3; legality: 0..3; coverage: number }`
- Produces: `strainPerDay(entry: Intervention): number`
- Produces: `fatigueHalfLife(entry: Intervention, base: number): number`

- [ ] **Step 1: Write the failing test**

```ts
import { strainPerDay, fatigueHalfLife } from "@/sim/severity";

describe("severity", () => {
  it("is neutral without a profile", () => {
    const entry = { kind: "lockdown" as const, startDay: 0, strength: 1 };
    expect(strainPerDay(entry)).toBe(0);
    expect(fatigueHalfLife(entry, 54)).toBe(54);
  });

  it("accrues strain from enforcement and coverage", () => {
    const quiet = {
      kind: "lockdown" as const,
      startDay: 0,
      strength: 1,
      severity: {
        restriction: 3 as const,
        enforcement: 0 as const,
        legality: 0 as const,
        coverage: 1,
      },
    };
    const hard = { ...quiet, severity: { ...quiet.severity, enforcement: 3 as const } };
    expect(strainPerDay(hard)).toBeGreaterThan(strainPerDay(quiet));
  });

  it("shortens fatigue with harder restriction", () => {
    const r1 = {
      kind: "lockdown" as const,
      startDay: 0,
      strength: 1,
      severity: {
        restriction: 1 as const,
        enforcement: 0 as const,
        legality: 0 as const,
        coverage: 1,
      },
    };
    const r5 = { ...r1, severity: { ...r1.severity, restriction: 5 as const } };
    expect(fatigueHalfLife(r5, 54)).toBeLessThan(fatigueHalfLife(r1, 54));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/severity.test.ts`
Expected: FAIL, cannot resolve `@/sim/severity`.

- [ ] **Step 3: Implement**

`strainPerDay = coverage * (1 + enforcement) * (1 + restriction / 5)`. `fatigueHalfLife` returns the base for R0-R2, 45 for R3 and 35 for R4-R5. In `adherence`, use `fatigueHalfLife(entry, def.fatigueHalfLifeDays)`; the engine accumulates `strain` into the run config each day. Add two `DEFAULT_EVENTS`: a protest (strain > 60 and trustGovernment < 0.3, repeat 30 days) that applies `trustGovernment -0.02`, and a court invalidation (an active entry with `legality: 3`, one-shot) that applies `-0.05`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/severity.test.ts src/sim/__tests__/events.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/severity.ts src/sim/__tests__/severity.test.ts src/sim/types.ts src/sim/interventions.ts src/sim/events.ts src/lib/scenario.ts
git commit -m "feat(sim): restriction/enforcement/legality profile with strain"
```

---

### Task 4: New measure kinds and rungs

**Files:**

- Modify: `src/sim/types.ts` (`InterventionKind`, `DirectiveId`)
- Modify: `src/sim/model/measures.ts` (entries and rungs)
- Modify: `src/lib/labels.ts`
- Modify: `src/lib/scenario.ts` (enum)
- Modify: `src/components/sandbox/ResponsePanel.tsx` (KINDS)
- Modify: `src/sim/directives.ts` (new directives)
- Create: `src/sim/__tests__/model-kinds.test.ts`

**Interfaces:**

- Adds kinds: `gatheringLimit`, `lockdown`, `curfew`, `travelQuarantine`.
- Adds directives: `limit-gatherings`, `order-lockdown`, `impose-curfew`, `quarantine-arrivals`.

- [ ] **Step 1: Write the failing test**

```ts
import { MEASURES } from "@/sim/model/measures";
import { DIRECTIVES } from "@/sim/directives";
import { combinedModifier } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";

describe("new measure kinds", () => {
  it("registers the four kinds with rungs", () => {
    for (const kind of ["gatheringLimit", "lockdown", "curfew", "travelQuarantine"] as const) {
      expect(MEASURES[kind]).toBeDefined();
      expect(MEASURES[kind].rungs?.length).toBeGreaterThan(0);
    }
  });

  it("exposes one directive per kind", () => {
    const kinds = Object.values(DIRECTIVES).map((d) => d.intervention.kind);
    for (const kind of ["gatheringLimit", "lockdown", "curfew"] as const)
      expect(kinds).toContain(kind);
  });

  it("reduces contacts when a lockdown is applied", () => {
    const config = {
      ...PRESETS.extrapolated,
      interventions: [{ kind: "lockdown" as const, startDay: 0, strength: 1 }],
    };
    expect(combinedModifier(config, 1)).toBeLessThan(combinedModifier(PRESETS.extrapolated, 1));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/model-kinds.test.ts`
Expected: FAIL, the kinds are not registered.

- [ ] **Step 3: Implement**

Use the rung table from the design doc: gathering limit 0.23 at 1000, 0.34 at 100, 0.42 at 10; lockdown 0.13, 0.45, 0.55; curfew 0.08; travel quarantine is a travel-stage measure with `travelAtFull: 0.8` and `contactAtFull: 0`. Add labels and hints, the Zod enum members, the panel entries and the four directives mapping to strength that reproduces each headline rung.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/model-kinds.test.ts src/lib/__tests__/scenario.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim src/lib src/components/sandbox/ResponsePanel.tsx
git commit -m "feat(sim): gathering limit, lockdown, curfew and arrival quarantine"
```

---

### Task 5: Bundle cap at the observed ceiling

**Files:**

- Modify: `src/sim/interventions.ts` (`combinedModifier` clamp)
- Modify: `src/sim/__tests__/interventions.test.ts`

**Interfaces:**

- Produces: `BUNDLE_REDUCTION_CAP = 0.78`; `combinedModifier` returns at least `0.22`.

- [ ] **Step 1: Write the failing test**

```ts
import type { InterventionKind } from "@/sim/types";
import { MEASURES } from "@/sim/model/measures";

it("caps the bundle at the observed 77-85% reduction", () => {
  const all = Object.keys(MEASURES).map((kind) => ({
    kind: kind as InterventionKind,
    startDay: 0,
    strength: 1,
  }));
  const config = { ...PRESETS.extrapolated, interventions: all };
  expect(combinedModifier(config, 1)).toBeCloseTo(0.22, 5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/interventions.test.ts`
Expected: FAIL, the modifier is below 0.22.

- [ ] **Step 3: Implement**

Replace `Math.max(0.05, modifier)` with `Math.max(1 - BUNDLE_REDUCTION_CAP, modifier)` and update the comment to cite the bundle evidence. Update any existing test that pinned 0.05.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/interventions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/interventions.ts src/sim/__tests__/interventions.test.ts
git commit -m "feat(sim): cap the measure bundle at the observed reduction"
```

---

### Task 6: CFR occupancy ramp

**Files:**

- Modify: `src/sim/disease.ts` (lethality by load)
- Modify: `src/sim/__tests__/disease.test.ts`
- Create: `src/sim/__tests__/capacity-ramp.test.ts`

**Interfaces:**

- Produces: `cfrAtLoad(cfr: number, cfrOverwhelmed: number, load: number): number` in `disease.ts`, logistic between load 0.5 and 1.5.

- [ ] **Step 1: Write the failing test**

```ts
import { cfrAtLoad } from "@/sim/disease";

describe("CFR ramp", () => {
  it("is continuous and monotone", () => {
    expect(cfrAtLoad(0.3, 0.9, 0.5)).toBeCloseTo(0.3, 5);
    expect(cfrAtLoad(0.3, 0.9, 1.5)).toBeCloseTo(0.9, 5);
    const mid = cfrAtLoad(0.3, 0.9, 1.0);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.9);
    expect(cfrAtLoad(0.3, 0.9, 1.01)).toBeGreaterThan(mid);
    expect(cfrAtLoad(0.3, 0.9, 2.0)).toBeCloseTo(0.9, 5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/capacity-ramp.test.ts`
Expected: FAIL, `cfrAtLoad` is not exported.

- [ ] **Step 3: Implement**

Logistic `t = clamp((load - 0.5) / 1.0, 0, 1)`, smoothstep `t*t*(3-2*t)`, `cfr + (cfrOverwhelmed - cfr) * s`. Replace the binary `h > capacity` branch in `stepPatch` with this. Keep `cfrOverwhelmed >= cfr` clamped.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/capacity-ramp.test.ts src/sim/__tests__/disease.test.ts`
Expected: PASS after updating the overwhelmed test to the ramp.

- [ ] **Step 5: Commit**

```bash
git add src/sim/disease.ts src/sim/__tests__/capacity-ramp.test.ts src/sim/__tests__/disease.test.ts
git commit -m "feat(sim): continuous CFR ramp across hospital capacity"
```

---

### Task 7: Money pressure regime

**Files:**

- Create: `src/sim/money.ts`
- Create: `src/sim/__tests__/money.test.ts`
- Modify: `src/sim/events.ts` (regime transitions)
- Modify: `src/sim/types.ts` (`cashRouteMultiplier?`)
- Modify: `src/sim/disease.ts` (optional fomite term, new RNG slot)
- Modify: `src/sim/presets.ts` (canon multiplier)

**Interfaces:**

- Produces: `cashPressure(input: { usDeaths: number; trust: number; strain: number }): "normal" | "hoarding" | "run"`
- RunConfig gains `cashRouteMultiplier?: number`, default 0 (off).

- [ ] **Step 1: Write the failing test**

```ts
import { cashPressure } from "@/sim/money";

describe("money pressure", () => {
  it("moves from normal to hoarding to run", () => {
    expect(cashPressure({ usDeaths: 10, trust: 0.6, strain: 0 })).toBe("normal");
    expect(cashPressure({ usDeaths: 20_000, trust: 0.4, strain: 20 })).toBe("hoarding");
    expect(cashPressure({ usDeaths: 200_000, trust: 0.1, strain: 80 })).toBe("run");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/money.test.ts`
Expected: FAIL, cannot resolve `@/sim/money`.

- [ ] **Step 3: Implement**

Thresholds documented as placeholders in the registry. Emit events on transitions only (one-shot per regime, with repeat disabled). In `disease.ts`, when `cashRouteMultiplier > 0`, add a fomite force of infection `s * k * multiplier * pressureFactor` using a new RNG slot key so existing draws are untouched; `k` is a placeholder constant in `money.ts`. The canon preset sets 100.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/money.test.ts src/sim/__tests__/engine.test.ts`
Expected: PASS, and the existing determinism test still passes.

- [ ] **Step 5: Commit**

```bash
git add src/sim/money.ts src/sim/__tests__/money.test.ts src/sim/events.ts src/sim/types.ts src/sim/disease.ts src/sim/presets.ts
git commit -m "feat(sim): cash pressure regime and optional fomite route"
```

---

### Task 8: Travel split and per-level calibration

**Files:**

- Modify: `src/sim/travel.ts` (voluntary drop, exponents, arrival quarantine)
- Modify: `src/sim/__tests__/travel.test.ts`
- Modify: `src/sim/engine.ts` (pass pressure)

**Interfaces:**

- Produces: `voluntaryTravelScale(load: number): number` in `travel.ts`, 1 down to 0.5.
- `TRAVEL_CALIBRATION` distance exponents become world 1.0, US 1.5, NYC 2.0 with a 2 km floor at level 2.

- [ ] **Step 1: Write the failing test**

```ts
import { voluntaryTravelScale } from "@/sim/travel";

describe("travel split", () => {
  it("drops voluntary travel as hospital load rises", () => {
    expect(voluntaryTravelScale(0)).toBe(1);
    expect(voluntaryTravelScale(1)).toBeLessThan(1);
    expect(voluntaryTravelScale(2)).toBeLessThanOrEqual(voluntaryTravelScale(1));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/travel.test.ts`
Expected: FAIL, `voluntaryTravelScale` is not exported.

- [ ] **Step 3: Implement**

`voluntaryTravelScale(load) = 1 - 0.5 * clamp(load, 0, 1)` applied on top of the mandated scale only when `panicBehavior` is on. Arrival quarantine scales inbound flow by `1 - travelAtFull * strength`. Change the calibration exponents and floor. Update the tests that pin air vs commuting decay and the distance floor.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/travel.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/travel.ts src/sim/engine.ts src/sim/__tests__/travel.test.ts
git commit -m "feat(sim): voluntary travel split, per-level decay, arrival quarantine"
```

---

### Task 9: Disease parameter extensions

**Files:**

- Modify: `src/sim/types.ts` (`DiseaseParams`)
- Modify: `src/sim/disease.ts` (initial immunity, presymptomatic, vaccine efficacy)
- Modify: `src/sim/engine.ts` (seeding)
- Modify: `src/sim/presets.ts`
- Modify: `src/lib/scenario.ts`, `src/lib/labels.ts`, `src/components/sandbox/OutbreakPanel.tsx`
- Create: `src/sim/__tests__/disease-params.test.ts`

**Interfaces:**

- `DiseaseParams` gains `initialImmuneFraction?`, `presymptomaticInfectiousness?`, `vaccineEfficacy?`, all optional with defaults 0, 0 and 1.

- [ ] **Step 1: Write the failing test**

```ts
import { OutbreakEngine } from "@/sim/engine";
// build with the test tree helper
it("seeds pre-existing immunity", () => {
  const engine = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params: { ...TEST_PARAMS, initialImmuneFraction: 0.05 },
  });
  engine.seed("US-NY-NYC-MN", 100);
  const state = engine.patchState("US-NY-NYC-MN");
  expect(state.r).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/disease-params.test.ts`
Expected: FAIL, `r` stays 0.

- [ ] **Step 3: Implement**

Seeding sets `r = population * initialImmuneFraction` and `s = population - r`. `stepPatch` adds `presymptomaticInfectiousness * (e stages)` to the infectious pressure. `massVax` and `ringVax` strengths multiply by `vaccineEfficacy`. Set canon `hospDays: 10`, `initialImmuneFraction: 0.05`, `vaccineEfficacy: 0`; leave other presets at defaults. Wire the three controls into the panel and schema.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/disease-params.test.ts src/sim/__tests__/engine.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim src/lib src/components/sandbox/OutbreakPanel.tsx
git commit -m "feat(sim): initial immunity, presymptomatic spread and vaccine efficacy"
```

---

### Task 10: Archive registry

**Files:**

- Create: `src/sim/model/archive.ts`
- Create: `src/sim/__tests__/archive.test.ts`
- Modify: `src/sim/events.ts` (archiveId links)
- Modify: `src/sim/stories.ts` (chapter labels)

**Interfaces:**

- Produces: `Chapter`, `ArchiveEntry`, `CHAPTERS`, `ARCHIVE_ENTRIES`, `archiveById(id)`.
- `EventDef` and `EventRecord` gain `archiveId?: string` and `related?: string[]`.

- [ ] **Step 1: Write the failing test**

```ts
import { ARCHIVE_ENTRIES, CHAPTERS, archiveById } from "@/sim/model/archive";
import { DEFAULT_EVENTS } from "@/sim/events";

describe("archive", () => {
  it("has unique ids and at least three entries per chapter", () => {
    const ids = ARCHIVE_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const chapter of CHAPTERS) {
      expect(
        ARCHIVE_ENTRIES.filter((entry) => entry.chapter === chapter.id).length,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("resolves every event archive link", () => {
    for (const event of DEFAULT_EVENTS)
      if (event.archiveId) expect(archiveById(event.archiveId)).toBeDefined();
  });

  it("makes every entry reachable", () => {
    const linked = new Set([
      ...DEFAULT_EVENTS.map((e) => e.archiveId).filter(Boolean),
      ...CHAPTERS.map((c) => c.unlockEntry),
    ]);
    for (const entry of ARCHIVE_ENTRIES) expect(linked.has(entry.id)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/archive.test.ts`
Expected: FAIL, cannot resolve `@/sim/model/archive`.

- [ ] **Step 3: Implement**

Chapters use the six ids from the design doc. Author at least 18 entries following the `lore-bible` skill, in the three registers, each tagged with provenance and sources. Link existing events to entries, and give each chapter one guaranteed unlock entry so the reachability test passes. Update `ScenarioSchema` only if beats carry `archiveId` (they do not; beats carry `lore`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/archive.test.ts src/sim/__tests__/stories.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/model/archive.ts src/sim/__tests__/archive.test.ts src/sim/events.ts src/sim/stories.ts
git commit -m "feat(sim): chaptered archive registry linked to events"
```

---

### Task 11: New event detectors

**Files:**

- Modify: `src/sim/events.ts` (five detectors)
- Create: `src/sim/__tests__/events-foundation.test.ts`

**Interfaces:**

- Adds event ids: `protest-unrest`, `court-invalidation`, `misinformation-wave`, `vaccine-safety-shock`, `travel-rebound`.

- [ ] **Step 1: Write the failing test**

```ts
it("fires each new detector under its condition", () => {
  const ctx = contextWith({
    trustGovernment: 0.2,
    strain: 70,
    activeKinds: ["lockdown"],
    vaccineReleased: true,
    travelScale: 0.9,
  });
  const fired = evaluateEvents([...defsOf(DEFAULT_EVENTS)], ctx).map((e) => e.id);
  expect(fired).toContain("protest-unrest");
  expect(fired).toContain("misinformation-wave");
});

it("is deterministic with the new detectors", () => {
  const a = runDays(PRESETS.canon, 60);
  const b = runDays(PRESETS.canon, 60);
  expect(a.map((e) => e.id + e.day)).toEqual(b.map((e) => e.id + e.day));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/events-foundation.test.ts`
Expected: FAIL, the ids are missing.

- [ ] **Step 3: Implement**

Each detector uses existing `when`, `requires` and `repeat` fields, applies at most one resource delta, and carries an `archiveId`. Misinformation cuts public-health trust and mass-vax adherence; the vaccine shock pauses vaccination for 14 days; travel rebound requires a falling travel scale while cases fall.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/events-foundation.test.ts src/sim/__tests__/events.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/events.ts src/sim/__tests__/events-foundation.test.ts
git commit -m "feat(sim): protest, court, misinformation, vaccine shock and travel rebound events"
```

---

### Task 12: Archetype presets

**Files:**

- Modify: `src/sim/presets.ts` (`voluntary`, `cordon`, `border-only`)
- Modify: `src/lib/labels.ts` (briefings)
- Modify: `src/sim/__tests__/directives.test.ts` or create `presets.test.ts`
- Modify: `src/lib/__tests__/scenario.test.ts` (round-trip)

**Interfaces:**

- `PresetId` gains the three ids. Each preset has a `story` and a briefing line.

- [ ] **Step 1: Write the failing test**

```ts
it("round-trips every preset through a share code", () => {
  for (const preset of Object.values(PRESETS)) {
    const decoded = decodeShareCode(
      encodeShareCode({ v: 1, name: "p", createdAt: "2026-12-10", config: preset }),
    );
    expect(decoded.config.params).toEqual(preset.params);
    expect(decoded.config.story).toBe(preset.story);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/lib/__tests__/scenario.test.ts`
Expected: FAIL, the new presets lack a story or the ids are missing.

- [ ] **Step 3: Implement**

`voluntary`: no interventions, `panicBehavior: true`, `trust: 0.7`, `story: "containment"`. `cordon`: `lockdown` strength 1 at day 0, `trust: 0.4`, `autoResponse: "aggressive"`, `story: "canon"`. `border-only`: `travelIntl` strength 1, `story: "canon"`. Briefings go in `labels.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/lib/__tests__/scenario.test.ts src/sim/__tests__/presets.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/presets.ts src/lib/labels.ts src/lib/__tests__/scenario.test.ts
git commit -m "feat(sim): voluntary, cordon and border-only archetype presets"
```

---

### Task 13: Balance table and placeholder list

**Files:**

- Create: `src/sim/model/balance.ts`
- Create: `src/sim/__tests__/balance.test.ts`
- Modify: `src/components/sandbox/DebugDialog.tsx` (dump action)

**Interfaces:**

- Produces: `balanceRows(): BalanceRow[]` and `placeholderRows(): BalanceRow[]`.

- [ ] **Step 1: Write the failing test**

```ts
import { balanceRows, placeholderRows } from "@/sim/model/balance";

it("lists every measure and flags placeholders", () => {
  const rows = balanceRows();
  expect(rows.length).toBeGreaterThanOrEqual(Object.keys(MEASURES).length);
  for (const row of placeholderRows()) expect(row.evidence.provenance).toBe("placeholder");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/balance.test.ts`
Expected: FAIL, cannot resolve `@/sim/model/balance`.

- [ ] **Step 3: Implement**

`balanceRows` flattens measures (contact, fatigue, rungs), disease presets, capacity, adherence floor and trust scale into `{ id, value, unit, evidence }`. Existing constants without a research number get `placeholder`. The Debug dialog gets a "Copy balance table" action.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/sim/__tests__/balance.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sim/model/balance.ts src/sim/__tests__/balance.test.ts src/components/sandbox/DebugDialog.tsx
git commit -m "feat(sim): balance table with placeholder list"
```
