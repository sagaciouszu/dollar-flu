import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode } from "@/lib/scenario";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { OutbreakEngine } from "@/sim/engine";
import { combinedModifier } from "@/sim/interventions";
import {
  fatigueHalfLife,
  STRAIN_DECAY_PER_DAY,
  strainPerDay,
  TRUST_RECOVERY_PER_DAY,
} from "@/sim/severity";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, RunConfig } from "@/sim/types";

const entry = (severity?: Intervention["severity"]): Intervention => ({
  kind: "workplace",
  startDay: 0,
  strength: 1,
  ...(severity ? { severity } : {}),
});

describe("severity", () => {
  it("is neutral without a profile", () => {
    const neutral: Intervention = { kind: "workplace", startDay: 0, strength: 1 };
    expect(strainPerDay(neutral)).toBe(0);
    expect(fatigueHalfLife(neutral, 54)).toBe(54);
  });

  it("accrues strain from enforcement and coverage", () => {
    const quiet = entry({ restriction: 3, enforcement: 0, legality: 0, coverage: 1 });
    const hard = entry({ restriction: 3, enforcement: 3, legality: 0, coverage: 1 });
    expect(strainPerDay(hard)).toBeGreaterThan(strainPerDay(quiet));
    expect(strainPerDay(entry({ ...quiet.severity!, coverage: 0 }))).toBe(0);
    expect(strainPerDay(quiet)).toBeCloseTo(1 * (1 + 0) * (1 + 3 / 5));
  });

  it("shortens fatigue with harder restriction", () => {
    const r1 = entry({ restriction: 1, enforcement: 0, legality: 0, coverage: 1 });
    const r3 = entry({ restriction: 3, enforcement: 0, legality: 0, coverage: 1 });
    const r5 = entry({ restriction: 5, enforcement: 0, legality: 0, coverage: 1 });
    expect(fatigueHalfLife(r1, 54)).toBe(54);
    expect(fatigueHalfLife(r3, 54)).toBe(45);
    expect(fatigueHalfLife(r5, 54)).toBe(35);
    expect(fatigueHalfLife(r5, 54)).toBeLessThan(fatigueHalfLife(r1, 54));
  });

  it("lets restriction shorten adherence through combinedModifier", () => {
    const base: RunConfig = { ...TEST_CONFIG, trust: 1 };
    const mild: RunConfig = {
      ...base,
      interventions: [entry({ restriction: 1, enforcement: 0, legality: 0, coverage: 1 })],
    };
    const severe: RunConfig = {
      ...base,
      interventions: [entry({ restriction: 5, enforcement: 0, legality: 0, coverage: 1 })],
    };
    // Later in the run the harder-restricted measure has fatigued further,
    // so its remaining contact reduction is smaller (modifier closer to 1).
    // Workplace base half-life is 45d; R5 caps it at 35d.
    expect(combinedModifier(severe, 90)).toBeGreaterThan(combinedModifier(mild, 90));
    // Without a profile the modifier is identical to the pre-severity behaviour.
    const plain: RunConfig = { ...base, interventions: [entry()] };
    expect(combinedModifier(plain, 90)).toBe(
      combinedModifier(
        {
          ...base,
          interventions: [entry({ restriction: 2, enforcement: 3, legality: 3, coverage: 0 })],
        },
        90,
      ),
    );
  });

  it("round-trips severity through a share code at version 1", () => {
    const config: RunConfig = {
      ...TEST_CONFIG,
      interventions: [entry({ restriction: 4, enforcement: 2, legality: 1, coverage: 0.8 })],
    };
    const decoded = decodeShareCode(
      encodeShareCode({ v: CURRENT_VERSION, name: "sev", createdAt: "2026-12-08", config }),
    );
    expect(decoded.config.interventions[0]?.severity).toEqual({
      restriction: 4,
      enforcement: 2,
      legality: 1,
      coverage: 0.8,
    });
  });
});

