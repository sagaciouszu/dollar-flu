import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { decodeShareCode, encodeShareCode, scenarioFromConfig } from "@/lib/scenario";
import { TEST_CONFIG, TEST_PARAMS } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { stepPatch } from "@/sim/disease";
import { OutbreakEngine } from "@/sim/engine";
import { clampVaccineEfficacy, combinedModifier, vaccineProtection } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { PatchEpi, RunConfig } from "@/sim/types";

const tree = () => buildPatchTree(POPULATION_ROWS, PATCH_META);

describe("initialImmuneFraction seeding", () => {
  it("seeds pre-existing immunity out of the susceptible pool", () => {
    const t = tree();
    const engine = new OutbreakEngine(t, {
      ...TEST_CONFIG,
      seedLocation: "US-NY-NYC-MN",
      initialInfections: 100,
      params: { ...TEST_PARAMS, initialImmuneFraction: 0.05 },
    });
    const state = engine.patchState("US-NY-NYC-MN");
    const population = t.nodes.get("US-NY-NYC-MN")?.population ?? 0;
    expect(population).toBeGreaterThan(0);
    expect(state.r).toBeGreaterThan(0);
    expect(state.r).toBeCloseTo(population * 0.05, 6);
    // Seed infections come out of s, not out of r.
    expect(state.i.reduce((a, b) => a + b, 0)).toBe(100);
    expect(state.s).toBeCloseTo(population * 0.95 - 100, 6);
    // Immunity is population-wide, not only at the seed patch.
    expect(engine.patchState("US-NY-NYC-BX").r).toBeGreaterThan(0);
  });

  it("defaults to no pre-existing immunity", () => {
    const engine = new OutbreakEngine(tree(), {
      ...TEST_CONFIG,
      seedLocation: "US-NY-NYC-MN",
      initialInfections: 100,
    });
    const state = engine.patchState("US-NY-NYC-MN");
    expect(state.r).toBe(0);
    expect(state.i.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("clamps s at zero when the fraction covers the whole population", () => {
    const t = tree();
    const engine = new OutbreakEngine(t, {
      ...TEST_CONFIG,
      seedLocation: "US-NY-NYC-MN",
      initialInfections: 100,
      params: { ...TEST_PARAMS, initialImmuneFraction: 2 },
    });
    const state = engine.patchState("US-NY-NYC-MN");
    const population = t.nodes.get("US-NY-NYC-MN")?.population ?? 0;
    expect(state.r).toBeCloseTo(population, 6);
    expect(state.s).toBe(0);
    expect(state.s).toBeGreaterThanOrEqual(0);
  });
});

describe("presymptomaticInfectiousness", () => {
  const exposedOnly = (): PatchEpi => ({
    ...emptyEpi(),
    s: 990_000,
    e: [10_000, 0, 0],
  });

  it("lets E stages drive new infections without extra draws changing progression", () => {
    const ctx = { seed: 1, patch: "X" as const, day: 0, contactModifier: 1 };
    const off = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: 0 },
      ctx,
    );
    const on = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: 1 },
      ctx,
    );
    // With no infectious pool, presymptomatic spread alone creates cases.
    expect(off.s).toBe(990_000);
    expect(on.s).toBeLessThan(990_000 - 1000);
    // The new cases enter e[0] after progression, so the progressed
    // compartments (e[1], e[2], i) match the zero case exactly.
    expect(on.e[1]).toBe(off.e[1]);
    expect(on.e[2]).toBe(off.e[2]);
    expect(on.i).toEqual(off.i);
    expect(on.e[0]).toBeGreaterThan(off.e[0]);
  });

  it("clamps presymptomaticInfectiousness to 0..1", () => {
    const ctx = { seed: 1, patch: "X" as const, day: 0, contactModifier: 1 };
    const atOne = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: 1 },
      ctx,
    );
    const aboveOne = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: 2 },
      ctx,
    );
    expect(aboveOne.s).toBe(atOne.s);
    const atZero = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: 0 },
      ctx,
    );
    const belowZero = stepPatch(
      exposedOnly(),
      1_000_000,
      { ...TEST_PARAMS, presymptomaticInfectiousness: -1 },
      ctx,
    );
    expect(belowZero.s).toBe(atZero.s);
  });

  it("defaults to no presymptomatic spread", () => {
    const next = stepPatch(exposedOnly(), 1_000_000, TEST_PARAMS, {
      seed: 1,
      patch: "X",
      day: 0,
      contactModifier: 1,
    });
    expect(next.s).toBe(990_000);
  });
});

