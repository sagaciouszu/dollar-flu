import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode } from "@/lib/scenario";
import { TEST_CONFIG, TEST_PARAMS } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { epiTotal, stepPatch } from "@/sim/disease";
import { OutbreakEngine } from "@/sim/engine";
import { DEFAULT_EVENTS, type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { CASH_FOMITE_K, cashPressure, cashPressureFactor, cashRelieved } from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { InterventionKind, PatchEpi } from "@/sim/types";

describe("money pressure", () => {
  it("moves from normal to hoarding to run", () => {
    expect(cashPressure({ usDeaths: 10, trust: 0.6, strain: 0 })).toBe("normal");
    expect(cashPressure({ usDeaths: 20_000, trust: 0.4, strain: 20 })).toBe("hoarding");
    expect(cashPressure({ usDeaths: 200_000, trust: 0.1, strain: 80 })).toBe("run");
  });

  it("clamps out-of-range inputs instead of misclassifying", () => {
    expect(cashPressure({ usDeaths: -5, trust: 2, strain: -10 })).toBe("normal");
    expect(cashPressure({ usDeaths: 1e9, trust: 0, strain: 1000 })).toBe("run");
    const factor = cashPressureFactor({ usDeaths: 1e9, trust: 0, strain: 1000 });
    expect(factor).toBeGreaterThanOrEqual(0);
    expect(factor).toBeLessThanOrEqual(1);
  });

  it("eases when deposits are guaranteed or banks are closed", () => {
    const runInput = { usDeaths: 200_000, trust: 0.1, strain: 80 };
    const hoardingInput = { usDeaths: 20_000, trust: 0.4, strain: 20 };
    expect(cashPressure({ ...runInput, relieved: true })).toBe("hoarding");
    expect(cashPressure({ ...hoardingInput, relieved: true })).toBe("normal");
    expect(cashRelieved(new Set(["depositGuarantee"]))).toBe(true);
    expect(cashRelieved(new Set(["bankHoliday"]))).toBe(true);
    expect(cashRelieved(new Set(["lockdown"]))).toBe(false);
  });

  it("infects through cash only where the outbreak already is", () => {
    const state = { s: 1_000_000, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
    const ctx = {
      seed: 1,
      patch: "X",
      day: 0,
      contactModifier: 1,
      cashRouteMultiplier: 100,
      cashPressureFactor: 1,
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

  it("scales the fomite factor with pressure", () => {
    const calm = cashPressureFactor({ usDeaths: 10, trust: 0.6, strain: 0 });
    const hoarding = cashPressureFactor({ usDeaths: 20_000, trust: 0.4, strain: 20 });
    const run = cashPressureFactor({ usDeaths: 200_000, trust: 0.1, strain: 80 });
    expect(calm).toBeLessThan(hoarding);
    expect(hoarding).toBeLessThan(run);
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
    expect(step(quiet, { cashRouteMultiplier: 0, cashPressureFactor: 1 })).toEqual(baseline);
    expect(step(quiet, { cashRouteMultiplier: 100, cashPressureFactor: 0 })).toEqual(baseline);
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
    const next = stepSmall(small, { cashRouteMultiplier: 100, cashPressureFactor: 1 });
    expect(next.s).toBe(small.s);
    expect(next.e.reduce((sum, value) => sum + value, 0)).toBe(0);
    expect(Math.round(epiTotal(next))).toBe(10_000);
  });

  it("infects more as cash pressure rises", () => {
    const runFor = (factor: number): PatchEpi => {
      let state: PatchEpi = { ...small, i: [500, 0, 0] };
      for (let day = 0; day < 20; day++) {
        state = stepSmall(state, { cashRouteMultiplier: 100, cashPressureFactor: factor }, day);
      }
      return state;
    };
    expect(runFor(1).s).toBeLessThan(runFor(0.2).s);
  });
});

describe("cash pressure events", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const ctxFor = (input: {
    day: number;
    usDeaths: number;
    trust: number;
    strain: number;
    interventions?: InterventionKind[];
  }): EventContext => ({
    day: input.day,
    tree,
    aggregate: (id) => (id === "US" ? { ...emptyEpi(), d: input.usDeaths } : emptyEpi()),
    capacity: () => 1e9,
    interventions: new Set(input.interventions ?? []),
    strain: input.strain,
    trustGovernment: input.trust,
  });
  const pressureIds = (ctx: EventContext, memory: EventMemory): string[] =>
    evaluateEvents(DEFAULT_EVENTS, ctx, memory)
      .map((event) => event.id)
      .filter((id) => id.startsWith("cash-pressure"));

  it("fires on transitions only, and again after relief and re-entry", () => {
    const memory: EventMemory = { fired: new Set(), lastDay: new Map(), counts: new Map() };
    const calm = { usDeaths: 10, trust: 0.6, strain: 0 };
    const hoarding = { usDeaths: 20_000, trust: 0.4, strain: 20 };
    const run = { usDeaths: 200_000, trust: 0.1, strain: 80 };

    expect(pressureIds(ctxFor({ day: 1, ...calm }), memory)).toEqual([]);
    expect(pressureIds(ctxFor({ day: 2, ...hoarding }), memory)).toEqual([
      "cash-pressure-hoarding",
    ]);
    // Unchanged regime: no repeats while hoarding persists.
    expect(
      pressureIds(ctxFor({ day: 3, usDeaths: 30_000, trust: 0.4, strain: 20 }), memory),
    ).toEqual([]);
    expect(pressureIds(ctxFor({ day: 4, ...run }), memory)).toEqual(["cash-pressure-run"]);
    expect(pressureIds(ctxFor({ day: 5, ...run }), memory)).toEqual([]);
    // A deposit guarantee lands: run eases back to hoarding.
    expect(
      pressureIds(ctxFor({ day: 6, ...run, interventions: ["depositGuarantee"] }), memory),
    ).toEqual(["cash-pressure-hoarding"]);
    // Guarantee lifted: the run is a fresh transition and fires again.
    expect(pressureIds(ctxFor({ day: 7, ...run }), memory)).toEqual(["cash-pressure-run"]);
    // A bank holiday while hoarding eases pressure all the way to normal.
    expect(
      pressureIds(ctxFor({ day: 8, ...hoarding, interventions: ["bankHoliday"] }), memory),
    ).toEqual(["cash-pressure-eased"]);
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
});
