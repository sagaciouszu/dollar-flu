import { eventKey } from "@/lib/event-key";
import { hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";

/**
 * Where the player stands in the run, in one read: the live edge, the file the
 * edge would open, and whether the open file (or the head) is behind it. The
 * inbox, the file record and the open file all read this, so they can never
 * disagree about where NOW is.
 */

export interface FileNavInput {
  events: readonly EventRecord[];
  resolutions: readonly { eventId: string }[];
  level: number;
  /** The day the head is standing on. */
  day: number;
  /** The furthest day the run has reached. */
  engineDay: number;
  /** The open file's event key, or null. */
  openKey: string | null;
}

export interface FileNav {
  /** The live edge: never behind the head, even in a hand-built state. */
  liveDay: number;
  /** The newest unread file at the live edge, else the newest file there. */
  currentKey: string | null;
  currentEvent: EventRecord | null;
  /** The head stands behind the live edge. */
  headBehind: boolean;
  /** The open file is not the current one. */
  fileBehind: boolean;
  /** The NOW action has somewhere to go. */
  behind: boolean;
}

/** Newest first: day, then hour, then key, so ties are stable. */
function newestFirst(a: EventRecord, b: EventRecord): number {
  return b.day - a.day || hourOf(b) - hourOf(a) || eventKey(b).localeCompare(eventKey(a));
}

export function fileNavOf({
  events,
  resolutions,
  level,
  day,
  engineDay,
  openKey,
}: FileNavInput): FileNav {
  const liveDay = Math.max(day, engineDay);
  const handled = new Set(resolutions.map((entry) => entry.eventId));
  const known = events.filter((entry) => entry.day <= liveDay && entry.level <= level);
  const newest = [...known].sort(newestFirst);
  const currentEvent = newest.find((entry) => !handled.has(entry.id)) ?? newest[0] ?? null;
  const currentKey = currentEvent === null ? null : eventKey(currentEvent);
  const headBehind = day < liveDay;
  const fileBehind = openKey !== null && openKey !== currentKey;
  return {
    liveDay,
    currentKey,
    currentEvent,
    headBehind,
    fileBehind,
    behind: headBehind || fileBehind,
  };
}
