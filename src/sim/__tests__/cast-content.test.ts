import type { EventDef } from "@/sim/events";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DARK_ZONE_EVENTS } from "@/sim/events/dark-zone";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { CAST_VOICE_IDS, createCast, fillCastNames } from "@/sim/model/cast";
import { EVENT_DOCUMENT_KINDS, lintDocument } from "@/sim/model/documents";

const EVENTS: EventDef[] = [
  ...SPINE_EVENTS,
  ...MIRROR_EVENTS,
  ...AMBIENT_EVENTS,
  ...DECISION_EVENTS,
  ...DARK_ZONE_EVENTS,
];
const DOCUMENTS = EVENTS.filter((event) => event.document !== undefined);
const DAY = (event: EventDef): number => event.minDay ?? event.atDay ?? 0;

describe("cast documents", () => {
  it("declares a document on thirty or more events", () => {
    expect(DOCUMENTS.length).toBeGreaterThanOrEqual(30);
  });

  it("names an author from the cast on every document", () => {
    for (const event of DOCUMENTS) {
      expect(event.castVoice, event.id).toBeDefined();
      expect(CAST_VOICE_IDS, event.id).toContain(event.castVoice);
    }
  });

  it("spreads the documents across twelve or more voices", () => {
    const voices = new Set(DOCUMENTS.map((event) => event.castVoice));
    expect(voices.size).toBeGreaterThanOrEqual(12);
  });

  it("recurs an author rather than using each voice once", () => {
    const counts = new Map<string, number>();
    for (const event of DOCUMENTS) {
      if (!event.castVoice) continue;
      counts.set(event.castVoice, (counts.get(event.castVoice) ?? 0) + 1);
    }
    expect([...counts.values()].filter((count) => count > 1).length).toBeGreaterThan(0);
  });

  it("keeps every document inside its declared form", () => {
    for (const event of DOCUMENTS) {
      expect(lintDocument(event.document ?? "posted", event.body), event.id).toEqual([]);
    }
  });

  it("uses every document form", () => {
    expect(new Set(DOCUMENTS.map((event) => event.document)).size).toBe(
      EVENT_DOCUMENT_KINDS.length,
    );
  });

  it("declares at least two cast deaths", () => {
    expect(EVENTS.filter((event) => event.castDeath !== undefined).length).toBeGreaterThanOrEqual(
      2,
    );
  });

  it("gives each death a last message from the dead before another hand reports it", () => {
    for (const report of EVENTS.filter((event) => event.castDeath)) {
      const dead = report.castDeath?.voice;
      expect(dead, report.id).toBeDefined();
      expect(report.castVoice, report.id).not.toBe(dead);
      const last = EVENTS.filter(
        (event) =>
          event.document !== undefined && event.castVoice === dead && DAY(event) < DAY(report),
      );
      expect(last.length, report.id).toBeGreaterThan(0);
      expect(report.body, report.id).toContain("{{cast:" + dead + "}}");
    }
  });

  it("resolves every cast token against a run cast", () => {
    const cast = createCast(20251215);
    for (const event of EVENTS) {
      expect(fillCastNames(event.body, cast), event.id).not.toContain("{{cast:");
    }
  });
});
