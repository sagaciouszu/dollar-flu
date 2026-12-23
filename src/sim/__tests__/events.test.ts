import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { eventsOnDay, runAndCollect, TEST_CONFIG } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import {
  DEFAULT_EVENTS,
  type EventContext,
  type EventDef,
  type EventMemory,
  evaluateEvents,
} from "@/sim/events";
import { buildPatchTree } from "@/sim/tree";
import type { InterventionKind, PatchEpi } from "@/sim/types";

const makeEngine = (overrides: Partial<typeof TEST_CONFIG> = {}) =>
  new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
    ...TEST_CONFIG,
    ...overrides,
  });

it("opens with the briefing on day 0", () => {
  const engine = makeEngine();
  const day0 = eventsOnDay(engine, 0).map((e) => e.id);
  expect(day0).toContain("intro-briefing");
  // Patient zero arrives in the opening week, not on day zero.
  expect(day0).not.toContain("index-cluster");
  engine.runTo(3);
  const cluster = engine.events().find((event) => event.id === "index-cluster");
  expect(cluster?.day).toBe(2);
});

it("offers the Dark Zone declaration once the cordon water point has broken", () => {
  const event = DEFAULT_EVENTS.find((def) => def.actions?.includes("declare-dark-zone"));
  expect(event).toBeDefined();
  expect(event?.requires).toContain("cordon-water");
  expect(event?.archiveId).toBe("DRK-ANL-010");
});

it("offers the inoculation mandate once mass vaccination is under way", () => {
  const engine = makeEngine({
    interventions: [{ kind: "massVax", startDay: 0, strength: 1 }],
  });
  engine.runTo(120);
  const mandate = engine.events().find((event) => event.id === "inoculation-mandate");
  expect(mandate).toBeDefined();
  expect(mandate?.actions).toContain("order-mandatory-vax");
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

it("never repeats an event that does not declare a repeat", () => {
  const events = runAndCollect(makeEngine(), 200);
  const repeatable = new Set(DEFAULT_EVENTS.filter((def) => def.repeat).map((def) => def.id));
  const ids = events.map((event) => event.id).filter((id) => !repeatable.has(id));
  expect(new Set(ids).size).toBe(ids.length);
});
it("keeps repeat events within their cap", () => {
  const events = runAndCollect(makeEngine(), 200);
  const counts = new Map<string, number>();
  for (const event of events) counts.set(event.id, (counts.get(event.id) ?? 0) + 1);
  for (const def of DEFAULT_EVENTS) {
    if (def.repeat?.max === undefined) continue;
    expect(counts.get(def.id) ?? 0, def.id).toBeLessThanOrEqual(def.repeat.max);
  }
});

function makeCtx(input: {
  day?: number;
  nycActive?: number;
  usActive?: number;
  usDeaths?: number;
  trust?: number;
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
    trustGovernment: input.trust,
    interventions: new Set(input.interventions ?? []),
  };
}

const idsFired = (ctx: EventContext, fired: string[]): string[] => {
  const m: EventMemory = { fired: new Set(fired), lastDay: new Map(), counts: new Map() };
  return evaluateEvents(DEFAULT_EVENTS, ctx, m).map((event) => event.id);
};

const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const repeatDef: EventDef = {
  id: "r",
  level: 2,
  title: "Repeat",
  body: "b",
  severity: "info",
  repeat: { cooldownDays: 2 },
  when: () => true,
};

it("re-fires a repeating event after its cooldown", () => {
  const m = memory();
  expect(evaluateEvents([repeatDef], makeCtx({ day: 3 }), m)).toHaveLength(1);
  expect(evaluateEvents([repeatDef], makeCtx({ day: 4 }), m)).toHaveLength(0);
  const again = evaluateEvents([repeatDef], makeCtx({ day: 5 }), m);
  expect(again).toHaveLength(1);
  expect(again[0]?.repeatKey).toBe("r:2");
});

it("gives a re-opened one-shot event a new id so a decision can be made again", () => {
  const m = memory();
  const def: EventDef = {
    id: "once",
    level: 2,
    title: "Once",
    body: "b",
    severity: "info",
    when: () => true,
  };
  expect(evaluateEvents([def], makeCtx({ day: 3 }), m).map((event) => event.id)).toEqual(["once"]);
  // A memory re-open (the Guard chain after a recall) clears fired, not the count.
  m.fired.delete("once");
  expect(evaluateEvents([def], makeCtx({ day: 4 }), m).map((event) => event.id)).toEqual([
    "once#2",
  ]);
});

it("caps a repeating event at its max", () => {
  const m = memory();
  const def = { ...repeatDef, repeat: { cooldownDays: 1, max: 2 } };
  expect(evaluateEvents([def], makeCtx({ day: 1 }), m)).toHaveLength(1);
  expect(evaluateEvents([def], makeCtx({ day: 2 }), m)).toHaveLength(1);
  expect(evaluateEvents([def], makeCtx({ day: 3 }), m)).toHaveLength(0);
});

const beatDef: EventDef = {
  id: "beat",
  level: 0,
  title: "Beat",
  body: "b",
  severity: "info",
  atDay: 5,
};

it("fires a scripted beat on its day regardless of state", () => {
  expect(evaluateEvents([beatDef], makeCtx({ day: 4 }), memory())).toHaveLength(0);
  expect(evaluateEvents([beatDef], makeCtx({ day: 5 }), memory())[0]?.id).toBe("beat");
});

it("carries a response deadline onto the event record", () => {
  const urgent = { ...beatDef, deadlineDays: 3 };
  const [record] = evaluateEvents([urgent], makeCtx({ day: 5 }), memory());
  expect(record?.deadlineDays).toBe(3);
});

it("carries a document form onto the event record", () => {
  const wall = { ...beatDef, voice: "human" as const, document: "graffiti" as const };
  const [record] = evaluateEvents([wall], makeCtx({ day: 5 }), memory());
  expect(record?.document).toBe("graffiti");
});

it("lets a condition fire a scripted beat early", () => {
  const early = { ...beatDef, when: (ctx: EventContext) => ctx.day >= 3 };
  expect(evaluateEvents([early], makeCtx({ day: 3 }), memory())).toHaveLength(1);
});

it("enters cash hoarding as the money strain builds", () => {
  const fired = ["cash-traceback"];
  expect(idsFired(makeCtx({ usDeaths: 5_000 }), fired)).toContain("cash-pressure-hoarding");
  expect(
    idsFired(makeCtx({ usDeaths: 5_000, interventions: ["depositGuarantee"] }), fired),
  ).not.toContain("cash-pressure-hoarding");
});

it("escalates cash pressure to a run only at extreme strain", () => {
  const fired = ["cash-traceback"];
  expect(idsFired(makeCtx({ usDeaths: 5_000 }), fired)).not.toContain("cash-pressure-run");
  expect(idsFired(makeCtx({ usDeaths: 50_000_000, trust: 0 }), fired)).toContain(
    "cash-pressure-run",
  );
});

it("escalates a bank run to failure only without a guarantee", () => {
  expect(idsFired(makeCtx({ usDeaths: 6_000 }), ["cash-pressure-run"])).toContain("bank-failure");
  expect(
    idsFired(makeCtx({ usDeaths: 6_000, interventions: ["depositGuarantee"] }), [
      "cash-pressure-run",
    ]),
  ).not.toContain("bank-failure");
});

it("fires the guarantee beat when the measure is enacted", () => {
  const ids = idsFired(makeCtx({ interventions: ["depositGuarantee"] }), ["cash-pressure-run"]);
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
