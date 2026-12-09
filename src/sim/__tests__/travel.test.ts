import { patchCentroids } from "@/data/geo";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi, totalOfStates } from "@/sim/__tests__/helpers";
import { applyTravel, buildTravelMatrix, gravityWeight, travelScaleFor } from "@/sim/travel";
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
    distanceExponent: 1,
  });
  const ground = buildTravelMatrix(t, 0, centroids, {
    totalDailyTravelers: 1_000_000,
    distanceExponent: 2,
  });
  const ratio = (m: typeof air) => m.get("US")!.get("CA")! / m.get("US")!.get("GB")!;
  // Nearby Canada gains relative to distant Britain as the exponent rises.
  expect(ratio(ground)).toBeGreaterThan(ratio(air));
});

it("does not clamp a nearby pair at the 25 km floor when a smaller floor is set", () => {
  expect(gravityWeight(1, 1, 11, { minDistanceKm: 2, distanceExponent: 2 })).toBeCloseTo(
    1 / 121,
    12,
  );
  expect(gravityWeight(1, 1, 11, { minDistanceKm: 25, distanceExponent: 2 })).toBeCloseTo(
    1 / 625,
    12,
  );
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
