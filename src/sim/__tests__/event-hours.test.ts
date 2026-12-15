import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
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
import { HOURS_PER_DAY, hourOf } from "@/sim/time";
import { buildPatchTree } from "@/sim/tree";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const context = (day: number): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(),
});

const beat = (id: string, hour?: number): EventDef => ({
  id,
  ...(hour === undefined ? {} : { hour }),
  level: 2,
  title: id,
  body: id,
  severity: "info",
  when: () => true,
});

describe("event hours", () => {
  it("gives every event an hour inside the day", () => {
    for (const event of DEFAULT_EVENTS) {
      const hour = hourOf(event);
      expect(Number.isInteger(hour), event.id).toBe(true);
      expect(hour, event.id).toBeGreaterThanOrEqual(0);
      expect(hour, event.id).toBeLessThan(HOURS_PER_DAY);
    }
  });

  it("derives the same hour from the same id, whatever the day or run", () => {
    for (const event of DEFAULT_EVENTS) {
      expect(hourOf({ id: event.id })).toBe(hourOf(event));
      expect(hourOf({ ...event, hour: undefined })).toBe(hourOf(event));
    }
    const first = new OutbreakEngine(tree, PRESETS.canon);
    first.runTo(40);
    const second = new OutbreakEngine(tree, PRESETS.canon);
    second.runTo(40);
    const hours = new Map<string, number>();
    for (const event of first.events()) hours.set(event.id + "@" + event.day, hourOf(event));
    for (const event of second.events()) {
      const key = event.id + "@" + event.day;
      if (hours.has(key)) expect(hourOf(event), key).toBe(hours.get(key));
    }
    expect(first.events().length).toBeGreaterThan(0);
  });

  it("keeps an explicit hour, clamped to the day", () => {
    expect(hourOf({ id: "beat", hour: 5 })).toBe(5);
    expect(hourOf({ id: "beat", hour: -2 })).toBe(0);
    expect(hourOf({ id: "beat", hour: 99 })).toBe(23);
  });

  it("sequences several beats of one day by hour", () => {
    const defs = [beat("zulu", 21), beat("alpha", 4), beat("mike", 11)];
    const records = evaluateEvents(defs, context(7), memory());
    expect(records.map((record) => record.id)).toEqual(["alpha", "mike", "zulu"]);
    expect(records.map((record) => record.hour)).toEqual([4, 11, 21]);
  });

  it("orders a default hour against explicit ones like any other hour", () => {
    const defs = [beat("late", 23), beat("free"), beat("early", 0)];
    const records = evaluateEvents(defs, context(0), memory());
    const hours = records.map((record) => hourOf(record));
    expect(hours).toEqual([...hours].sort((a, b) => a - b));
  });
});
