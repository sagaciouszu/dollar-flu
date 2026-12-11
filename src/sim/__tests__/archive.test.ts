import { DEFAULT_EVENTS } from "@/sim/events";
import { ARCHIVE_ENTRIES, archiveById, CHAPTER_UNLOCK_ENTRY, CHAPTERS } from "@/sim/model/archive";
import { STORIES } from "@/sim/stories";

const CHAPTER_IDS = [
  "01-bank-notes",
  "02-seal",
  "03-dark-zone",
  "04-collapse",
  "05-response",
  "06-aftermath",
] as const;

describe("archive registry", () => {
  it("has the six design-doc chapters in order", () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual([...CHAPTER_IDS]);
    expect(CHAPTERS.map((c) => c.order)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const c of CHAPTERS) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.summary.length).toBeGreaterThan(0);
    }
  });

  it("has unique ids and at least three entries per chapter", () => {
    const ids = ARCHIVE_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ARCHIVE_ENTRIES.length).toBeGreaterThanOrEqual(18);
    for (const chapter of CHAPTERS) {
      expect(
        ARCHIVE_ENTRIES.filter((entry) => entry.chapter === chapter.id).length,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives every entry provenance, sources, a register and 60-160 words", () => {
    const registers = new Set<string>();
    for (const entry of ARCHIVE_ENTRIES) {
      expect(["canon", "wiki", "inference", "research"]).toContain(entry.provenance);
      expect(entry.sources.length).toBeGreaterThanOrEqual(1);
      expect(entry.sources.every((s) => s.trim().length > 0)).toBe(true);
      expect(entry.subject.trim().length).toBeGreaterThan(0);
      expect(entry.unlocks.trim().length).toBeGreaterThan(0);
      expect(["isac", "analyst", "human"]).toContain(entry.register);
      registers.add(entry.register);
      const words = entry.body.trim().split(/\s+/).length;
      expect(words, entry.id).toBeGreaterThanOrEqual(60);
      expect(words, entry.id).toBeLessThanOrEqual(160);
    }
    expect(registers).toEqual(new Set(["isac", "analyst", "human"]));
  });

  it("resolves every event archive link and related id", () => {
    for (const event of DEFAULT_EVENTS) {
      if (event.archiveId) expect(archiveById(event.archiveId), event.id).toBeDefined();
      for (const id of event.related ?? []) expect(archiveById(id), event.id).toBeDefined();
    }
    for (const entry of ARCHIVE_ENTRIES)
      for (const id of entry.related ?? []) expect(archiveById(id), entry.id).toBeDefined();
  });

  it("links every event carrying lore to an archive entry", () => {
    for (const event of DEFAULT_EVENTS)
      if (event.lore) expect(event.archiveId, event.id).toBeDefined();
    for (const story of Object.values(STORIES))
      for (const beat of story.beats) if (beat.lore) expect(beat.archiveId, beat.id).toBeDefined();
  });

  it("makes every entry reachable", () => {
    const linked = new Set<string>([
      ...DEFAULT_EVENTS.map((e) => e.archiveId).filter((id): id is string => Boolean(id)),
      ...Object.values(CHAPTER_UNLOCK_ENTRY),
    ]);
    for (const entry of ARCHIVE_ENTRIES) expect(linked.has(entry.id), entry.id).toBe(true);
  });

  it("guarantees one unlock entry per chapter, in that chapter", () => {
    for (const chapter of CHAPTERS) {
      const unlock = archiveById(CHAPTER_UNLOCK_ENTRY[chapter.id]);
      expect(unlock, chapter.id).toBeDefined();
      expect(unlock?.chapter).toBe(chapter.id);
    }
  });
});
