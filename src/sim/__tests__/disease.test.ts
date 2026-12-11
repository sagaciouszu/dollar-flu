import { TEST_PARAMS as P, runDays } from "@/sim/__tests__/helpers";
import { epiTotal, stepPatch } from "@/sim/disease";
import type { PatchEpi } from "@/sim/types";

const seedState: PatchEpi = {
  s: 1_000_000,
  e: [0, 0, 10],
  i: [5, 0, 0],
  h: 0,
  r: 0,
  d: 0,
};

it("conserves mass including deaths", () => {
  let state = seedState;
  for (let day = 0; day < 60; day++) {
    state = stepPatch(state, 1_000_000, P, {
      seed: 1,
      patch: "X",
      day,
      contactModifier: 1,
    });
  }
  expect(Math.round(epiTotal(state))).toBe(1_000_015);
});

it("cannot infect when nobody is infectious", () => {
  const quiet: PatchEpi = { ...seedState, i: [0, 0, 0], e: [5, 0, 0] };
  const next = stepPatch(quiet, 1_000_000, P, {
    seed: 1,
    patch: "X",
    day: 0,
    contactModifier: 1,
  });
  expect(next.s).toBe(quiet.s);
});

it("grows with R0 > 1 and dies out with R0 < 1", () => {
  const grow = runDays(seedState, { ...P, r0: 4.5 }, 90);
  const fizzle = runDays(seedState, { ...P, r0: 0.2 }, 90);
  expect(1_000_000 - grow.s).toBeGreaterThan(1_000);
  expect(1_000_000 - fizzle.s).toBeLessThan(200);
});

it("survives tiny populations without negatives or overshoot", () => {
  const tiny: PatchEpi = {
    s: 99,
    e: [0, 0, 0],
    i: [1, 0, 0],
    h: 0,
    r: 0,
    d: 0,
  };
  let state = tiny;
  for (let day = 0; day < 200; day++) {
    state = stepPatch(state, 100, P, {
      seed: 7,
      patch: "T",
      day,
      contactModifier: 1,
    });
    expect(state.s).toBeGreaterThanOrEqual(0);
    expect(state.h).toBeGreaterThanOrEqual(0);
    expect(epiTotal(state)).toBeLessThanOrEqual(100.000001);
  }
});

it("kills everyone at CFR 1 and nobody at CFR 0", () => {
  const all = runDays(seedState, { ...P, cfr: 1, r0: 50 }, 400);
  const none = runDays(seedState, { ...P, cfr: 0, cfrOverwhelmed: 0, r0: 50 }, 400);
  expect(all.d).toBeGreaterThan(900_000);
  expect(none.d).toBe(0);
});

it("kills more as hospital occupancy ramps past capacity", () => {
  const starved = runDays(seedState, { ...P, capacityPer100k: 1 }, 200);
  const squeezed = runDays(seedState, { ...P, capacityPer100k: 1_000 }, 200);
  const stocked = runDays(seedState, { ...P, capacityPer100k: 100_000 }, 200);
  // Ramp, not a cliff: intermediate capacity lands between the extremes.
  expect(starved.d).toBeGreaterThan(squeezed.d);
  expect(squeezed.d).toBeGreaterThan(stocked.d);
});

it("routes new infections through the exposed stages", () => {
  const seeded: PatchEpi = { s: 1_000_000, e: [0, 0, 0], i: [50, 0, 0], h: 0, r: 0, d: 0 };
  const next = stepPatch(
    seeded,
    1_000_000,
    { ...P, incubationDays: 12 },
    {
      seed: 7,
      patch: "X",
      day: 0,
      contactModifier: 1,
    },
  );
  const exposed = next.e.reduce((sum, stage) => sum + stage, 0);
  expect(next.s).toBeLessThan(seeded.s);
  expect(exposed).toBeGreaterThan(0);
});
