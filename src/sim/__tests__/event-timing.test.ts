import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { ACT_ZERO_WINDOW } from "@/lib/pacing";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import {
  DEFAULT_EVENTS,
  type EventContext,
  type EventDef,
  type EventMemory,
  evaluateEvents,
} from "@/sim/events";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, InterventionKind, PatchEpi } from "@/sim/types";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

const memory = (fired: string[] = []): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});

const byId = new Map(DEFAULT_EVENTS.map((def) => [def.id, def]));
const defById = (id: string): EventDef => {
  const def = byId.get(id);
  if (!def) throw new Error("missing event def " + id);
  return def;
};

/** Earliest day a def can fire: its own floor plus every prerequisite's. */
const effectiveEarliest = (id: string, seen: Set<string> = new Set()): number => {
  if (seen.has(id)) throw new Error("prerequisite cycle at " + id);
  const def = defById(id);
  const next = new Set(seen).add(id);
  const required = (def.requires ?? []).map((requiredId) => effectiveEarliest(requiredId, next));
  return Math.max(def.minDay ?? 0, ...required);
};

const ALL_KINDS: InterventionKind[] = [
  "isolation",
  "ringVax",
  "massVax",
  "schoolClosure",
  "workplace",
  "masking",
  "gatheringLimit",
  "lockdown",
  "curfew",
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
  "surge",
  "bankHoliday",
  "depositGuarantee",
];

const infected = (count: number): PatchEpi => ({
  ...emptyEpi(),
  e: [count, 0, 0],
  i: [count, 0, 0],
  h: count,
  d: count,
});

/**
 * A day-0 context built to satisfy every state condition it can: an enormous
 * epidemic, no hospital capacity, every measure active (including a mass
 * campaign and a legally vulnerable order), zero trust, maximum strain, a
 * falling world trend and a travel measure that ended today.
 */
const hostileDayZero = (trust: number): EventContext => {
  const entries: Intervention[] = [
    {
      kind: "massVax",
      startDay: 0,
      strength: 1,
      severity: { restriction: 5, enforcement: 3, legality: 3, coverage: 1 },
    },
    {
      kind: "lockdown",
      startDay: 0,
      strength: 1,
      severity: { restriction: 5, enforcement: 3, legality: 3, coverage: 1 },
    },
    { kind: "travelIntl", startDay: 0, endDay: 0, strength: 1 },
  ];
  return {
    day: 0,
    tree,
    aggregate: () => infected(1_000_000_000),
    capacity: () => 0,
    interventions: new Set(ALL_KINDS),
    entries,
    strain: 100,
    trustGovernment: trust,
    trustPublicHealth: trust,
    vaccineReleased: true,
    vaccineEfficacy: 0,
    worldActiveDelta: -1,
    worldActiveCasesFalling: true,
    recentlyEndedEntries: [{ kind: "travelIntl", startDay: -10, endDay: 0, strength: 1 }],
  };
};

describe("event budget", () => {
  it("spends one authored beat a day when the budget is one", () => {
    const first: EventDef = {
      id: "budget-a",
      level: 2,
      title: "A",
      body: "A.",
      severity: "info",
      when: () => true,
    };
    const second: EventDef = { ...first, id: "budget-b", title: "B", body: "B." };
    const ctx: EventContext = {
      day: 0,
      tree,
      aggregate: () => emptyEpi(),
      capacity: () => 0,
      interventions: new Set(),
    };
    const remembered = memory();
    expect(evaluateEvents([first, second], ctx, remembered, 1).map((e) => e.id)).toEqual([
      "budget-a",
    ]);
    expect(evaluateEvents([first, second], ctx, remembered, 1).map((e) => e.id)).toEqual([
      "budget-b",
    ]);
    expect(evaluateEvents([first, second], ctx, remembered, 1)).toHaveLength(0);
  });

  it("lets a priority beat through a spent budget without taking a slot", () => {
    const first: EventDef = {
      id: "budget-a",
      level: 2,
      title: "A",
      body: "A.",
      severity: "info",
      when: () => true,
    };
    const urgent: EventDef = {
      ...first,
      id: "budget-urgent",
      title: "U",
      body: "U.",
      priority: true,
    };
    const second: EventDef = { ...first, id: "budget-b", title: "B", body: "B." };
    const ctx: EventContext = {
      day: 0,
      tree,
      aggregate: () => emptyEpi(),
      capacity: () => 0,
      interventions: new Set(),
    };
    // The budget is already spent by the first event; the priority beat still
    // fires, and the second regular event keeps its slot on the next day.
    const remembered = memory();
    const today = evaluateEvents([first, urgent, second], ctx, remembered, 1).map((e) => e.id);
    expect(today).toHaveLength(2);
    expect(today).toEqual(expect.arrayContaining(["budget-a", "budget-urgent"]));
    expect(evaluateEvents([first, urgent, second], ctx, remembered, 1).map((e) => e.id)).toEqual([
      "budget-b",
    ]);
  });

  it("does not spend the daily budget on a cash transition", () => {
    const cash: EventDef = {
      id: "cash-transition",
      level: 1,
      title: "C",
      body: "C.",
      severity: "info",
      cashTransition: "normal",
    };
    const ctx: EventContext = {
      day: 0,
      tree,
      aggregate: () => emptyEpi(),
      capacity: () => 0,
      interventions: new Set(),
    };
    const remembered = memory();
    remembered.cashPressure = "hoarding";
    expect(evaluateEvents([cash], ctx, remembered, 0).map((event) => event.id)).toEqual([
      "cash-transition",
    ]);
  });
});

