import { activeFlags, type ThreadState } from "@/lib/threads";
import { HOURS_PER_DAY, hourOf } from "@/sim/time";
import type { EventRecord, EventSeverity } from "@/sim/types";

/**
 * The watch line's model: the head in absolute hours, the stops ahead, and the
 * words the gate and the ruler print. Pure functions over the run's own state,
 * so the ruler, the gate and the tray read one answer.
 */

export const WATCH_SPANS = [15, 45, 120] as const;
export type WatchSpan = (typeof WATCH_SPANS)[number];
export const DEFAULT_SPAN: WatchSpan = 45;

export type StopKind = "event" | "return" | "horizon";

export interface WatchStop {
  absHour: number;
  kind: StopKind;
  key: string;
  title: string;
  severity?: EventSeverity;
  /** A return stop names the order that promised it. */
  cause?: string;
}

export const absHourOf = (day: number, hour: number): number => day * HOURS_PER_DAY + hour;
export const dayOfHour = (abs: number): number => Math.floor(abs / HOURS_PER_DAY);
export const hourOfAbs = (abs: number): number =>
  ((abs % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
export const stampOf = (abs: number): string =>
  `D${String(dayOfHour(abs)).padStart(3, "0")} · ${String(hourOfAbs(abs)).padStart(2, "0")}:00`;

export interface StopInput {
  events: readonly EventRecord[];
  resolutions: readonly { eventId: string }[];
  threads: ThreadState;
  day: number;
  horizon: number;
}

/** Every hour ahead that will stop the head: unissued transmissions, promised returns, the horizon. */
export function stopsOf({ events, resolutions, threads, day, horizon }: StopInput): WatchStop[] {
  const issued = new Set(resolutions.map((entry) => entry.eventId));
  const stops: WatchStop[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (event.day > horizon) continue;
    if (issued.has(event.id)) continue;
    const key = `event-${event.instanceKey ?? event.id}-${event.day}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stops.push({
      absHour: absHourOf(event.day, hourOf(event)),
      kind: "event",
      key,
      title: event.title,
      severity: event.severity,
    });
  }
  const flags = new Set(activeFlags(threads, day).map((flag) => flag.id));
  for (const entry of threads.scheduled) {
    const precluded =
      (entry.requiresFlag !== undefined && !flags.has(entry.requiresFlag)) ||
      (entry.excludesFlag !== undefined && flags.has(entry.excludesFlag));
    if (precluded) continue;
    stops.push({
      absHour: absHourOf(entry.dueDay, hourOf(entry)),
      kind: "return",
      key: `return-${entry.id}`,
      title: entry.title,
      severity: entry.severity,
      cause: entry.flagId,
    });
  }
  stops.push({
    absHour: horizon * HOURS_PER_DAY,
    kind: "horizon",
    key: "horizon",
    title: "End of the year",
  });
  return stops.sort((a, b) => a.absHour - b.absHour || a.key.localeCompare(b.key));
}

/** The first stop strictly after an hour, or null at the horizon. */
export function nextStop(stops: readonly WatchStop[], from: number): WatchStop | null {
  for (const stop of stops) {
    if (stop.absHour > from) return stop.kind === "horizon" ? null : stop;
  }
  return null;
}

/** The stop at an hour exactly, if one is there. */
export function stopAt(stops: readonly WatchStop[], abs: number): WatchStop | null {
  return stops.find((stop) => stop.absHour === abs && stop.kind !== "horizon") ?? null;
}

export interface AheadStop {
  absHour: number;
  kind: StopKind | "midnight";
  key: string;
  title: string;
  severity?: EventSeverity;
}

/**
 * What stops the head next: the next transmission or promised return inside
 * the day, otherwise the midnight that closes it. The gate and the walk both
 * read this one answer.
 */
export function stopAhead(input: {
  stops: readonly WatchStop[];
  from: number;
  day: number;
  horizon: number;
}): AheadStop | null {
  const { stops, from, day, horizon } = input;
  const midnight = Math.min((day + 1) * HOURS_PER_DAY, horizon * HOURS_PER_DAY);
  const stop = nextStop(stops, from);
  if (stop !== null && stop.absHour <= midnight) {
    return {
      absHour: stop.absHour,
      kind: stop.kind,
      key: stop.key,
      title: stop.title,
      severity: stop.severity,
    };
  }
  if (midnight > from) {
    return { absHour: midnight, kind: "midnight", key: "midnight", title: "Day closes" };
  }
  return null;
}

/** The quiet line a walk prints when it crosses hours with nothing in them. */
export function quietLine(from: number, to: number): string | null {
  if (to - from <= 1) return null;
  const fromDay = dayOfHour(from);
  const toDay = dayOfHour(to);
  const hours = to - from - 1;
  if (fromDay === toDay) {
    return `QUIET D${String(fromDay).padStart(3, "0")} · ${String(hourOfAbs(from) + 1).padStart(2, "0")}:00-${String(hourOfAbs(to) === 0 ? 23 : hourOfAbs(to) - 1).padStart(2, "0")}:59 · ${hours}H · no transmissions`;
  }
  return `QUIET D${String(fromDay).padStart(3, "0")}-D${String(toDay).padStart(3, "0")} · ${toDay - fromDay} DAYS · no transmissions`;
}

/** Whether a day left anything for its report to reconcile. */
export function dayHasActivity(input: {
  day: number;
  events: readonly EventRecord[];
  resolutions: readonly { day: number }[];
  threads: ThreadState;
}): boolean {
  const { day, events, resolutions, threads } = input;
  if (events.some((event) => event.day === day)) return true;
  if (resolutions.some((entry) => entry.day === day)) return true;
  if (threads.returns.some((entry) => entry.day === day)) return true;
  if (threads.promises.some((entry) => entry.deadlineDay === day)) return true;
  return false;
}

/** The working row's visible hour range, kept inside the year. */
export function windowRange(input: {
  anchor: number;
  span: WatchSpan;
  start: number | null;
  horizonHours: number;
}): { start: number; end: number } {
  const width = input.span * HOURS_PER_DAY;
  const maxStart = Math.max(0, input.horizonHours - width);
  const raw = input.start === null ? input.anchor - width / 2 : input.start;
  const start = Math.max(0, Math.min(maxStart, Math.round(raw)));
  return { start, end: start + width };
}
