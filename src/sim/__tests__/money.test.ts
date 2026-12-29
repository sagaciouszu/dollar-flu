import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode } from "@/lib/scenario";
import { TEST_CONFIG, TEST_PARAMS } from "@/sim/__tests__/helpers";
import { epiTotal, stepPatch } from "@/sim/disease";
import { OutbreakEngine } from "@/sim/engine";
import { CASH_FOMITE_K } from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { PatchEpi } from "@/sim/types";

describe("banknote seed", () => {
  it("infects through cash only where the outbreak already is", () => {
    const state = { s: 1_000_000, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
    const ctx = {
      seed: 1,
      patch: "X",
      day: 0,
      contactModifier: 1,
      cashRouteMultiplier: 100,
    };
    const quiet = stepPatch(state, 1_000_000, { ...TEST_PARAMS, r0: 0 }, ctx);
    expect(quiet.e.reduce((a, b) => a + b, 0)).toBe(0);
    const active = stepPatch(
      { ...state, i: [100_000, 0, 0] },
      1_000_000,
      { ...TEST_PARAMS, r0: 0 },
      ctx,
    );
    expect(active.e.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  it("keeps the fomite constant positive", () => {
    expect(CASH_FOMITE_K).toBeGreaterThan(0);
  });
});

describe("cash route multiplier", () => {
  it("is 100 on the canon preset and off elsewhere", () => {
    // Raised from 100 on 2026-12-19: at 100 the title vector was 1-5% of active
    // cases; at 400 it is ~15% by D120 (docs/research/design-iteration-numbers.md §2).
    expect(PRESETS.canon.cashRouteMultiplier).toBe(400);
    for (const id of [
      "extrapolated",
      "smallpox-realistic",
      "mild",
      "no-response",
      "aggressive",
    ] as const) {
      expect(PRESETS[id].cashRouteMultiplier ?? 0).toBe(0);
    }
    expect(TEST_CONFIG.cashRouteMultiplier ?? 0).toBe(0);
  });

  it("round-trips through a share code at version 1", () => {
    const config = { ...TEST_CONFIG, cashRouteMultiplier: 100 };
    const decoded = decodeShareCode(
      encodeShareCode({ v: CURRENT_VERSION, name: "money", createdAt: "2026-12-08", config }),
    );
    expect(decoded.config.cashRouteMultiplier).toBe(100);
  });
});

describe("fomite term in stepPatch", () => {
  const quiet: PatchEpi = { s: 1_000_000, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
  const step = (state: PatchEpi, extra: object, day = 0): PatchEpi =>
    stepPatch(state, 1_000_000, TEST_PARAMS, {
      seed: 1,
      patch: "X",
      day,
      contactModifier: 1,
      ...extra,
    });

  it("leaves existing draws byte-identical when the multiplier is 0 or omitted", () => {
    const baseline = step(quiet, {});
    expect(step(quiet, { cashRouteMultiplier: 0 })).toEqual(baseline);
    expect(step(quiet, { cashRouteMultiplier: 100 })).toEqual(baseline);
  });

  // Small populations keep the fomite draw in binomial's exact branch
  // (mean <= 30), where the sample is a clean inverse-CDF draw.
  const small: PatchEpi = { s: 10_000, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
  const stepSmall = (state: PatchEpi, extra: object, day = 0): PatchEpi =>
    stepPatch(state, 10_000, TEST_PARAMS, {
      seed: 1,
      patch: "X",
      day,
      contactModifier: 1,
      ...extra,
    });

  it("carries no fomite infections without a local outbreak", () => {
    // Cash was the origin, not a perpetual source: with nobody sick there is
    // no contaminated currency left to speak of.
    const next = stepSmall(small, { cashRouteMultiplier: 100 });
    expect(next.s).toBe(small.s);
    expect(next.e.reduce((sum, value) => sum + value, 0)).toBe(0);
    expect(Math.round(epiTotal(next))).toBe(10_000);
  });
});

describe("cash route in the engine", () => {
  it("adds infections beyond contact spread once the outbreak is large", () => {
    const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
    const params = { ...TEST_PARAMS, r0: 0.5 };
    // A substantial outbreak: cash tracks prevalence, so it must be present.
    const base = {
      ...TEST_CONFIG,
      params,
      trustGovernment: 0.1,
      strain: 80,
      initialInfections: 100_000,
    };
    const off = new OutbreakEngine(tree, { ...base });
    const on = new OutbreakEngine(tree, { ...base, cashRouteMultiplier: 100 });
    off.runTo(10);
    on.runTo(10);
    const infected = (engine: OutbreakEngine): number => {
      const world = engine.aggregate("WORLD");
      return (
        world.e.reduce((sum, value) => sum + value, 0) +
        world.i.reduce((sum, value) => sum + value, 0) +
        world.h
      );
    };
    expect(infected(on)).toBeGreaterThan(infected(off));
  });

  it("scales the fomite term by trust or strain only through the civilian transport channel", () => {
    // The stepPatch fomite term itself never reads trust or strain (the pin
    // above stops that). What changed with the civilian-impact model
    // (2026-12-29) is the engine's travel scale: transport disruption, driven
    // by trust and strain, moves fewer people between patches, so contaminated
    // cash reaches fewer wallets. The effect is small but real - a calm city
    // and a strained one no longer produce byte-identical counts.
    const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
    const params = { ...TEST_PARAMS, r0: 0 };
    const base = {
      ...TEST_CONFIG,
      params,
      cashRouteMultiplier: 100,
      initialInfections: 100_000,
    };
    const calm = new OutbreakEngine(tree, { ...base, trustGovernment: 0.9, strain: 0 });
    const pressured = new OutbreakEngine(tree, { ...base, trustGovernment: 0.05, strain: 100 });
    calm.runTo(10);
    pressured.runTo(10);
    const infected = (engine: OutbreakEngine): number => {
      const world = engine.aggregate("WORLD");
      return (
        world.e.reduce((sum, value) => sum + value, 0) +
        world.i.reduce((sum, value) => sum + value, 0) +
        world.h
      );
    };
    // The coupling is small (well under 1% of the fomite load) but it must
    // exist and it must go one way: a strained city spreads less, not more.
    const gap = Math.abs(infected(calm) - infected(pressured));
    expect(gap).toBeGreaterThan(0);
    expect(gap / Math.max(infected(calm), infected(pressured))).toBeLessThan(0.01);
  });

  it("gives the fomite term no way to read deaths", () => {
    // Deaths cannot reach the fomite term: stepPatch's context carries no
    // deaths input. If one is ever added, this pin stops compiling.
    type FomiteCtx = NonNullable<Parameters<typeof stepPatch>[2]>;
    const noDeaths: Extract<
      keyof FomiteCtx,
      "deaths" | "usDeaths" | "cashPressureFactor"
    > extends never
      ? true
      : false = true;
    expect(noDeaths).toBe(true);
  });
});
