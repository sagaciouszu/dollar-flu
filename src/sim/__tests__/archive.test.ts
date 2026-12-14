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
    expect(ARCHIVE_ENTRIES.length).toBeGreaterThanOrEqual(150);
    for (const chapter of CHAPTERS) {
      expect(
        ARCHIVE_ENTRIES.filter((entry) => entry.chapter === chapter.id).length,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives every entry provenance, sources, a register and 60-160 words", () => {
    const registers = new Set<string>();
    for (const entry of ARCHIVE_ENTRIES) {
      expect(["canon", "wiki", "inference", "research", "placeholder"]).toContain(entry.provenance);
      expect(entry.sources.length).toBeGreaterThanOrEqual(1);
      expect(entry.sources.every((s) => s.trim().length > 0)).toBe(true);
      expect(["agency", "faction", "person", "strain", "place"]).toContain(entry.subject.kind);
      expect(entry.subject.id.trim().length).toBeGreaterThan(0);
      expect(entry.unlocks).toBeTypeOf("object");
      for (const key of ["eventIds", "measureKinds", "presetIds"] as const) {
        const values = entry.unlocks[key];
        if (values !== undefined) {
          expect(Array.isArray(values)).toBe(true);
          expect(values.every((v) => typeof v === "string" && v.trim().length > 0)).toBe(true);
        }
      }
      expect(["isac", "analyst", "human"]).toContain(entry.register);
      registers.add(entry.register);
      const words = entry.body.trim().split(/\s+/).length;
      expect(words, entry.id).toBeGreaterThanOrEqual(60);
      expect(words, entry.id).toBeLessThanOrEqual(160);
    }
    // ISAC never authors a 60-160 word archive entry: machine traffic is
    // quoted inside the analyst register instead.
    expect(registers).toEqual(new Set(["analyst", "human"]));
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

  it("makes every entry reachable from an event link or a cross-link", () => {
    const reachable = new Set<string>([
      ...DEFAULT_EVENTS.map((e) => e.archiveId).filter((id): id is string => Boolean(id)),
      ...Object.values(CHAPTER_UNLOCK_ENTRY),
    ]);
    let added = true;
    while (added) {
      added = false;
      for (const entry of ARCHIVE_ENTRIES) {
        if (reachable.has(entry.id)) continue;
        if ((entry.related ?? []).some((id) => reachable.has(id))) {
          reachable.add(entry.id);
          added = true;
        }
      }
    }
    for (const entry of ARCHIVE_ENTRIES) expect(reachable.has(entry.id), entry.id).toBe(true);
  });

  it("recurs named writers across chapters so documents form threads", () => {
    const writers = ["amara-okafor", "walter-pryce", "rick-valassi", "marisol-vega"];
    for (const writer of writers) {
      const entries = ARCHIVE_ENTRIES.filter((entry) => entry.subject.id === writer);
      expect(entries.length, writer).toBeGreaterThanOrEqual(2);
      expect(new Set(entries.map((entry) => entry.chapter)).size, writer).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps ISAC fragment style out of analyst entries", () => {
    for (const entry of ARCHIVE_ENTRIES)
      if (entry.register === "analyst")
        expect(entry.body, entry.id).not.toMatch(/Analyst assessment\.\s/);
  });

  it("resolves every unlocks eventId to a default event", () => {
    const eventIds = new Set(DEFAULT_EVENTS.map((e) => e.id));
    for (const entry of ARCHIVE_ENTRIES)
      for (const id of entry.unlocks.eventIds ?? []) expect(eventIds.has(id), entry.id).toBe(true);
  });

  it("keeps out-of-universe editor notes out of entry bodies", () => {
    const editorNotes = [
      "retained as texture",
      "most fictional element",
      "bureaucratic passive voice preserved",
      "the long-war frame is canon, the page is not",
    ];
    for (const entry of ARCHIVE_ENTRIES)
      for (const note of editorNotes) expect(entry.body.includes(note), entry.id).toBe(false);
  });

  it("marks every entry that unlocks nothing as flavour", () => {
    for (const entry of ARCHIVE_ENTRIES) {
      const unlocks = Object.values(entry.unlocks).some((value) => (value?.length ?? 0) > 0);
      if (!unlocks) expect(entry.flavour, entry.id).toBe(true);
    }
  });

  it("guarantees one unlock entry per chapter, in that chapter", () => {
    for (const chapter of CHAPTERS) {
      const unlock = archiveById(CHAPTER_UNLOCK_ENTRY[chapter.id]);
      expect(unlock, chapter.id).toBeDefined();
      expect(unlock?.chapter).toBe(chapter.id);
    }
  });

  it("uses CAT-MED-NNN ids that match the entry chapter and register", () => {
    const chapterCode: Record<string, string> = {
      "01-bank-notes": "BNK",
      "02-seal": "SEL",
      "03-dark-zone": "DRK",
      "04-collapse": "COL",
      "05-response": "RSP",
      "06-aftermath": "AFT",
    };
    const registerCode: Record<string, string> = {
      isac: "ISC",
      analyst: "ANL",
      human: "DOC",
    };
    const sequence = new Map<string, number[]>();
    for (const entry of ARCHIVE_ENTRIES) {
      expect(entry.id, entry.title).toMatch(/^(BNK|SEL|DRK|COL|RSP|AFT)-(ISC|ANL|DOC)-\d{3}$/);
      const [chapter, register, number] = entry.id.split("-");
      expect(chapter, entry.id).toBe(chapterCode[entry.chapter]);
      expect(register, entry.id).toBe(registerCode[entry.register]);
      const numbers = sequence.get(chapter) ?? [];
      numbers.push(Number(number));
      sequence.set(chapter, numbers);
    }
    for (const [chapter, numbers] of sequence) {
      expect(
        numbers.sort((a, b) => a - b),
        chapter,
      ).toEqual(numbers.map((_, index) => index + 1));
    }
  });

  it("does not unlock an archive entry more than two acts ahead", () => {
    const kept: Record<string, string> = {
      "blame-nurse":
        "The nurse rumour is documented only in RSP-ANL-011, a Response document; no earlier entry covers it.",
      "intro-briefing":
        "No SHD document exists before the Dark Zone; the opening briefing is framed by the desk itself.",
      "vaccine-sites":
        "Vaccination-site records begin in Response; no earlier document describes the sites opening.",
      "rt-above-3":
        "Rt is defined only by AFT-ANL-009, a conceptual explainer with no later-act narrative.",
      "rt-below-2-5":
        "Rt is defined only by AFT-ANL-009, a conceptual explainer with no later-act narrative.",
      "rt-below-2":
        "Rt is defined only by AFT-ANL-009, a conceptual explainer with no later-act narrative.",
      "rt-below-1-5":
        "Rt is defined only by AFT-ANL-009, a conceptual explainer with no later-act narrative.",
      "rt-above-4":
        "Rt is defined only by AFT-ANL-009, a conceptual explainer with no later-act narrative.",
      "rt-below-1":
        "Rt is defined only by AFT-ANL-009 and AFT-ANL-001, both conceptual explainers with no later-act narrative.",
    };
    const unclaimed = new Set(Object.keys(kept));
    for (const event of DEFAULT_EVENTS) {
      if (!event.archiveId || event.act === undefined) continue;
      const entry = archiveById(event.archiveId);
      expect(entry, event.id).toBeDefined();
      if (!entry) continue;
      const chapter = CHAPTERS.find((c) => c.id === entry.chapter);
      expect(chapter, entry.id).toBeDefined();
      if (!chapter) continue;
      const ahead = chapter.order - event.act;
      if (ahead <= 2) continue;
      expect(kept[event.id], `${event.id} opens ${entry.id}, ${ahead} acts ahead`).toBeDefined();
      unclaimed.delete(event.id);
    }
    expect([...unclaimed]).toEqual([]);
  });
});
