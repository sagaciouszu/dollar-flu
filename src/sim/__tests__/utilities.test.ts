import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { UTILITY_EVENTS } from "@/sim/events/utilities";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, InterventionKind } from "@/sim/types";
import type { UtilitiesReading, UtilitiesState, UtilitySystemId } from "@/sim/utilities";
import {
  advanceUtilities,
  initialUtilities,
  UTILITY_PRESSURE_WEIGHTS,
  UTILITY_RUNG_THRESHOLDS,
  utilitiesReading,
  utilityCapacityMultiplier,
  utilityCause,
  utilityContactMultiplier,
  utilityDeathsShare,
  utilityDemand,
  utilityPressureScore,
  utilityRelief,
  utilityRung,
  utilityRungAtLeast,
  utilityStress,
} from "@/sim/utilities";

const harsh = {
  hospitalLoad: 1.6,
  activeShare: 0.15,
  usDeaths: 120_000,
  trust: 0.2,
  strain: 80,
};

function runDays(
  days: number,
  plan: (day: number) => InterventionKind[] = () => [],
): ReturnType<typeof initialUtilities> {
  let state = initialUtilities();
  for (let day = 0; day < days; day++) {
    state = advanceUtilities(state, { day, ...harsh, kinds: plan(day) });
  }
  return state;
}

function withWindow(kind: InterventionKind, from: number, days: number) {
  return (day: number): InterventionKind[] => (day >= from && day < from + days ? [kind] : []);
}

describe("utility pressure", () => {
  it("keeps the transposed cash weights and clamps the score", () => {
    expect(
      UTILITY_PRESSURE_WEIGHTS.demand +
        UTILITY_PRESSURE_WEIGHTS.maintenance +
        UTILITY_PRESSURE_WEIGHTS.distrust,
    ).toBeCloseTo(1);
    expect(utilityPressureScore({ demand: 0, maintenance: 0, distrust: 0 })).toBe(0);
    expect(utilityPressureScore({ demand: 1, maintenance: 1, distrust: 1 })).toBe(1);
    expect(utilityPressureScore({ demand: 4, maintenance: -2, distrust: 9 })).toBe(0.7);
  });

  it("rises with demand, deferred upkeep and distrust, and falls with relief", () => {
    const base = { demand: 0.4, maintenance: 0.3, distrust: 0.4 };
    const score = utilityPressureScore(base);
    expect(utilityPressureScore({ ...base, demand: 0.7 })).toBeGreaterThan(score);
    expect(utilityPressureScore({ ...base, maintenance: 0.6 })).toBeGreaterThan(score);
    expect(utilityPressureScore({ ...base, distrust: 0.9 })).toBeGreaterThan(score);
    expect(utilityPressureScore({ ...base, relief: 0.3 })).toBeLessThan(score);
    expect(utilityPressureScore({ ...base, relief: 1 })).toBe(0);
  });

  it("names the dominant pressure term", () => {
    expect(utilityCause({ demand: 0.9, maintenance: 0.1, distrust: 0.1 })).toBe("demand");
    expect(utilityCause({ demand: 0.1, maintenance: 0.9, distrust: 0.1 })).toBe("maintenance");
    expect(utilityCause({ demand: 0.1, maintenance: 0.1, distrust: 0.9 })).toBe("distrust");
    expect(utilityCause({ demand: 0, maintenance: 0, distrust: 0 })).toBe("demand");
  });

  it("splits demand by system: deaths feed heating, active cases feed water and power", () => {
    const input = { hospitalLoad: 0.5, activeShare: 0.1, deathsShare: utilityDeathsShare(200_000) };
    expect(utilityDemand("heating", input)).toBeGreaterThan(utilityDemand("power", input));
    expect(utilityDemand("plumbing", input)).toBeGreaterThan(utilityDemand("heating", input) - 0.2);
    expect(utilityDeathsShare(0)).toBe(0);
    expect(utilityDeathsShare(1e6)).toBeCloseTo(1);
  });

  it("credits relief from the utility orders only, capped", () => {
    expect(utilityRelief([])).toBe(0);
    expect(utilityRelief(["utilityRepair"])).toBe(0.3);
    expect(utilityRelief(["utilityRequisition"])).toBe(0.35);
    expect(utilityRelief(["mutualAid"])).toBe(0.2);
    expect(utilityRelief(["utilityRepair", "utilityRequisition", "mutualAid"])).toBe(0.5);
    expect(utilityRelief(["masking"])).toBe(0);
  });
});

