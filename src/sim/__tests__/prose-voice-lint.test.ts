import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DARK_ZONE_EVENTS } from "@/sim/events/dark-zone";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { UTILITY_EVENTS } from "@/sim/events/utilities";
import { ARCHIVE_ENTRIES, type ArchiveEntry } from "@/sim/model/archive";
import type { EventDef } from "@/sim/events/runtime";

interface VoiceLintItem {
  id: string;
  body: string;
  register: string;
}

const EVENT_FAMILIES: readonly EventDef[][] = [
  SPINE_EVENTS,
  MIRROR_EVENTS,
  AMBIENT_EVENTS,
  DECISION_EVENTS,
  DARK_ZONE_EVENTS,
  UTILITY_EVENTS,
];

const ALL_EVENT_ITEMS: VoiceLintItem[] = EVENT_FAMILIES.flat().map((event) => ({
  id: event.id,
  body: event.body,
  register: event.voice ?? "",
}));

const ALL_ARCHIVE_ITEMS: VoiceLintItem[] = ARCHIVE_ENTRIES.map((entry: ArchiveEntry) => ({
  id: entry.id,
  body: entry.body,
  register: entry.register,
}));

const BANNED_WORD = /\b(suddenly|chaos)\b/i;
const EXCLAMATION = /!/;
const MARK = /\*/;

function lintItem(item: VoiceLintItem): string[] {
  const errors: string[] = [];

  const banned = BANNED_WORD.exec(item.body);
  if (banned) errors.push(`${item.id}: banned word "${banned[1]}" in body`);

  if (EXCLAMATION.test(item.body)) {
    errors.push(`${item.id}: exclamation mark in body`);
  }

  if (item.register === "isac" && MARK.test(item.body)) {
    errors.push(`${item.id}: ISAC body contains a mark -- ISAC must be unmarked`);
  }

  return errors;
}

function lintAll(items: VoiceLintItem[]): string[] {
  return items.flatMap(lintItem);
}

describe("prose voice lint", () => {
  it("passes on all event bodies", () => {
    expect(lintAll(ALL_EVENT_ITEMS)).toEqual([]);
  });

  it("passes on all archive entry bodies", () => {
    expect(lintAll(ALL_ARCHIVE_ITEMS)).toEqual([]);
  });

  it("catches a body containing 'suddenly'", () => {
    const errors = lintItem({
      id: "seed-suddenly",
      body: "The doors opened, then everyone suddenly fell silent.",
      register: "human",
    });
    expect(errors.some((e) => e.includes('banned word "suddenly"'))).toBe(true);
  });

  it("catches a body containing 'chaos'", () => {
    const errors = lintItem({
      id: "seed-chaos",
      body: "The ward descended into chaos by noon.",
      register: "analyst",
    });
    expect(errors.some((e) => e.includes('banned word "chaos"'))).toBe(true);
  });

  it("does not flag 'plain disorder' (the approved substitute)", () => {
    const errors = lintItem({
      id: "seed-disorder",
      body: "The corridor showed plain disorder: beds unmade, charts askew, two gurneys in the wrong bay.",
      register: "analyst",
    });
    expect(errors).toEqual([]);
  });

  it("catches an exclamation mark in a body", () => {
    const errors = lintItem({
      id: "seed-excl",
      body: "The count is wrong and there is no time to spare!",
      register: "analyst",
    });
    expect(errors.some((e) => e.includes("exclamation mark"))).toBe(true);
  });

  it("catches an ISAC body that contains a mark", () => {
    const errors = lintItem({
      id: "seed-isac-mark",
      body: "*the threshold is crossed* STATUS_AMBER: ventilator count below threshold.",
      register: "isac",
    });
    expect(errors.some((e) => e.includes("ISAC body contains a mark"))).toBe(true);
  });

  it("does not flag an analyst body that contains a mark", () => {
    const errors = lintItem({
      id: "seed-analyst-mark",
      body: "The form field read `occupied`, which the ward board did not reflect. *Two beds, still marked.*",
      register: "analyst",
    });
    expect(errors).toEqual([]);
  });

  it("does not flag a human body that contains a mark", () => {
    const errors = lintItem({
      id: "seed-human-mark",
      body: "I keep turning the pen. *I keep turning it because the other thing is the ward board.*",
      register: "human",
    });
    expect(errors).toEqual([]);
  });
});
