import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { DIRECTIVES } from "@/sim/directives";
import { DEFAULT_EVENTS, type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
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

it("suppresses the registry events each track retells", () => {
  for (const story of Object.values(STORIES)) {
    expect(story.suppress?.length ?? 0).toBeGreaterThan(0);
    for (const id of story.suppress ?? []) {
      const def = DEFAULT_EVENTS.find((event) => event.id === id);
      expect(
        story.beats.some((beat) => beat.archiveId === def?.archiveId),
        id,
      ).toBe(true);
    }
    const merged = eventDefsFor({ ...TEST_CONFIG, story: story.id });
    const ids = new Set(merged.map((def) => def.id));
    for (const id of story.suppress ?? []) expect(ids.has(id), id).toBe(false);
    for (const def of merged) {
      for (const required of def.requires ?? []) {
        expect(ids.has(required), def.id + " requires " + required).toBe(true);
      }
    }
  }
});

it("rewires a requirement onto the beat that replaces it", () => {
  const suppressed = DEFAULT_EVENTS.find((def) => def.id === "us-first-cases")!;
  const dependent = DEFAULT_EVENTS.find(
    (def) => def.requires?.includes(suppressed.id) && !STORIES.canon.suppress?.includes(def.id),
  )!;
  const beat = STORIES.canon.beats.find(
    (candidate) => candidate.archiveId === suppressed.archiveId,
  )!;
  const merged = mergeEventDefs(DEFAULT_EVENTS, STORIES.canon);
  const rewired = merged.find((event) => event.id === dependent.id);
  expect(rewired?.requires).toContain(beat.id);
  expect(rewired?.requires).not.toContain(suppressed.id);
});

it("lets an authored script replace the track", () => {
  const script = [
    { id: "x", day: 2, level: 0 as const, title: "X", body: "Y", severity: "info" as const },
  ];
  const ids = eventDefsFor({ ...TEST_CONFIG, story: "canon", script }).map((def) => def.id);
  expect(ids).toContain("x");
  expect(ids).not.toContain(STORIES.canon.beats[0]?.id);
});

it("gives every canon beat prose and a unique day", () => {
  const days = STORIES.canon.beats.map((beat) => beat.atDay);
  expect(new Set(days).size).toBe(days.length);
  expect(STORIES.canon.beats.every((beat) => (beat.lore ?? "").length > 80)).toBe(true);
});

it("only links directives that exist", () => {
  for (const story of Object.values(STORIES)) {
    for (const beat of story.beats) {
      for (const id of beat.actions ?? []) expect(DIRECTIVES[id]).toBeDefined();
    }
  }
});

it("fills both tracks with a full arc of documented beats", () => {
  expect(STORIES.canon.beats.length).toBeGreaterThanOrEqual(8);
  expect(STORIES.containment.beats.length).toBeGreaterThanOrEqual(8);
  for (const story of Object.values(STORIES)) {
    for (const beat of story.beats) {
      expect(beat.topic).toBeTruthy();
      expect(beat.chapter).toBeTruthy();
      expect((beat.lore ?? "").length).toBeGreaterThan(80);
      expect(beat.actions?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(beat.actions?.length ?? 0).toBeLessThanOrEqual(3);
    }
  }
});

it("fires every atDay beat on its day, in day order, even with no cadence budget left", () => {
  for (const story of Object.values(STORIES)) {
    const defs = eventDefsFor({ ...TEST_CONFIG, story: story.id });
    const beatIds = new Set(story.beats.map((beat) => beat.id));
    const memory: EventMemory = { fired: new Set(), lastDay: new Map(), counts: new Map() };
    const fired: { id: string; day: number }[] = [];
    const lastDay = Math.max(...story.beats.map((beat) => beat.atDay ?? 0));
    for (let day = 0; day <= lastDay; day++) {
      const ctx: EventContext = {
        day,
        tree: { nodes: new Map(), leaves: [], worldId: "WORLD" },
        aggregate: () => emptyEpi(),
        capacity: () => 0,
        interventions: new Set(),
      };
      // Zero budget: only beats exempt from the shared cadence can fire.
      for (const record of evaluateEvents(defs, ctx, memory, 0)) {
        if (beatIds.has(record.id)) fired.push({ id: record.id, day: record.day });
      }
    }
    const expected = [...story.beats]
      .sort((a, b) => (a.atDay ?? 0) - (b.atDay ?? 0))
      .map((beat) => ({ id: beat.id, day: beat.atDay }));
    expect(fired, story.id).toEqual(expected);
  }
});

it("carries a beat's lore and actions onto the event record", () => {
  const beat = STORIES.canon.beats[0]!;
  const ctx: EventContext = {
    day: beat.atDay ?? 0,
    tree: { nodes: new Map(), leaves: [], worldId: "WORLD" },
    aggregate: () => emptyEpi(),
    capacity: () => 0,
    interventions: new Set(),
  };
  const memory: EventMemory = { fired: new Set(), lastDay: new Map(), counts: new Map() };
  const [record] = evaluateEvents([beat], ctx, memory);
  expect(record?.lore).toBe(beat.lore);
  expect(record?.actions).toEqual(beat.actions);
});
