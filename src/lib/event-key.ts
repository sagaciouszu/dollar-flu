import type { EventRecord } from "@/sim/types";

/**
 * Identity of one event firing. A repeating event keeps its id across
 * firings, so repeatKey distinguishes them; a non-repeating event's key is
 * just its id.
 */
export function eventKey(event: EventRecord): string {
  return event.repeatKey ?? event.id;
}
