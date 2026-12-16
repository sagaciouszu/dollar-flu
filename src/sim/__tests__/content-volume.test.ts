import { BRANCHES } from "@/data/threads";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import { STORIES } from "@/sim/stories";

const STORY_BEATS = Object.values(STORIES).flatMap((story) => story.beats);
const REGISTRY = [...SPINE_EVENTS, ...MIRROR_EVENTS, ...AMBIENT_EVENTS, ...DECISION_EVENTS];

describe("content volume", () => {
  it("keeps 240 or more event definitions across the programme", () => {
    expect(REGISTRY.length + STORY_BEATS.length).toBeGreaterThanOrEqual(240);
  });

  it("keeps 60 or more spine beats, registry and story counted together", () => {
    expect(SPINE_EVENTS.length + STORY_BEATS.length).toBeGreaterThanOrEqual(60);
  });

  it("keeps 100 or more mirror thresholds", () => {
    expect(MIRROR_EVENTS.length).toBeGreaterThanOrEqual(100);
  });

  it("keeps 60 or more branch entries", () => {
    expect(BRANCHES.length).toBeGreaterThanOrEqual(60);
  });

  it("keeps 150 or more archive entries", () => {
    expect(ARCHIVE_ENTRIES.length).toBeGreaterThanOrEqual(150);
  });

  it("keeps the endgame populated through the second half of the year", () => {
    const late = [...SPINE_EVENTS, ...MIRROR_EVENTS].filter((event) => (event.minDay ?? 0) >= 151);
    expect(late.length).toBeGreaterThanOrEqual(25);
    for (const event of late) expect(event.act, event.id).toBe(5);
    expect(Math.max(...late.map((event) => event.minDay ?? 0))).toBeGreaterThanOrEqual(330);
  });
});
