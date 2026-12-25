import { patchCentroids } from "@/data/geo";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi, TEST_CONFIG, totalOfStates } from "@/sim/__tests__/helpers";
import { OutbreakEngine } from "@/sim/engine";
import {
  applyTravel,
  arrivalQuarantineScale,
  arrivalQuarantineScaleFor,
  buildTravelMatrix,
  cordonTravelScale,
  cordonTravelScaleFor,
  gravityWeight,
  TRAVEL_CALIBRATION,
  TRAVEL_REDUCTION_CAPS,
  travelScaleFor,
  voluntaryTravelScale,
} from "@/sim/travel";
import { buildPatchTree } from "@/sim/tree";

const tree = () => buildPatchTree(POPULATION_ROWS, PATCH_META);

it("builds a symmetric matrix", () => {
  const t = tree();
  const m = buildTravelMatrix(t, 0, patchCentroids(t), {
    totalDailyTravelers: 1_000_000,
  });
  const pair = m.get("US")?.get("GB");
  expect(pair).toBeGreaterThan(0);
  expect(m.get("GB")?.get("US")).toBeCloseTo(pair!, 6);
});

it("caps routes per node", () => {
  const t = tree();
  const m = buildTravelMatrix(t, 0, patchCentroids(t), {
    totalDailyTravelers: 1_000_000,
    maxRoutesPerNode: 2,
  });
  for (const [id, row] of m) {
    expect([...row.values()].filter((flow) => flow > 0).length, id).toBeLessThanOrEqual(2);
  }
});

it("travel conserves every compartment", () => {
  const t = tree();
  const states = new Map(
    t.leaves.map((id) => [
      id,
      {
        ...emptyEpi(),
        s: t.nodes.get(id)!.population,
        i: [0, 0, 0],
        h: 0,
        r: 0,
        d: 0,
      },
    ]),
  );
  const nyc = states.get("US-NY-NYC-MN")!;
  nyc.s -= 10_000;
  nyc.i = [10_000, 0, 0];
  const matrix = buildTravelMatrix(t, 0, patchCentroids(t), {
    totalDailyTravelers: 5_000_000,
  });
  const before = totalOfStates(states);
  for (let day = 0; day < 10; day++) applyTravel(states, matrix, t);
  expect(Math.abs(totalOfStates(states) - before)).toBeLessThan(1);
  expect(states.get("US-NY-NYC-MN")!.i.reduce((a, b) => a + b, 0)).toBeLessThan(10_000);
});

it("moves infections between leaf sets under the travelling nodes", () => {
  const t = tree();
  const states = new Map(
    t.leaves.map((id) => [id, { ...emptyEpi(), s: t.nodes.get(id)!.population }]),
  );
  const mn = states.get("US-NY-NYC-MN")!;
  mn.s -= 1000;
  mn.i = [1000, 0, 0];
  const matrix = buildTravelMatrix(t, 0, patchCentroids(t), {
    totalDailyTravelers: 5_000_000,
  });
  applyTravel(states, matrix, t);
  const outside = t.leaves
    .filter((id) => !id.startsWith("US"))
    .reduce((acc, id) => acc + states.get(id)!.i.reduce((a, b) => a + b, 0), 0);
  expect(outside).toBeGreaterThan(0);
});

it("uses a gentler distance decay for air than for commuting", () => {
  const t = tree();
  const centroids = patchCentroids(t);
  const air = buildTravelMatrix(t, 0, centroids, {
    totalDailyTravelers: 1_000_000,
    distanceExponent: TRAVEL_CALIBRATION[0].distanceExponent,
  });
  const ground = buildTravelMatrix(t, 0, centroids, {
    totalDailyTravelers: 1_000_000,
    distanceExponent: TRAVEL_CALIBRATION[2].distanceExponent,
  });
  const ratio = (m: typeof air) => m.get("US")!.get("CA")! / m.get("US")!.get("GB")!;
  // Nearby Canada gains relative to distant Britain as the exponent rises.
  expect(ratio(ground)).toBeGreaterThan(ratio(air));
});

