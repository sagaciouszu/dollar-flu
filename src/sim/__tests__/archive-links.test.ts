import { DEFAULT_EVENTS } from "@/sim/events";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";

it("every archive reference points at something that exists", () => {
  const eventIds = new Set(DEFAULT_EVENTS.map((event) => event.id));
  const archiveIds = new Set(ARCHIVE_ENTRIES.map((entry) => entry.id));
  for (const entry of ARCHIVE_ENTRIES) {
    for (const eventId of entry.unlocks?.eventIds ?? []) {
      expect(eventIds.has(eventId), `${entry.id} unlocks ${eventId}`).toBe(true);
    }
    for (const related of entry.related ?? []) {
      expect(archiveIds.has(related), `${entry.id} related ${related}`).toBe(true);
    }
  }
  for (const event of DEFAULT_EVENTS) {
    if (!event.archiveId) continue;
    expect(archiveIds.has(event.archiveId), `${event.id} archiveId ${event.archiveId}`).toBe(true);
  }
});
