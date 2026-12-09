import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { eventsOnDay, runAndCollect, TEST_CONFIG } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import { DEFAULT_EVENTS, type EventContext, evaluateEvents } from "@/sim/events";
import { buildPatchTree } from "@/sim/tree";
import type { InterventionKind, PatchEpi } from "@/sim/types";

const makeEngine = (overrides: Partial<typeof TEST_CONFIG> = {}) =>
  new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
    ...TEST_CONFIG,
    ...overrides,
  });

it("fires the day-0 beats on day 0", () => {
  const engine = makeEngine();
  expect(eventsOnDay(engine, 0).map((e) => e.id)).toContain("index-cluster");
});

it("never fires an event before its prerequisite", () => {
  const events = runAndCollect(makeEngine(), 200);
  const dayOf = new Map(events.map((e) => [e.id, e.day]));
  for (const def of DEFAULT_EVENTS) {
    for (const required of def.requires ?? []) {
      if (dayOf.has(def.id) && dayOf.has(required)) {
        expect(dayOf.get(def.id)!).toBeGreaterThanOrEqual(dayOf.get(required)!);
      }
    }
  }
});

it("never duplicates an event", () => {
  const ids = runAndCollect(makeEngine(), 200).map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
});

function makeCtx(input: {
  day?: number;
  nycActive?: number;
  usActive?: number;
  usDeaths?: number;
  interventions?: InterventionKind[];
}): EventContext {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const infected = (active: number, deaths = 0): PatchEpi => ({
    ...emptyEpi(),
    i: [active, 0, 0],
    d: deaths,
  });
  return {
    day: input.day ?? 20,
    tree,
    aggregate: (id) =>
      id === "US-NY-NYC"
        ? infected(input.nycActive ?? 0)
        : id === "US"
          ? infected(input.usActive ?? 0, input.usDeaths ?? 0)
          : emptyEpi(),
    capacity: () => 1e9,
    interventions: new Set(input.interventions ?? []),
  };
}

const idsFired = (ctx: EventContext, fired: string[]): string[] =>
  evaluateEvents(DEFAULT_EVENTS, ctx, new Set(fired)).map((event) => event.id);

it("needs a real NYC epidemic before a bank run", () => {
  const fired = ["cash-traceback"];
  expect(idsFired(makeCtx({ day: 10, nycActive: 1_000 }), fired)).not.toContain("bank-run");
  expect(idsFired(makeCtx({ day: 10, nycActive: 30_000 }), fired)).toContain("bank-run");
});

it("reports cash hoarding until deposits are guaranteed", () => {
  const fired = ["us-first-cases"];
  expect(idsFired(makeCtx({ usActive: 200_000 }), fired)).toContain("cash-hoarding");
  expect(
    idsFired(makeCtx({ usActive: 200_000, interventions: ["depositGuarantee"] }), fired),
  ).not.toContain("cash-hoarding");
});

it("escalates a bank run to failure only without a guarantee", () => {
  expect(idsFired(makeCtx({ usDeaths: 6_000 }), ["bank-run"])).toContain("bank-failure");
  expect(
    idsFired(makeCtx({ usDeaths: 6_000, interventions: ["depositGuarantee"] }), ["bank-run"]),
  ).not.toContain("bank-failure");
});

it("fires the guarantee beat when the measure is enacted", () => {
  const ids = idsFired(makeCtx({ interventions: ["depositGuarantee"] }), ["bank-run"]);
  expect(ids).toContain("deposit-guarantee");
});

it("goes quiet instead of breaking under extreme parameters", () => {
  const engine = makeEngine({ params: { ...TEST_CONFIG.params, r0: 0.1 } });
  const events = runAndCollect(engine, 365);
  const escalations = [
    "pandemic-pheic",
    "pandemic-declared",
    "pandemic-global-vaccine",
    "pandemic-1m-deaths",
    "pandemic-10m-deaths",
    "pandemic-burnout",
  ];
  expect(events.filter((event) => escalations.includes(event.id))).toEqual([]);
});