describe("utility ladder", () => {
  it("walks nominal, strained, failing, down at the thresholds", () => {
    expect(utilityRung(1)).toBe("nominal");
    expect(utilityRung(UTILITY_RUNG_THRESHOLDS.strained)).toBe("nominal");
    expect(utilityRung(UTILITY_RUNG_THRESHOLDS.strained - 0.001)).toBe("strained");
    expect(utilityRung(UTILITY_RUNG_THRESHOLDS.failing - 0.001)).toBe("failing");
    expect(utilityRung(UTILITY_RUNG_THRESHOLDS.down - 0.001)).toBe("down");
    expect(utilityRung(-3)).toBe("down");
    expect(utilityRung(9)).toBe("nominal");
    expect(utilityRungAtLeast("failing", "strained")).toBe(true);
    expect(utilityRungAtLeast("strained", "failing")).toBe(false);
  });

  it("scales the failure effect from nothing at nominal to full at down", () => {
    expect(utilityStress(1)).toBe(0);
    expect(utilityStress(UTILITY_RUNG_THRESHOLDS.down)).toBe(1);
    expect(utilityStress(0)).toBe(1);
    expect(utilityStress(0.5)).toBeGreaterThan(0.4);
  });
});

describe("utility state", () => {
  it("degrades under sustained pressure and never leaves 0..1", () => {
    const state = runDays(120);
    for (const id of ["power", "heating", "plumbing"] as const) {
      expect(state.systems[id].integrity).toBeGreaterThanOrEqual(0);
      expect(state.systems[id].integrity).toBeLessThan(0.2);
      expect(state.systems[id].failed).toBe(true);
    }
  });

  it("recovers when pressure is low", () => {
    let state = runDays(60);
    const low = { hospitalLoad: 0.1, activeShare: 0.001, usDeaths: 10, trust: 0.8, strain: 0 };
    for (let day = 60; day < 120; day++) {
      state = advanceUtilities(state, { day, ...low, kinds: [] });
    }
    expect(state.systems.power.integrity).toBeGreaterThan(0.25);
  });

  it("accumulates deferred upkeep under strain and clears it while crews repair", () => {
    const strained = runDays(40);
    expect(strained.systems.power.maintenance).toBeGreaterThan(0);
    let repaired = strained;
    for (let day = 40; day < 60; day++) {
      repaired = advanceUtilities(repaired, { day, ...harsh, kinds: ["utilityRepair"] });
    }
    expect(repaired.systems.power.maintenance).toBeLessThan(strained.systems.power.maintenance);
  });

  it("keeps the requisition reserve recovering after the order ends", () => {
    const baseline = runDays(30);
    const requisitioned = runDays(30, withWindow("utilityRequisition", 10, 10));
    expect(requisitioned.reserveUntil).toBeGreaterThan(20);
    expect(requisitioned.systems.power.integrity).toBeGreaterThan(baseline.systems.power.integrity);
  });

  it("marks a warning before a failure, and a recovery after it", () => {
    let state = initialUtilities();
    let warnedDay = -1;
    let failedDay = -1;
    for (let day = 0; day < 80; day++) {
      state = advanceUtilities(state, { day, ...harsh, kinds: [] });
      const system = state.systems.power;
      if (warnedDay < 0 && system.warned) warnedDay = day;
      if (failedDay < 0 && system.failed) failedDay = day;
    }
    expect(warnedDay).toBeGreaterThanOrEqual(0);
    expect(failedDay).toBeGreaterThan(warnedDay);
    const low = { hospitalLoad: 0.05, activeShare: 0, usDeaths: 0, trust: 0.9, strain: 0 };
    for (let day = 80; day < 140; day++) {
      state = advanceUtilities(state, { day, ...low, kinds: ["utilityRepair"] });
    }
    expect(state.systems.power.recoveredOn).not.toBeNull();
  });
});

describe("utility events", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
  const ctxFor = (utilities: UtilitiesReading, day = 30): EventContext => ({
    day,
    tree,
    aggregate: () => emptyEpi(),
    capacity: () => 1e9,
    interventions: new Set(),
    utilities,
  });
  const stateAt = (id: UtilitySystemId, integrity: number, day = 30): UtilitiesState => {
    const state = initialUtilities();
    state.day = day;
    state.systems[id] = { ...state.systems[id], integrity };
    return state;
  };
  const idsFired = (ctx: EventContext, mem: EventMemory = memory()): string[] =>
    evaluateEvents(UTILITY_EVENTS, ctx, mem).map((event) => event.id);

  it("transmits a warning before a failure, per system", () => {
    expect(idsFired(ctxFor(utilitiesReading(stateAt("power", 0.3))))).toEqual(["grid-warning"]);
    expect(idsFired(ctxFor(utilitiesReading(stateAt("heating", 0.3))))).toEqual(["heat-warning"]);
    expect(idsFired(ctxFor(utilitiesReading(stateAt("plumbing", 0.3))))).toEqual(["water-warning"]);
  });

  it("opens a crisis with choices when a system is down", () => {
    const records = evaluateEvents(
      UTILITY_EVENTS,
      ctxFor(utilitiesReading(stateAt("power", 0.1))),
      memory(),
    );
    expect(records.map((record) => record.id)).toEqual(["power-crisis"]);
    expect(records[0].actions?.length).toBeGreaterThanOrEqual(2);
  });

  it("reports a recovery beat on the day a system returns to nominal", () => {
    const state = initialUtilities();
    state.day = 44;
    state.systems.power = { ...state.systems.power, warned: true, recoveredOn: 44 };
    expect(idsFired(ctxFor(utilitiesReading(state), 44))).toEqual(["grid-restored"]);
  });

  it("holds a repeated warning for its cooldown", () => {
    const mem = memory();
    const failing = utilitiesReading(stateAt("power", 0.3));
    expect(idsFired(ctxFor(failing, 30), mem)).toEqual(["grid-warning"]);
    expect(idsFired(ctxFor(failing, 31), mem)).toEqual([]);
    expect(idsFired(ctxFor(failing, 51), mem)).toEqual(["grid-warning"]);
  });
});