describe("strain accrual and detectors in the engine", () => {
  const makeEngine = (overrides: Partial<RunConfig> = {}) =>
    new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
      ...TEST_CONFIG,
      ...overrides,
    });

  it("accrues strain into the run config each day", () => {
    const engine = makeEngine({
      interventions: [entry({ restriction: 3, enforcement: 1, legality: 0, coverage: 1 })],
    });
    engine.runTo(10);
    const perDay = strainPerDay(
      entry({ restriction: 3, enforcement: 1, legality: 0, coverage: 1 }),
    );
    // Restrictions add strain; a quiet day lets it ease by the decay term.
    expect(engine.configRef.strain).toBeCloseTo(perDay * 10 - STRAIN_DECAY_PER_DAY * 10);
  });

  it("accrues no strain without a severity profile", () => {
    const engine = makeEngine({ interventions: [entry()] });
    engine.runTo(10);
    expect(engine.configRef.strain ?? 0).toBe(0);
  });

  it("fires a protest when strain is high and government trust is low, costing trust", () => {
    // Start clear of the 60 threshold: strain now decays 0.25/day.
    const engine = makeEngine({ strain: 70, trustGovernment: 0.2 });
    engine.runTo(18);
    const protests = engine.events().filter((e) => e.id === "protest");
    expect(protests.length).toBeGreaterThanOrEqual(1);
    expect(engine.configRef.trustGovernment).toBeLessThan(0.2);
  });

  it("does not protest while strain or trust conditions are unmet", () => {
    const calm = makeEngine({ strain: 10, trustGovernment: 0.2 });
    calm.runTo(16);
    expect(calm.events().some((e) => e.id === "protest")).toBe(false);
    const trusted = makeEngine({ strain: 61, trustGovernment: 0.9 });
    trusted.runTo(16);
    expect(trusted.events().some((e) => e.id === "protest")).toBe(false);
  });

  it("recovers trust under the strain line, clamped at full", () => {
    const calm = makeEngine({ strain: 0, trustGovernment: 0.2, trustPublicHealth: 0.2 });
    calm.runTo(10);
    expect(calm.configRef.trustGovernment).toBeCloseTo(0.3);
    expect(calm.configRef.trustPublicHealth).toBeCloseTo(0.3);
    const full = makeEngine({ strain: 0, trustGovernment: 0.95 });
    full.runTo(10);
    expect(full.configRef.trustGovernment).toBe(1);
  });

  it("does not recover trust above the strain line", () => {
    const strained = makeEngine({ strain: 80, trustGovernment: 0.2 });
    strained.runTo(10);
    expect(strained.configRef.trustGovernment).toBeLessThan(0.2);
  });

  it("invalidates a legality-3 entry once per entry, costing trust", () => {
    const doomed = entry({ restriction: 3, enforcement: 1, legality: 3, coverage: 0 });
    const engine = makeEngine({ interventions: [doomed], trustGovernment: 0.5 });
    engine.runTo(15);
    const court = engine.events().filter((e) => e.id === "court-invalidation");
    expect(court).toHaveLength(1);
    expect(court[0]?.repeatKey).toBe("court-invalidation:workplace:0");
    // The court takes 0.05; the fifteen calm days under the strain line give
    // 0.15 back through passive recovery.
    expect(engine.configRef.trustGovernment).toBeCloseTo(0.45 + 15 * TRUST_RECOVERY_PER_DAY);
    expect(engine.configRef.interventions.some((i) => i.kind === "workplace")).toBe(false);
  });

  it("invalidates each legality-3 entry separately", () => {
    const a = entry({ restriction: 3, enforcement: 1, legality: 3, coverage: 0 });
    const b: Intervention = {
      kind: "schoolClosure",
      startDay: 1,
      strength: 1,
      severity: { restriction: 3, enforcement: 1, legality: 3, coverage: 0 },
    };
    const engine = makeEngine({ interventions: [a, b], trustGovernment: 0.5 });
    engine.runTo(16);
    const court = engine.events().filter((e) => e.id === "court-invalidation");
    expect(court).toHaveLength(2);
    // Two courts take 0.1; the sixteen calm days give 0.16 back.
    expect(engine.configRef.trustGovernment).toBeCloseTo(0.4 + 16 * TRUST_RECOVERY_PER_DAY);
    expect(engine.configRef.interventions).toHaveLength(0);
  });
});

