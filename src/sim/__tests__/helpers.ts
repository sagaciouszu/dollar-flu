import { emptyEpi } from "@/sim/aggregate";
import { epiTotal, stepPatch } from "@/sim/disease";
import type { OutbreakEngine } from "@/sim/engine";
import type {
  DiseaseParams,
  EventRecord,
  PatchEpi,
  PatchId,
  RunConfig,
  Snapshot,
} from "@/sim/types";

export { emptyEpi };

export const TEST_PARAMS: DiseaseParams = {
  r0: 4.5,
  incubationDays: 11,
  infectiousDays: 11,
  cfr: 0.3,
  cfrOverwhelmed: 0.55,
  hospFraction: 0.3,
  hospDays: 10,
  capacityPer100k: 250,
};

export const TEST_CONFIG: RunConfig = {
  seed: 42,
  startDate: "2026-12-08",
  params: TEST_PARAMS,
  interventions: [],
  autoResponse: "off",
  initialInfections: 500,
  seedLocation: null,
  responseLagDays: 14,
  panicBehavior: false,
};

export function runDays(
  state: PatchEpi,
  params: DiseaseParams,
  days: number,
  population = 1_000_000,
): PatchEpi {
  let current = state;
  for (let day = 0; day < days; day++) {
    current = stepPatch(current, population, params, {
      seed: 1,
      patch: "X",
      day,
      contactModifier: 1,
    });
  }
  return current;
}

export function totalOfStates(states: ReadonlyMap<PatchId, PatchEpi>): number {
  let total = 0;
  for (const state of states.values()) total += epiTotal(state);
  return total;
}

export function totalOf(snapshot: Snapshot): number {
  return totalOfStates(snapshot.patches);
}

function expectRelative(a: number, b: number): void {
  const tolerance = Math.max(1e-9, 1e-9 * (Math.abs(a) + Math.abs(b)));
  expect(Math.abs(a - b)).toBeLessThanOrEqual(tolerance);
}

export function expectEpiClose(a: PatchEpi, b: PatchEpi): void {
  expectRelative(a.s, b.s);
  a.e.forEach((value, stage) => {
    expectRelative(value, b.e[stage]);
  });
  a.i.forEach((value, stage) => {
    expectRelative(value, b.i[stage]);
  });
  expectRelative(a.h, b.h);
  expectRelative(a.r, b.r);
  expectRelative(a.d, b.d);
}

export function runFingerprint(engine: OutbreakEngine, days: number): string {
  engine.runTo(days);
  const world = engine.snapshot().aggregates.get("WORLD") ?? emptyEpi();
  return [world.s, ...world.e, ...world.i, world.h, world.r, world.d]
    .map((value) => value.toFixed(2))
    .join("|");
}

export function runAndCollect(engine: OutbreakEngine, days: number): EventRecord[] {
  engine.runTo(days);
  return [...engine.events()];
}

export function eventsOnDay(engine: OutbreakEngine, day: number): EventRecord[] {
  return engine.events().filter((event) => event.day === day);
}

export function snapOf(day: number, id: PatchId, infected: number): Snapshot {
  return {
    day,
    patches: new Map([[id, { ...emptyEpi(), s: 1000 - infected, i: [infected, 0, 0] }]]),
    aggregates: new Map(),
  };
}

export function snapWithHospitalized(id: PatchId, hospitalized: number): Snapshot {
  const state = { ...emptyEpi(), h: hospitalized };
  return { day: 0, patches: new Map([[id, state]]), aggregates: new Map([[id, state]]) };
}
