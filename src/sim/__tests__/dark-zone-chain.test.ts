import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { branchFor } from "@/data/threads";
import { emptyEpi } from "@/sim/aggregate";
import { directiveById, directiveCost } from "@/sim/directives";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { DARK_ZONE_EVENTS } from "@/sim/events/dark-zone";
import { archiveById } from "@/sim/model/archive";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention } from "@/sim/types";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

const context = (day: number, entries: Intervention[]): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 0,
  interventions: new Set(entries.map((entry) => entry.kind)),
  entries,
  strain: 0,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
});

const memory = (): EventMemory => ({
  fired: new Set(["dark-zone-declaration"]),
  lastDay: new Map(),
  counts: new Map(),
});

const runChain = (
  entries: Intervention[],
  throughDay: number,
): Array<{ id: string; day: number }> => {
  const state = memory();
  const fired: Array<{ id: string; day: number }> = [];
  for (let day = 0; day <= throughDay; day += 1) {
    for (const record of evaluateEvents(DARK_ZONE_EVENTS, context(day, entries), state)) {
      fired.push({ id: record.id, day });
    }
  }
  return fired;
};

const declared: Intervention[] = [{ kind: "darkZone", startDay: 0, strength: 1 }];

describe("Dark Zone chain", () => {
  it("does not run without the Dark Zone order", () => {
    expect(runChain([], 120)).toEqual([]);
  });

  it("runs every beat in order once the zone is declared", () => {
    const fired = runChain(declared, 120);
    expect(fired.map((beat) => beat.id)).toEqual(DARK_ZONE_EVENTS.map((event) => event.id));
  });

  it("paces the chain from the day the zone was declared", () => {
    const fired = runChain([{ kind: "darkZone", startDay: 30, strength: 1 }], 100);
    expect(fired[0]?.day).toBe(33);
    expect(fired.every((beat) => beat.day >= 30)).toBe(true);
    expect(fired.at(-1)?.day).toBe(88);
  });

  it("keeps the declaration as the chain's prerequisite", () => {
    expect(DARK_ZONE_EVENTS[0]?.requires).toContain("dark-zone-declaration");
    for (let index = 1; index < DARK_ZONE_EVENTS.length; index += 1) {
      expect(DARK_ZONE_EVENTS[index]?.requires).toContain(DARK_ZONE_EVENTS[index - 1]?.id);
    }
  });

  it("gives every step's choice a branch", () => {
    for (const event of DARK_ZONE_EVENTS) {
      expect(event.actions?.length, event.id).toBeGreaterThan(0);
      for (const action of event.actions ?? []) {
        expect(branchFor(action), event.id + ": " + action).toBeDefined();
      }
    }
  });

  it("prices every step's choice", () => {
    for (const event of DARK_ZONE_EVENTS) {
      for (const action of event.actions ?? []) {
        const cost = directiveCost(directiveById(action));
        const priced = (cost.trust ?? 0) !== 0 || (cost.strain ?? 0) > 0;
        expect(priced, event.id + ": " + action).toBe(true);
      }
    }
  });

  it("gives every choice a follow-up", () => {
    for (const action of [
      "send-supplies",
      "pull-people-out",
      "tighten-the-seal",
      "look-away",
    ] as const) {
      expect(branchFor(action)?.followUps.length ?? 0, action).toBeGreaterThan(0);
    }
  });

  it("offers no way out of the zone", () => {
    for (const event of DARK_ZONE_EVENTS) {
      for (const action of event.actions ?? []) {
        expect(action, event.id).not.toBe("withdraw-the-line");
        expect(directiveById(action).intervention.kind, event.id).not.toBe("darkZone");
      }
    }
  });

  it("links every beat to a resolvable archive entry", () => {
    for (const event of DARK_ZONE_EVENTS) {
      expect(event.archiveId, event.id).toBeDefined();
      expect(archiveById(event.archiveId ?? ""), event.id).toBeDefined();
    }
  });

  it("ends on the accounting", () => {
    expect(DARK_ZONE_EVENTS.at(-1)?.id).toBe("dark-zone-accounting");
  });
});
