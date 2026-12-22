import { eventKey } from "@/lib/event-key";
import type { ThreadState } from "@/lib/threads";
import { defaultHour, HOURS_PER_DAY, hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";

/**
 * The session tape's model: one mark per event, decision and echo, the arcs
 * that tie an echo back to the decision that opened it, and the read head.
 * Pure data and pure functions over store state - the tape is the run's shape,
 * never a second copy of the queue.
 */

export type TapePipKind = "event" | "decision" | "echo";
export type TapePipState = "past" | "open" | "future";

/** The resolution fields the tape reads; the store's Resolution fits it. */
export interface TapeResolution {
  kind: "order" | "hold";
  eventId: string;
  day: number;
  label: string;
}

export interface TapePip {
  id: string;
  kind: TapePipKind;
  state: TapePipState;
  day: number;
  hour: number;
  label: string;
  /** Event key this pip opens, when it has a file. */
  fileKey: string | null;
  /** Decision pip an echo points back to. */
  arcTo: string | null;
  precluded: boolean;
  /** The choice that closed a precluded echo, or the branch that scheduled it. */
  cause: string | null;
  /** Position along the tape, 0-100. */
  position: number;
}

export interface TapeArc {
  id: string;
  from: string;
  to: string;
  fromDay: number;
  toDay: number;
  fromPosition: number;
  toPosition: number;
  precluded: boolean;
  future: boolean;
}

export interface TapeHead {
  day: number;
  hour: number;
  position: number;
  pipId: string | null;
  /** The head's word: reading an open file, or the live edge with none. */
  word: "READ" | "NOW";
  label: string;
}

export interface TapeQueueItem {
  key: string;
  day: number;
  hour: number;
  title: string;
  severity: EventRecord["severity"];
}

/** The arrival queue folded into the tape: how many wait and which is next. */
export interface TapeQueue {
  pending: number;
  next: TapeQueueItem | null;
}

export interface SessionTapeModel {
  pips: TapePip[];
  arcs: TapeArc[];
  head: TapeHead;
  next: TapePip | null;
  openEchoes: number;
  horizon: number;
  queue: TapeQueue;
}

export interface SessionTapeInput {
  events: readonly EventRecord[];
  resolutions: readonly TapeResolution[];
  threads: ThreadState;
  /** The arrival queue, oldest first: the tape owns what is pending. */
  queue: readonly EventRecord[];
  day: number;
  engineDay: number;
  horizon: number;
  openEventKey: string | null;
}

const KIND_ORDER: Record<TapePipKind, number> = { event: 0, decision: 1, echo: 2 };

const positionOf = (day: number, hour: number, horizon: number): number => {
  if (horizon <= 0) return 0;
  return Math.max(0, Math.min(100, ((day + hour / HOURS_PER_DAY) / horizon) * 100));
};

export function buildSessionTape(input: SessionTapeInput): SessionTapeModel {
  const { events, resolutions, threads, queue, day, engineDay, horizon, openEventKey } = input;

  const eventByRawId = new Map<string, EventRecord>();
  for (const event of events) {
    if (!eventByRawId.has(event.id)) eventByRawId.set(event.id, event);
  }

  const pips: TapePip[] = [];
  const sourceOf = new Map<string, string>();
  const counts = new Map<string, number>();
  const unique = (base: string): string => {
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return count === 1 ? base : `${base}~${count}`;
  };

  for (const event of events) {
    const key = eventKey(event);
    pips.push({
      id: unique(`event-${key}-${event.day}`),
      kind: "event",
      state: "past",
      day: event.day,
      hour: hourOf(event),
      label: event.title,
      fileKey: key,
      arcTo: null,
      precluded: false,
      cause: null,
      position: 0,
    });
  }

  for (const resolution of resolutions) {
    const id = unique(`decision-${resolution.eventId}-${resolution.day}`);
    const source = eventByRawId.get(resolution.eventId);
    sourceOf.set(id, resolution.eventId);
    pips.push({
      id,
      kind: "decision",
      state: "past",
      day: resolution.day,
      hour: source ? hourOf(source) : defaultHour(resolution.eventId),
      label: resolution.label,
      fileKey: source ? eventKey(source) : null,
      arcTo: null,
      precluded: false,
      cause: resolution.kind === "hold" ? "Held" : null,
      position: 0,
    });
  }

  const flagById = new Map(threads.flags.map((flag) => [flag.id, flag]));
  const decisionFor = (flagId: string): TapePip | null => {
    const flag = flagById.get(flagId);
    if (!flag) return null;
    const exact = pips.find(
      (pip) => pip.kind === "decision" && sourceOf.get(pip.id) === flag.sourceEventId,
    );
    if (exact) return exact;
    const before = pips.filter((pip) => pip.kind === "decision" && pip.day <= flag.day);
    return before[before.length - 1] ?? null;
  };

  for (const entry of threads.scheduled) {
    const target = decisionFor(entry.flagId);
    pips.push({
      id: unique(`echo-${entry.id}`),
      kind: "echo",
      state: "future",
      day: entry.dueDay,
      hour: hourOf(entry),
      label: entry.title,
      fileKey: target?.fileKey ?? null,
      arcTo: target?.id ?? null,
      precluded: false,
      cause: flagById.get(entry.flagId)?.label ?? null,
      position: 0,
    });
  }

  for (const entry of threads.closures) {
    const target = decisionFor(entry.flagId);
    pips.push({
      id: unique(`echo-closed-${entry.id}`),
      kind: "echo",
      state: "past",
      day: entry.day,
      hour: hourOf(entry),
      // A return that never arrived keeps its title sealed.
      label: "Never arrived",
      fileKey: target?.fileKey ?? null,
      arcTo: target?.id ?? null,
      precluded: true,
      cause: entry.cause ?? flagById.get(entry.flagId)?.label ?? null,
      position: 0,
    });
  }

  pips.sort(
    (a, b) =>
      a.day - b.day ||
      a.hour - b.hour ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      a.id.localeCompare(b.id),
  );
  for (const pip of pips) pip.position = positionOf(pip.day, pip.hour, horizon);

  const reachable =
    openEventKey === null
      ? []
      : pips.filter((pip) => pip.fileKey === openEventKey && pip.day <= engineDay);
  const openPip = reachable.find((pip) => pip.kind === "event") ?? reachable[0] ?? null;

  for (const pip of pips) {
    pip.state = pip.day > engineDay ? "future" : pip === openPip ? "open" : "past";
    if (pip.state === "future" && pip.kind !== "decision") {
      // The tape shows that something is scheduled, never what: a future
      // pip keeps its hour and kind and loses its title and cause.
      pip.label = pip.kind === "echo" ? "Scheduled return" : "Scheduled transmission";
      pip.cause = null;
    }
  }

  const headDay = openPip ? openPip.day : day;
  const head: TapeHead = {
    day: headDay,
    hour: openPip?.hour ?? 0,
    position: positionOf(headDay, openPip?.hour ?? 0, horizon),
    pipId: openPip?.id ?? null,
    word: openPip ? "READ" : "NOW",
    label: openPip?.label ?? "Live watch",
  };

  const byId = new Map(pips.map((pip) => [pip.id, pip]));
  const arcs: TapeArc[] = [];
  for (const pip of pips) {
    if (pip.kind !== "echo" || pip.arcTo === null) continue;
    const target = byId.get(pip.arcTo);
    if (!target) continue;
    arcs.push({
      id: `arc-${pip.id}`,
      from: pip.id,
      to: target.id,
      fromDay: pip.day,
      toDay: target.day,
      fromPosition: pip.position,
      toPosition: target.position,
      precluded: pip.precluded,
      future: pip.state === "future",
    });
  }

  const nextArrival = queue[0];
  return {
    pips,
    arcs,
    head,
    next:
      pips.find((pip) => pip.day > headDay || (pip.day === headDay && pip.hour > head.hour)) ??
      null,
    openEchoes: threads.scheduled.length,
    horizon,
    queue: {
      pending: queue.length,
      next: nextArrival
        ? {
            key: eventKey(nextArrival),
            day: nextArrival.day,
            hour: hourOf(nextArrival),
            title: nextArrival.title,
            severity: nextArrival.severity,
          }
        : null,
    },
  };
}