it("does not clamp a nearby pair at the 25 km floor when a smaller floor is set", () => {
  expect(
    gravityWeight(1, 1, 11, {
      minDistanceKm: TRAVEL_CALIBRATION[2].minDistanceKm,
      distanceExponent: TRAVEL_CALIBRATION[2].distanceExponent,
    }),
  ).toBeCloseTo(1 / 121, 12);
  expect(
    gravityWeight(1, 1, 11, {
      minDistanceKm: TRAVEL_CALIBRATION[0].minDistanceKm,
      distanceExponent: TRAVEL_CALIBRATION[2].distanceExponent,
    }),
  ).toBeCloseTo(1 / 625, 12);
});

it("boosts a hub node's share of travel", () => {
  const t = tree();
  const centroids = patchCentroids(t);
  const plain = buildTravelMatrix(t, 0, centroids, { totalDailyTravelers: 1_000_000 });
  const boosted = buildTravelMatrix(t, 0, centroids, {
    totalDailyTravelers: 1_000_000,
    hubBoost: new Map([["GB", 2]]),
  });
  expect(boosted.get("US")!.get("GB")!).toBeGreaterThan(plain.get("US")!.get("GB")!);
});

it("keeps border closure near 80% but lets a lockdown reach 95%", () => {
  expect(travelScaleFor(0, 1)).toBeCloseTo(0.2, 12);
  expect(travelScaleFor(1, 1)).toBeCloseTo(0.05, 12);
  expect(travelScaleFor(0, 0.5)).toBeCloseTo(0.6, 12);
  expect(travelScaleFor(2, 1)).toBe(1);
});

it("never grows a dying patch through travel", () => {
  const t = tree();
  const states = new Map(
    t.leaves.map((id) => [id, { ...emptyEpi(), s: t.nodes.get(id)!.population }]),
  );
  const mn = states.get("US-NY-NYC-MN")!;
  const living = 1;
  mn.d = mn.s - living;
  mn.s = living;
  const matrix = buildTravelMatrix(t, 0, patchCentroids(t), { totalDailyTravelers: 5_000_000 });
  const livingSum = (x: typeof mn) =>
    x.s + x.e.reduce((a, b) => a + b, 0) + x.i.reduce((a, b) => a + b, 0) + x.h + x.r;
  for (let day = 0; day < 30; day++) applyTravel(states, matrix, t);
  expect(livingSum(states.get("US-NY-NYC-MN")!)).toBeCloseTo(living, 6);
});

