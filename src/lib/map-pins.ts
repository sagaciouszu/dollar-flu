import type { EventRecord, EventSeverity, PatchId } from "@/sim/types";
import { eventKey } from "./event-key";

/** One filed event as the map shows it: a mark at a patch. */
export interface MapPin {
  /** The filed event's key: stable across repeats. */
  key: string;
  patch: PatchId;
  title: string;
  severity: EventSeverity;
  day: number;
}

/** Every filed event that carries a location, in arrival order. */
export function mapPins(events: readonly EventRecord[]): MapPin[] {
  const pins: MapPin[] = [];
  for (const event of events) {
    if (!event.patch) continue;
    pins.push({
      key: eventKey(event),
      patch: event.patch,
      title: event.title,
      severity: event.severity,
      day: event.day,
    });
  }
  return pins;
}

/** How many pins sit on each patch, for the marks on the map. */
export function pinsByPatch(pins: readonly MapPin[]): Map<PatchId, number> {
  const counts = new Map<PatchId, number>();
  for (const pin of pins) counts.set(pin.patch, (counts.get(pin.patch) ?? 0) + 1);
  return counts;
}

/**
 * The newest pin on each patch, as patch -> event key. The pins come in
 * arrival order, so the last one on a patch wins; a borough button opens it.
 */
export function newestPinByPatch(pins: readonly MapPin[]): Map<PatchId, string> {
  const newest = new Map<PatchId, string>();
  for (const pin of pins) newest.set(pin.patch, pin.key);
  return newest;
}
