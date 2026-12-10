import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { DEFAULT_EVENTS } from "@/sim/events";
import { eventDefsFor, mergeEventDefs, STORIES } from "@/sim/stories";

it("gives every built-in track unique beat ids", () => {
  for (const story of Object.values(STORIES)) {
    const ids = story.beats.map((beat) => beat.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(story.beats.every((beat) => beat.atDay !== undefined)).toBe(true);
  }
});

it("merges a track additively and honours suppress", () => {
  const base = DEFAULT_EVENTS;
  const story = { id: "canon" as const, label: "x", beats: [], suppress: [base[0].id] };
  const merged = mergeEventDefs(base, story).map((def) => def.id);
  expect(merged).not.toContain(base[0].id);
  expect(merged).toContain(base[1].id);
});

it("lets an authored script replace the track", () => {
  const script = [
    { id: "x", day: 2, level: 0 as const, title: "X", body: "Y", severity: "info" as const },
  ];
  const ids = eventDefsFor({ ...TEST_CONFIG, story: "canon", script }).map((def) => def.id);
  expect(ids).toContain("x");
  expect(ids).not.toContain(STORIES.canon.beats[0]?.id);
});