describe("vaccineEfficacy", () => {
  const withVax = (
    kind: "massVax" | "ringVax" | "mandatoryVax",
    vaccineEfficacy?: number,
  ): RunConfig => ({
    ...TEST_CONFIG,
    adherenceDecay: false,
    // These cases pin the contact-channel arithmetic, which stays selectable.
    vaccineChannel: "contact",
    interventions: [{ kind, startDay: 0, strength: 1 }],
    params: vaccineEfficacy === undefined ? TEST_PARAMS : { ...TEST_PARAMS, vaccineEfficacy },
  });

  it("credits the same efficacy to protection on the default channel", () => {
    const config = { ...withVax("massVax", 0.5), vaccineChannel: undefined };
    expect(vaccineProtection(config, 10)).toBeCloseTo(0.35 * 0.5, 10);
    expect(combinedModifier(config, 10)).toBe(1);
  });

  it("scales massVax and ringVax in combinedModifier", () => {
    expect(combinedModifier(withVax("massVax", 0), 10)).toBe(1);
    expect(combinedModifier(withVax("massVax", 0.5), 10)).toBeCloseTo(1 - 0.35 * 0.5, 10);
    expect(combinedModifier(withVax("massVax", 1), 10)).toBeCloseTo(1 - 0.35, 10);
    expect(combinedModifier(withVax("ringVax", 0), 10)).toBe(1);
    expect(combinedModifier(withVax("ringVax", 0.5), 10)).toBeCloseTo(1 - 0.15 * 0.5, 10);
  });

  it("scales the mandatory inoculation by efficacy too", () => {
    expect(combinedModifier(withVax("mandatoryVax", 0), 10)).toBe(1);
    expect(combinedModifier(withVax("mandatoryVax", 0.5), 10)).toBeCloseTo(1 - 0.3 * 0.5, 10);
  });

  it("defaults to full efficacy when absent", () => {
    expect(combinedModifier(withVax("massVax"), 10)).toBeCloseTo(1 - 0.35, 10);
    expect(combinedModifier(withVax("ringVax"), 10)).toBeCloseTo(1 - 0.15, 10);
  });

  it("clamps efficacy to the unit interval", () => {
    expect(clampVaccineEfficacy(5)).toBe(1);
    expect(clampVaccineEfficacy(-2)).toBe(0);
    expect(clampVaccineEfficacy(undefined)).toBe(1);
    expect(combinedModifier(withVax("massVax", 5), 10)).toBeCloseTo(1 - 0.35, 10);
  });
});

describe("canon preset and share schema", () => {
  it("sets canon hospDays, initial immunity, presymptomatic share and zero vaccine efficacy", () => {
    expect(PRESETS.canon.params.hospDays).toBe(10);
    expect(PRESETS.canon.params.initialImmuneFraction).toBe(0.05);
    expect(PRESETS.canon.params.presymptomaticInfectiousness).toBe(0.3);
    expect(PRESETS.canon.params.vaccineEfficacy).toBe(0);
    // Other presets leave the new params at their runtime defaults.
    expect(PRESETS.extrapolated.params.initialImmuneFraction).toBeUndefined();
    expect(PRESETS.extrapolated.params.vaccineEfficacy).toBeUndefined();
  });

  it("round-trips the new params through a share code", () => {
    const scenario = scenarioFromConfig("t", {
      ...TEST_CONFIG,
      params: {
        ...TEST_PARAMS,
        initialImmuneFraction: 0.05,
        presymptomaticInfectiousness: 0.4,
        vaccineEfficacy: 0.8,
      },
    });
    const decoded = decodeShareCode(encodeShareCode(scenario));
    expect(decoded.config.params.initialImmuneFraction).toBe(0.05);
    expect(decoded.config.params.presymptomaticInfectiousness).toBe(0.4);
    expect(decoded.config.params.vaccineEfficacy).toBe(0.8);
  });
});