describe("canon opening pacing", () => {
  const opening = () => {
    const engine = new OutbreakEngine(tree, PRESETS.canon);
    engine.runTo(ACT_ZERO_WINDOW.lastDay + 1);
    return [...engine.events()];
  };

  it("spends at most one budgeted beat a day through the act-0 window", () => {
    // The rule, stated: the beat budget governs authored beats; a cash-regime
    // transition is exempt by design (it is narrated when the regime changes,
    // see "does not spend the daily budget on a cash transition"). At the
    // activated canon start it can share a day with the one teaching file, so
    // the per-day count below is over budgeted beats, and the second check
    // proves the exemption is the only thing that ever adds a file.
    const all = opening();
    const events = all.filter((event) => !event.id.startsWith("cash-"));
    for (let day = ACT_ZERO_WINDOW.firstDay; day <= ACT_ZERO_WINDOW.lastDay; day += 1) {
      expect(
        all.filter((event) => event.day === day && event.id.startsWith("cash-")).length,
        String(day),
      ).toBeLessThanOrEqual(1);
    }
    for (let day = ACT_ZERO_WINDOW.firstDay; day <= ACT_ZERO_WINDOW.lastDay; day += 1) {
      expect(events.filter((event) => event.day === day).length, String(day)).toBeLessThanOrEqual(
        ACT_ZERO_WINDOW.beatCap,
      );
    }
  });

  it("lands the first decision on day 2 or 3", () => {
    const first = opening().find((event) => (event.actions?.length ?? 0) > 0);
    expect(first).toBeDefined();
    expect([2, 3]).toContain(first?.day);
  });
});

describe("event timing floors", () => {
  it("fires only the SHD introduction on day 0, even with every condition hostile", () => {
    // Pretend every prerequisite has already fired (except the opening
    // cluster itself), so only the day floors can hold the rest back.
    const prerequisites = new Set(DEFAULT_EVENTS.flatMap((def) => def.requires ?? []));
    prerequisites.delete("intro-briefing");
    for (const trust of [0, 0.1]) {
      const fired = evaluateEvents(
        DEFAULT_EVENTS,
        hostileDayZero(trust),
        memory([...prerequisites]),
      );
      expect(fired.map((event) => event.id)).toEqual(["intro-briefing"]);
    }
  });

  it("gives every non-opening event an effective earliest day after day 0", () => {
    expect(effectiveEarliest("intro-briefing")).toBe(0);
    // Patient zero arrives in the opening week, not on day zero.
    expect(effectiveEarliest("index-cluster")).toBeGreaterThanOrEqual(1);
    expect(effectiveEarliest("index-cluster")).toBeLessThanOrEqual(7);
    for (const def of DEFAULT_EVENTS) {
      if (def.id === "intro-briefing") continue;
      expect(effectiveEarliest(def.id), def.id).toBeGreaterThan(0);
    }
  });

  it("chains the WHO escalations behind their floors and prerequisites", () => {
    expect(effectiveEarliest("pandemic-first-export")).toBeGreaterThanOrEqual(14);
    expect(effectiveEarliest("pandemic-pheic")).toBeGreaterThanOrEqual(30);
    expect(effectiveEarliest("pandemic-declared")).toBeGreaterThanOrEqual(45);
    expect(defById("pandemic-first-export").requires).toContain("nyc-emergency");
    expect(defById("pandemic-pheic").requires).toContain("pandemic-first-export");
    expect(defById("pandemic-declared").requires).toContain("pandemic-pheic");
  });

  it("holds the pandemic declaration until its day and world-active gates", () => {
    const worldCtx = (day: number, worldActive: number): EventContext => ({
      day,
      tree,
      aggregate: (id) => (id === "WORLD" ? { ...emptyEpi(), i: [worldActive, 0, 0] } : emptyEpi()),
      capacity: () => 1e9,
      interventions: new Set(),
    });
    const def = defById("pandemic-declared");
    expect(evaluateEvents([def], worldCtx(44, 20_000), memory(["pandemic-pheic"]))).toHaveLength(0);
    expect(evaluateEvents([def], worldCtx(45, 5_000), memory(["pandemic-pheic"]))).toHaveLength(0);
    expect(evaluateEvents([def], worldCtx(45, 20_000), memory(["pandemic-pheic"]))).toHaveLength(1);
  });
});