describe("severity survives intervention edits through the store", () => {
  const profile = {
    restriction: 3 as const,
    enforcement: 1 as const,
    legality: 0 as const,
    coverage: 0.9,
  };
  const severityEntry: Intervention = {
    kind: "workplace",
    startDay: 0,
    endDay: 90,
    strength: 1,
    severity: profile,
  };

  it("survives a strength edit after loading from a share code, and strain still accrues", async () => {
    const { createSandboxStore } = await import("@/store/sandbox");
    const code = encodeShareCode({
      v: CURRENT_VERSION,
      name: "sev-load",
      createdAt: "2026-12-08",
      config: { ...TEST_CONFIG, interventions: [severityEntry] },
    });
    const store = createSandboxStore();
    store.getState().loadScenario(decodeShareCode(code));
    expect(store.getState().config.interventions[0]?.severity).toEqual(profile);

    store.getState().setInterventionStrength("workplace", 0.4);
    const edited = store.getState().config.interventions.find((i) => i.kind === "workplace");
    expect(edited?.strength).toBe(0.4);
    expect(edited?.endDay).toBe(90);
    expect(edited?.severity).toEqual(profile);

    store.getState().advanceDays(5);
    expect(store.getState().config.strain).toBeGreaterThan(0);
    expect(store.getState().config.strain).toBeCloseTo(
      strainPerDay(severityEntry) * 5 - STRAIN_DECAY_PER_DAY * 5,
    );
    expect(
      store.getState().config.interventions.find((i) => i.kind === "workplace")?.severity,
    ).toEqual(profile);
  });

  it("survives toggling a measure off and back on", async () => {
    const { createSandboxStore } = await import("@/store/sandbox");
    const store = createSandboxStore();
    store.getState().start({ ...TEST_CONFIG, interventions: [severityEntry] });
    store.getState().toggleIntervention("workplace");
    expect(store.getState().config.interventions.some((i) => i.kind === "workplace")).toBe(false);
    store.getState().toggleIntervention("workplace");
    const reenabled = store.getState().config.interventions.find((i) => i.kind === "workplace");
    expect(reenabled?.severity).toEqual(profile);
    store.getState().advanceDays(3);
    expect(store.getState().config.strain).toBeGreaterThan(0);
  });

  it("survives directive re-application over an existing severity-bearing entry", async () => {
    const { createSandboxStore } = await import("@/store/sandbox");
    const school: Intervention = {
      kind: "schoolClosure",
      startDay: 0,
      strength: 1,
      severity: profile,
    };
    const store = createSandboxStore();
    store.getState().start({ ...TEST_CONFIG, interventions: [school] });
    expect(store.getState().issueDirective("close-schools", { eventId: "e-sev", level: 2 })).toBe(
      true,
    );
    const entryAfter = store
      .getState()
      .config.interventions.find((i) => i.kind === "schoolClosure");
    expect(entryAfter?.severity).toEqual(profile);
    store.getState().advanceDays(4);
    expect(store.getState().config.strain).toBeGreaterThan(0);
  });
});

describe("store strain sync", () => {
  it("mirrors engine strain into the store config without reverting store settings", async () => {
    const { createSandboxStore } = await import("@/store/sandbox");
    const store = createSandboxStore();
    store.getState().start({
      ...TEST_CONFIG,
      interventions: [entry({ restriction: 3, enforcement: 1, legality: 0, coverage: 1 })],
    });
    store.getState().setAutoResponse("aggressive");
    store.getState().advanceDays(5);
    expect(store.getState().config.strain).toBeGreaterThan(0);
    expect(store.getState().config.autoResponse).toBe("aggressive");
  });
});