describe("travel split", () => {
  it("drops voluntary travel as hospital load rises", () => {
    expect(voluntaryTravelScale(0)).toBe(1);
    expect(voluntaryTravelScale(1)).toBeLessThan(1);
    expect(voluntaryTravelScale(2)).toBeLessThanOrEqual(voluntaryTravelScale(1));
    expect(voluntaryTravelScale(0.5)).toBeCloseTo(0.75, 12);
    expect(voluntaryTravelScale(1)).toBeCloseTo(0.5, 12);
    expect(voluntaryTravelScale(-1)).toBe(1);
    expect(voluntaryTravelScale(2)).toBeCloseTo(0.5, 12);
  });

  it("scales arrivals down under arrival quarantine", () => {
    expect(arrivalQuarantineScale(0)).toBe(1);
    expect(arrivalQuarantineScale(0.5)).toBeCloseTo(0.6, 12);
    expect(arrivalQuarantineScale(1)).toBeCloseTo(0.2, 12);
    expect(arrivalQuarantineScale(-1)).toBe(1);
    expect(arrivalQuarantineScale(2)).toBeCloseTo(0.2, 12);
  });

  it("applies arrival quarantine at levels 0 and 1 only, never to local level-2 commuting", () => {
    expect(arrivalQuarantineScaleFor(0, 1)).toBeCloseTo(0.2, 12);
    expect(arrivalQuarantineScaleFor(1, 1)).toBeCloseTo(0.2, 12);
    expect(arrivalQuarantineScaleFor(2, 1)).toBe(1);
    expect(arrivalQuarantineScaleFor(0, 0.5)).toBeCloseTo(0.6, 12);
    expect(arrivalQuarantineScaleFor(1, 0.5)).toBeCloseTo(0.6, 12);
    expect(arrivalQuarantineScaleFor(2, 0.5)).toBe(1);
    expect(arrivalQuarantineScaleFor(2, 0)).toBe(1);
  });

  it("seals travel under the Dark Zone cordon at levels 0 and 1", () => {
    expect(cordonTravelScale(0)).toBe(1);
    expect(cordonTravelScale(1)).toBeCloseTo(0.1, 12);
    expect(cordonTravelScaleFor(0, 1)).toBeCloseTo(0.1, 12);
    expect(cordonTravelScaleFor(1, 1)).toBeCloseTo(0.1, 12);
    expect(cordonTravelScaleFor(2, 1)).toBe(1);
  });

  it("lets the gate's leak back into the seal without undoing it", () => {
    // A quarter of what the seal stopped runs again when the gate is open.
    expect(cordonTravelScaleFor(0, 1, 0.25)).toBeCloseTo(0.325, 12);
    expect(cordonTravelScaleFor(1, 1, 0.05)).toBeCloseTo(0.145, 12);
    // Local commuting is never cut by the cordon, so it has nothing to leak.
    expect(cordonTravelScaleFor(2, 1, 0.25)).toBe(1);
    // The leak is clamped: no order can make the cordon help travel.
    expect(cordonTravelScaleFor(0, 1, 2)).toBeCloseTo(1, 12);
  });
});

it("pins the per-level distance calibration", () => {
  expect(TRAVEL_CALIBRATION[0].distanceExponent).toBe(1.0);
  expect(TRAVEL_CALIBRATION[0].minDistanceKm).toBe(25);
  expect(TRAVEL_CALIBRATION[1].distanceExponent).toBe(1.5);
  expect(TRAVEL_CALIBRATION[1].minDistanceKm).toBe(25);
  expect(TRAVEL_CALIBRATION[2].distanceExponent).toBe(2.0);
  expect(TRAVEL_CALIBRATION[2].minDistanceKm).toBe(2);
});

it("stacks voluntary and quarantine factors on the mandated caps", () => {
  expect(TRAVEL_REDUCTION_CAPS.border).toBe(0.8);
  expect(TRAVEL_REDUCTION_CAPS.lockdown).toBe(0.95);
  // Mandated-only scales stay pinned by the cap test above; on top of them a
  // full voluntary drop (load >= 1) halves travel, and full arrival
  // quarantine holds it to a further fifth.
  expect(travelScaleFor(0, 1) * voluntaryTravelScale(1)).toBeCloseTo(0.1, 12);
  expect(travelScaleFor(1, 1) * voluntaryTravelScale(1)).toBeCloseTo(0.025, 12);
  expect(travelScaleFor(0, 1) * voluntaryTravelScale(1) * arrivalQuarantineScale(1)).toBeCloseTo(
    0.02,
    12,
  );
  expect(travelScaleFor(1, 1) * voluntaryTravelScale(1) * arrivalQuarantineScale(1)).toBeCloseTo(
    0.005,
    12,
  );
});

// Engine-level wiring, isolated from local transmission: r0 = 0 and no
// deaths, so the only difference between runs is the travel flow scale
// (voluntary drop gated on panicBehavior, or arrival quarantine).
const TRAVEL_ONLY_PARAMS = {
  ...TEST_CONFIG.params,
  r0: 0,
  cfr: 0,
  cfrOverwhelmed: 0,
  hospFraction: 1,
  hospDays: 10_000,
  capacityPer100k: 0.001,
};
const gbInfected = (engine: OutbreakEngine) => {
  const gb = engine.patchState("GB");
  return gb.e.reduce((a, b) => a + b, 0) + gb.i.reduce((a, b) => a + b, 0);
};

