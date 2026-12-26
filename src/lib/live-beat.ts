import { eventKey } from "@/lib/event-key";
import type { ThreadState } from "@/lib/threads";
import { defaultHour, hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";

/**
 * The open file's past, compressed: one line per earlier beat, and only the
 * newest echo kept open with its promise, door and record. Pure data over the
 * run record - the file owns its history, the tape owns the run's shape.
 */

export type BeatKind = "transmission" | "order" | "hold" | "echo" | "precluded";

/** The resolution fields the record reads; the store's Resolution fits it. */
export interface BeatResolution {
  kind: "order" | "hold";
  eventId: string;
  day: number;
  label: string;
  trustTarget?: "government" | "publicHealth";
}

export interface EchoSlip {
  label: "PROMISE" | "DOOR" | "RECORD" | "PRECLUDED";
  value: string;
  struck?: boolean;
}

export interface BeatEntry {
  id: string;
  day: number;
  hour: number;
  kind: BeatKind;
  title: string;
  /** The one figure a record line carries. */
  figure: string;
  /** Event key this line opens, when it has a file. */
  openKey: string | null;
  /** Only the newest echo is expanded. */
  expanded: boolean;
  slips?: EchoSlip[];
}

export interface FileRecordModel {
  entries: BeatEntry[];
  /** Entries the record holds in total, before the display cap. */
  total: number;
  /** Older entries left to the tape and the rail. */
  hidden: number;
  newestEchoId: string | null;
}

export interface FileRecordInput {
  events: readonly EventRecord[];
  resolutions: readonly BeatResolution[];
  threads: ThreadState;
  day: number;
  openEventKey: string | null;
  limit?: number;
}

const KIND_ORDER: Record<BeatKind, number> = {
  transmission: 0,
  order: 1,
  hold: 1,
  echo: 2,
  precluded: 3,
};

const flagLabel = (threads: ThreadState, flagId?: string): string =>
  (flagId === undefined ? undefined : threads.flags.find((flag) => flag.id === flagId)?.label) ??
  "No record";

const flagSpan = (threads: ThreadState, flagId?: string): string => {
  const flag =
    flagId === undefined ? undefined : threads.flags.find((entry) => entry.id === flagId);
  if (!flag) return "no span";
  return flag.expiresDay === null ? "permanent" : `to D${flag.expiresDay}`;
};

export const returnSlips = (threads: ThreadState, id: string): EchoSlip[] => {
  const entry = threads.returns.find((item) => item.id === id);
  if (!entry) return [];
  const promise =
    threads.promises.find((item) => item.id === entry.promiseId) ??
    threads.promises.find((item) => item.id === entry.id);
  const precluded = threads.closures
    .filter((item) => item.flagId === entry.flagId)
    .sort((a, b) => b.day - a.day)[0];
  return [
    {
      label: "PROMISE",
      value: promise
        ? `${promise.title} · open · due D${promise.deadlineDay}`
        : "None open · settled",
    },
    {
      label: "DOOR",
      value:
        entry.door === undefined
          ? "No gate · delivered direct"
          : `${flagLabel(threads, entry.door.flagId)} · ${entry.door.state}`,
    },
    {
      label: "RECORD",
      value: `${flagLabel(threads, entry.flagId)} · ${flagSpan(threads, entry.flagId)}`,
    },
    ...(precluded
      ? [
          {
            label: "PRECLUDED" as const,
            value: `never arrived · ${precluded.cause ?? "no cause"}`,
            struck: true,
          },
        ]
      : []),
  ];
};

const closureSlips = (threads: ThreadState, flagId: string, cause?: string): EchoSlip[] => [
  { label: "PROMISE", value: "None · the follow-up never arrived" },
  { label: "DOOR", value: `${cause ?? "Unresolved"} · closed` },
  { label: "RECORD", value: `${flagLabel(threads, flagId)} · ${flagSpan(threads, flagId)}` },
  // The title of a return that never arrived stays sealed: the strike is the record.
  { label: "PRECLUDED", value: "never arrived", struck: true },
];

export function buildFileRecord(input: FileRecordInput): FileRecordModel {
  const { events, resolutions, threads, day, openEventKey, limit = 10 } = input;
  const candidates: BeatEntry[] = [];
  const eventByRawId = new Map(events.map((event) => [event.id, event]));

  for (const event of events) {
    const key = eventKey(event);
    if (event.day > day || key === openEventKey) continue;
    candidates.push({
      id: `event-${key}-${event.day}`,
      day: event.day,
      hour: hourOf(event),
      kind: "transmission",
      title: event.title,
      figure: `LVL ${event.level}`,
      openKey: key,
      expanded: false,
    });
  }

  for (const resolution of resolutions) {
    const source = eventByRawId.get(resolution.eventId);
    candidates.push({
      id: `decision-${resolution.eventId}-${resolution.day}`,
      day: resolution.day,
      hour: source ? hourOf(source) : defaultHour(resolution.eventId),
      kind: resolution.kind,
      title: resolution.label,
      figure:
        resolution.kind === "hold"
          ? "NO ORDER"
          : resolution.trustTarget === "publicHealth"
            ? "MED"
            : "GOV",
      openKey: source ? eventKey(source) : null,
      expanded: false,
    });
  }

  for (const entry of threads.returns) {
    candidates.push({
      id: `echo-${entry.id}`,
      day: entry.day,
      hour: hourOf(entry),
      kind: "echo",
      title: entry.title,
      figure: "RETURNED",
      openKey: `thread-${entry.id}`,
      expanded: false,
      slips: returnSlips(threads, entry.id),
    });
  }

  for (const entry of threads.closures) {
    // A struck follow-up still points at the file that decided it: the flag
    // remembers the event that opened the door, so the line is never dead.
    const flag = threads.flags.find((item) => item.id === entry.flagId);
    const source = flag === undefined ? undefined : eventByRawId.get(flag.sourceEventId);
    candidates.push({
      id: `precluded-${entry.id}`,
      day: entry.day,
      hour: hourOf(entry),
      kind: "precluded",
      title: "Return precluded",
      figure: "STRUCK",
      openKey: source === undefined ? null : eventKey(source),
      expanded: false,
      slips: closureSlips(threads, entry.flagId, entry.cause),
    });
  }

  candidates.sort(
    (a, b) =>
      a.day - b.day ||
      a.hour - b.hour ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      a.id.localeCompare(b.id),
  );

  const newestEcho = [...candidates]
    .reverse()
    .find((entry) => entry.kind === "echo" || entry.kind === "precluded");
  if (newestEcho) newestEcho.expanded = true;

  const tail = candidates.slice(-limit);
  const keep = new Set(tail.map((entry) => entry.id));
  if (newestEcho) keep.add(newestEcho.id);
  const entries = candidates.filter((entry) => keep.has(entry.id));

  return {
    entries,
    total: candidates.length,
    hidden: candidates.length - entries.length,
    newestEchoId: newestEcho?.id ?? null,
  };
}

/** What the primary control does next: advance a gated beat, or rewind an ended run. */
export interface NextBeat {
  kind: "advance" | "rewind";
  label: string;
  disabled: boolean;
}

export interface NextBeatInput {
  /** The run has ended; the control becomes Rewind. */
  ended: boolean;
  openEvent?: { id: string; actions?: readonly string[] } | null;
  resolutions: readonly { eventId: string; day: number }[];
  scheduled: readonly { dueDay: number }[];
  day: number;
  engineDay: number;
}

/**
 * The advance gate and its label. A decision with orders must be stamped
 * (an order or a deliberate hold) before the day can move; until then the
 * control is disabled. Once it is stamped the label names the next beat:
 * the 06:00 sweep, then the next scheduled return, otherwise a plain day.
 */
export function nextBeat({
  ended,
  openEvent,
  resolutions,
  scheduled,
  day,
  engineDay,
}: NextBeatInput): NextBeat {
  if (ended) return { kind: "rewind", label: "Rewind", disabled: false };
  const open = openEvent ?? null;
  const resolved = open !== null && resolutions.some((entry) => entry.eventId === open.id);
  const hasOrders = (open?.actions?.length ?? 0) > 0;
  if (open !== null && hasOrders && !resolved) {
    return { kind: "advance", label: "Advance", disabled: true };
  }
  const lastDecision = resolutions[resolutions.length - 1];
  if (lastDecision !== undefined && engineDay <= lastDecision.day) {
    return {
      kind: "advance",
      label: `Advance · sweep D${lastDecision.day + 1}`,
      disabled: false,
    };
  }
  const due = scheduled
    .map((entry) => entry.dueDay)
    .filter((dueDay) => dueDay > day)
    .sort((a, b) => a - b)[0];
  if (due !== undefined) {
    return { kind: "advance", label: `Advance · D${due}`, disabled: false };
  }
  return { kind: "advance", label: "Advance day", disabled: false };
}
