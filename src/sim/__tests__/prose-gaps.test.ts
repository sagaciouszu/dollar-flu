import { DEFAULT_EVENTS } from "@/sim/events";
import { archiveById } from "@/sim/model/archive";

const NEW_EVENT_IDS = [
  "civil-order-watch",
  "unrest-unanswered",
  "riot-band",
  "pacification-holds",
  "checkpoint-incident",
  "retrial-unclaimed",
] as const;

const NEW_ARCHIVE_IDS = ["GP-03-06", "GP-06-07", "GP-06-08", "GP-05-10"] as const;

const byId = new Map(DEFAULT_EVENTS.map((event) => [event.id, event]));

describe("prose gaps", () => {
  it("adds every new event with an act and a voice", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      expect(event, id).toBeDefined();
      expect(event?.act, id).toBeDefined();
      expect(["isac", "analyst", "human"], id).toContain(event?.voice);
    }
  });

  it("resolves every new archive id", () => {
    for (const id of NEW_ARCHIVE_IDS) expect(archiveById(id), id).toBeDefined();
  });

  it("links every new event that carries lore to an archive entry", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      if (!event?.lore) continue;
      expect(event.archiveId, id).toBeDefined();
      expect(archiveById(event.archiveId ?? ""), id).toBeDefined();
    }
  });

  it("back-indexes every new event in its archive entry", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      expect(event?.archiveId, id).toBeDefined();
      const entry = archiveById(event?.archiveId ?? "");
      expect(entry?.unlocks.eventIds ?? [], id).toContain(id);
    }
  });

  it("rewrites the register defects out of the fixed bodies", () => {
    const metaCopy = [
      "The player must re-issue",
      "Re-issue mass vaccination from the response controls",
    ];
    for (const id of ["vaccine-safety-shock", "vaccine-retrial-offer"]) {
      const body = byId.get(id)?.body ?? "";
      for (const copy of metaCopy) expect(body.includes(copy), id).toBe(false);
    }
  });
});