it("cuts imported infections under arrival quarantine in the engine", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const base = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params: TRAVEL_ONLY_PARAMS,
    initialInfections: 100_000,
  });
  const quarantined = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params: TRAVEL_ONLY_PARAMS,
    initialInfections: 100_000,
    interventions: [{ kind: "travelQuarantine", startDay: 0, strength: 1 }],
  });
  base.runTo(5);
  quarantined.runTo(5);
  expect(gbInfected(base)).toBeGreaterThan(0);
  expect(gbInfected(quarantined)).toBeLessThan(gbInfected(base));
});

it("drops voluntary travel in the engine only when panic behavior is on", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const calm = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params: TRAVEL_ONLY_PARAMS,
    initialInfections: 100_000,
    panicBehavior: false,
  });
  const panicked = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params: TRAVEL_ONLY_PARAMS,
    initialInfections: 100_000,
    panicBehavior: true,
  });
  calm.runTo(5);
  panicked.runTo(5);
  expect(gbInfected(calm)).toBeGreaterThan(0);
  expect(gbInfected(panicked)).toBeLessThan(gbInfected(calm));
});

const infectedIn = (engine: OutbreakEngine, id: string) => {
  const state = engine.patchState(id as never);
  return state.e.reduce((a, b) => a + b, 0) + state.i.reduce((a, b) => a + b, 0);
};

// Regression: arrival quarantine must not cut level-2 (NYC borough)
// commuting. Seeded only in Manhattan with no local transmission, the
// infection reaching Brooklyn on day 1 arrives via the level-2 matrix;
// level 0/1 legs only swap a small fraction onward afterwards, so the
// quarantined run must match the base run closely (before the fix it
// carried roughly a fifth of the base flow).
it("leaves level-2 internal borough flow unchanged under arrival quarantine", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const mk = (interventions: typeof TEST_CONFIG.interventions) =>
    new OutbreakEngine(tree, {
      ...TEST_CONFIG,
      params: TRAVEL_ONLY_PARAMS,
      initialInfections: 100_000,
      seedLocation: "US-NY-NYC-MN",
      interventions,
    });
  const base = mk([]);
  const quarantined = mk([{ kind: "travelQuarantine", startDay: 0, strength: 1 }]);
  base.runTo(1);
  quarantined.runTo(1);
  const baseBk = infectedIn(base, "US-NY-NYC-BK");
  const quarantinedBk = infectedIn(quarantined, "US-NY-NYC-BK");
  expect(baseBk).toBeGreaterThan(0);
  expect(Math.abs(quarantinedBk - baseBk) / baseBk).toBeLessThan(0.05);
});

it("reduces levels 0 and 1 imports under arrival quarantine in the engine", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const mk = (interventions: typeof TEST_CONFIG.interventions) =>
    new OutbreakEngine(tree, {
      ...TEST_CONFIG,
      params: TRAVEL_ONLY_PARAMS,
      initialInfections: 100_000,
      interventions,
    });
  const base = mk([]);
  const quarantined = mk([{ kind: "travelQuarantine", startDay: 0, strength: 1 }]);
  base.runTo(5);
  quarantined.runTo(5);
  // Level 0: US -> GB (world/air matrix).
  expect(infectedIn(base, "GB")).toBeGreaterThan(0);
  expect(infectedIn(quarantined, "GB")).toBeLessThan(infectedIn(base, "GB"));
  // Level 1: US-NY -> US-CA (interstate matrix).
  expect(infectedIn(base, "US-CA")).toBeGreaterThan(0);
  expect(infectedIn(quarantined, "US-CA")).toBeLessThan(infectedIn(base, "US-CA"));
});