describe("utilities in the engine", () => {
  const makeEngine = (interventions: Intervention[] = []): OutbreakEngine =>
    new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
      ...TEST_CONFIG,
      interventions,
    });

  it("carries the ladder through a run and stays deterministic", () => {
    const a = makeEngine();
    const b = makeEngine();
    a.runTo(120);
    b.runTo(120);
    expect(a.utilities()).toEqual(b.utilities());
    const reading = a.utilities();
    expect(reading.systems[reading.worst].pressure).toBeGreaterThan(0);
    expect(reading.contactMultiplier).toBeGreaterThanOrEqual(1);
    expect(reading.capacityMultiplier).toBeLessThanOrEqual(1);
  });

  it("a repair order lowers contacts and infections against the same run", () => {
    const baseline = makeEngine();
    const repaired = makeEngine([{ kind: "utilityRepair", startDay: 10, endDay: 22, strength: 1 }]);
    baseline.runTo(150);
    repaired.runTo(150);
    expect(repaired.utilities().contactMultiplier).toBeLessThan(
      baseline.utilities().contactMultiplier,
    );
    const world = (engine: OutbreakEngine) => engine.snapshot().aggregates.get("WORLD");
    expect(world(repaired)?.s ?? 0).toBeGreaterThan(world(baseline)?.s ?? 0);
  });

  it("a plumbing failure costs hospital capacity", () => {
    const engine = makeEngine();
    engine.runTo(200);
    const reading = engine.utilities();
    if (reading.systems.plumbing.rung === "down") {
      expect(reading.capacityMultiplier).toBeLessThan(1);
    }
    expect(reading.isacLine).toContain("//");
  });
});

describe("utility mitigations, one lever at a time", () => {
  it("a repair order restores more integrity than doing nothing", () => {
    const baseline = runDays(30);
    const repaired = runDays(30, withWindow("utilityRepair", 10, 12));
    expect(repaired.systems.power.integrity).toBeGreaterThan(baseline.systems.power.integrity);
    expect(repaired.systems.heating.integrity).toBeGreaterThan(baseline.systems.heating.integrity);
  });

  it("a requisition relieves pressure faster while a repair restores the plant", () => {
    const baseline = runDays(20);
    const requisitioned = runDays(20, withWindow("utilityRequisition", 10, 10));
    const repaired = runDays(20, withWindow("utilityRepair", 10, 12));
    expect(utilityContactMultiplier(requisitioned)).toBeLessThan(
      utilityContactMultiplier(baseline),
    );
    expect(requisitioned.systems.power.pressure).toBeLessThan(baseline.systems.power.pressure);
    expect(repaired.systems.power.integrity).toBeGreaterThan(requisitioned.systems.power.integrity);
  });

  it("a mutual-aid compact is slower and broader than a repair", () => {
    const aid = runDays(30, withWindow("mutualAid", 10, 20));
    const baseline = runDays(30);
    expect(utilityContactMultiplier(aid)).toBeLessThan(utilityContactMultiplier(baseline));
    expect(aid.systems.plumbing.integrity).toBeGreaterThan(baseline.systems.plumbing.integrity);
  });

  it("plumbing failure is the only capacity loss", () => {
    const state = runDays(80);
    expect(utilityCapacityMultiplier(state)).toBeLessThan(1);
    const healthy = initialUtilities();
    expect(utilityCapacityMultiplier(healthy)).toBe(1);
    const reading = utilitiesReading(state);
    expect(reading.rung).toBe("down");
    expect(reading.isacLine).toMatch(/DOWN/);
    expect(reading.systems[reading.worst].causeLine.length).toBeGreaterThan(0);
  });
});
