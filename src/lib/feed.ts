import { eventKey } from "@/lib/event-key";
import { directiveById, directiveCost } from "@/sim/directives";
import type { DirectiveId, EventRecord, Level } from "@/sim/types";
import type { DirectiveRecord } from "@/store/sandbox";

/** One row in the event log: a fired event or an issued directive. */
export type FeedEntry = {
  key: string;
  day: number;
  kind: "event" | "directive";
  event?: EventRecord;
  directive?: DirectiveRecord;
};

const KIND_ORDER: Record<FeedEntry["kind"], number> = { event: 0, directive: 1 };

/**
 * What an issued order took from the run, for the log row: trust from its
 * reservoir and the strain it charged. Empty when the order was free.
 */
export function directiveCostLine(directiveId: DirectiveId): string {
  const cost = directiveCost(directiveById(directiveId));
  const parts: string[] = [];
  if (cost.trust !== undefined) {
    const target = (cost.trustTarget ?? "government").toUpperCase();
    parts.push(
      "TRUST " + (cost.trust > 0 ? "-" : "+") + Math.abs(cost.trust).toFixed(2) + " " + target,
    );
  }
  if (cost.strain !== undefined) parts.push("STRAIN " + (cost.strain > 0 ? "+" : "") + cost.strain);
  return parts.join(" // ");
}

/**
 * The event log as one stream, newest first. Events win ties against
 * directives on the same day, and within a kind the most recent firing leads,
 * so the top row is always the latest thing that happened.
 */
export function mergeFeed(events: EventRecord[], directives: DirectiveRecord[]): FeedEntry[] {
  const entries: FeedEntry[] = [
    ...[...events]
      .reverse()
      .map((event): FeedEntry => ({ key: eventKey(event), day: event.day, kind: "event", event })),
    ...[...directives].reverse().map(
      (directive): FeedEntry => ({
        key: directive.key,
        day: directive.day,
        kind: "directive",
        directive,
      }),
    ),
  ];
  return entries.sort((a, b) => b.day - a.day || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}

export interface FeedFilters {
  severity: "all" | "alerts" | "info";
  level: Level | "all";
  topic: string | "all";
}

/**
 * Narrows the merged feed. Severity splits events into alerts (danger,
 * warning) and info (info, success); an issued directive is a response, so it
 * rides with info. Topic only exists on events, so a topic filter drops
 * directives. Level reads whichever record the entry carries.
 */
export function filterFeed(entries: FeedEntry[], filters: FeedFilters): FeedEntry[] {
  return entries.filter((entry) => {
    const level = entry.event?.level ?? entry.directive?.level;
    if (filters.level !== "all" && level !== filters.level) return false;
    if (filters.topic !== "all" && entry.event?.topic !== filters.topic) return false;
    if (filters.severity === "all") return true;
    if (!entry.event) return filters.severity === "info";
    const isInfo = entry.event.severity === "info" || entry.event.severity === "success";
    return filters.severity === "info" ? isInfo : !isInfo;
  });
}
