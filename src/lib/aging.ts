import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { shiftTime } from "@/lib/shift";
import { hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";

/** How long a slip has been on the desk and what the desk has done with it. */
export type SlipDisposition = "UNREAD" | "READ" | "OPEN" | "ESCALATED" | "ISSUED";

export interface Slip {
  key: string;
  event: EventRecord;
  disposition: SlipDisposition;
  receivedDay: number;
  /** The shift face of the received day, HH:MM. */
  received: string;
  ageDays: number;
  /** The age at the head's hour, the tray's own count. */
  ageHours: number;
  windowDays: number | null;
  deadlineDay: number | null;
  remainingDays: number | null;
  /** Share of the response window already spent, 0..1. */
  spent: number;
  overdue: boolean;
  issuedDay: number | null;
}

export interface SlipInput {
  events: readonly EventRecord[];
  resolutions: readonly { eventId: string; day: number }[];
  dossierEvent: string | null;
  openedEvents: ReadonlySet<string>;
  day: number;
  engineDay: number;
  level: number;
  /** The head's hour inside the day; the age reads in hours. */
  hour?: number;
}

/**
 * The aging tray in one read: every slip the run has shown at this level,
 * oldest first, carrying its received time, its age, its response window and
 * its disposition. An unread slip past its window is escalated in place; a
 * resolved slip stays two days as the desk's record of the answer.
 */
export function slipsOf({
  events,
  resolutions,
  dossierEvent,
  openedEvents,
  day,
  engineDay,
  level,
  hour = 0,
}: SlipInput): Slip[] {
  const resolved = new Map(resolutions.map((entry) => [entry.eventId, entry.day]));
  const slips: Slip[] = [];
  for (const event of events) {
    if (event.day > day || event.level > level) continue;
    const key = eventKey(event);
    const issuedDay = resolved.get(event.id) ?? null;
    if (issuedDay !== null && issuedDay < day - 2) continue;
    const window = responseWindow(event.day, event.deadlineDays, engineDay);
    const ageDays = Math.max(0, day - event.day);
    const ageHours = Math.max(0, ageDays * 24 + hour - hourOf(event));
    const overdue = window?.closed === true && issuedDay === null;
    const disposition: SlipDisposition =
      issuedDay !== null
        ? "ISSUED"
        : dossierEvent === key
          ? "OPEN"
          : overdue
            ? "ESCALATED"
            : openedEvents.has(key)
              ? "READ"
              : "UNREAD";
    slips.push({
      key,
      event,
      disposition,
      receivedDay: event.day,
      received: shiftTime(event.day, hourOf(event)),
      ageDays,
      ageHours,
      windowDays: event.deadlineDays ?? null,
      deadlineDay: window?.deadlineDay ?? null,
      remainingDays: window?.remainingDays ?? null,
      spent:
        window === null || event.deadlineDays === undefined || event.deadlineDays <= 0
          ? 0
          : Math.min(1, Math.max(0, ageDays / event.deadlineDays)),
      overdue,
      issuedDay,
    });
  }
  return slips.sort((a, b) => a.receivedDay - b.receivedDay || a.key.localeCompare(b.key));
}

/** The line an escalated slip prints on the tape. */
export function escalationLine(slip: Slip): string {
  return `ESCALATE · WINDOW CLOSED D${slip.deadlineDay ?? slip.receivedDay} · ${slip.event.title.toUpperCase()}`;
}
