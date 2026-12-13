import type { EventRecord, EventSeverity, PatchId } from "@/sim/types";

export interface EventArc {
  /** The patch the outbreak started in: the arc's source. */
  from: PatchId;
  /** The patch the open event sits on: the arc's target. */
  to: PatchId;
  severity: EventSeverity;
}

/**
 * The one causal arc for the open event: from the outbreak's origin patch to
 * the patch the transmission sits on. An aggregate event has no place, so it
 * gets no arc.
 */
export function eventArcFor(event: EventRecord | null, origin: PatchId): EventArc | null {
  if (!event?.patch) return null;
  return { from: origin, to: event.patch, severity: event.severity };
}
