import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { ACT_ZERO_WINDOW } from "@/lib/pacing";
import { emptyEpi } from "@/sim/aggregate";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { AMBIENT_EVENTS, AMBIENT_TEXTURE_EVENTS } from "@/sim/events/ambient";
import { archiveById } from "@/sim/model/archive";
import { buildPatchTree } from "@/sim/tree";
import type { PatchEpi } from "@/sim/types";

const PATTERN_IDS = [
  "stairwell-note",
  "water-queue",
  "night-handover",
  "volunteer-roster",
  "ward-rumour",
  "protest-chant",
  "court-queue",
  "ration-line",
];
const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const epi = (active: number): PatchEpi => ({ ...emptyEpi(), i: [active, 0, 0] });
const context = (day: number): EventContext => ({
  day,
  tree,
  aggregate: () => epi(100),
  capacity: () => 1e9,
  interventions: new Set(),
});
const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const firedOn = (day: number, remembered: EventMemory, defs = AMBIENT_TEXTURE_EVENTS): string[] =>
  evaluateEvents(defs, context(day), remembered).map((event) => event.id);
describe("ambient texture", () => {
  it("covers the eight research patterns under unique ids", () => {
    expect(new Set(AMBIENT_TEXTURE_EVENTS.map((event) => event.id))).toEqual(new Set(PATTERN_IDS));
  });
  it("stays out of the act-0 window", () => {
    for (const event of AMBIENT_EVENTS) {
      expect(event.minDay, event.id).toBeGreaterThan(ACT_ZERO_WINDOW.lastDay);
      expect(event.act, event.id).not.toBe(0);
    }
  });
  it("fires no ambient beat on an opening day", () => {
    for (let day = ACT_ZERO_WINDOW.firstDay; day <= ACT_ZERO_WINDOW.lastDay; day += 1) {
      expect(firedOn(day, memory()), String(day)).toEqual([]);
    }
  });
  it("opens with the first ambient beat after the window", () => {
    expect(firedOn(ACT_ZERO_WINDOW.lastDay + 2, memory())).toEqual(["stairwell-note"]);
  });
  it("waits out the cooldown before repeating", () => {
    const def = AMBIENT_TEXTURE_EVENTS.find((event) => event.id === "water-queue");
    expect(def?.repeat?.cooldownDays).toBe(20);
    const remembered = memory();
    expect(firedOn(8, remembered, [def!])).toEqual([]);
    expect(firedOn(10, remembered, [def!])).toEqual(["water-queue"]);
    expect(firedOn(11, remembered, [def!])).toEqual([]);
    expect(firedOn(29, remembered, [def!])).toEqual([]);
    expect(firedOn(30, remembered, [def!])).toEqual(["water-queue"]);
  });
  it("stops at the repeat cap", () => {
    const def = AMBIENT_TEXTURE_EVENTS.find((event) => event.id === "water-queue");
    const remembered = memory();
    for (const day of [10, 30, 50, 70])
      expect(firedOn(day, remembered, [def!])).toEqual(["water-queue"]);
    expect(firedOn(90, remembered, [def!])).toEqual([]);
  });
  it("carries no decision and no plot change", () => {
    for (const event of AMBIENT_TEXTURE_EVENTS) {
      expect(event.actions, event.id).toBeUndefined();
      expect(event.effects, event.id).toBeUndefined();
      expect(event.requires, event.id).toBeUndefined();
      expect(event.lore, event.id).toBeUndefined();
    }
  });
  it("repeats only on a cooldown", () => {
    for (const event of AMBIENT_TEXTURE_EVENTS) {
      expect(event.repeat?.cooldownDays, event.id).toBeGreaterThan(0);
    }
  });
  it("links an archive entry only where the archive has one, and is flavour otherwise", () => {
    for (const event of AMBIENT_TEXTURE_EVENTS) {
      if (!event.archiveId) {
        expect(event.lore, event.id).toBeUndefined();
        continue;
      }
      const entry = archiveById(event.archiveId);
      expect(entry, event.id).toBeDefined();
      expect(entry?.unlocks.eventIds ?? [], event.id).toContain(event.id);
    }
  });
  it("keeps every ambient body short", () => {
    for (const event of AMBIENT_TEXTURE_EVENTS) {
      expect(event.body.trim().split(/\s+/).length, event.id).toBeLessThanOrEqual(120);
    }
  });
});
