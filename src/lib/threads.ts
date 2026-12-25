import { defaultHour } from "@/sim/time";
import type {
  DirectiveId,
  EventRecord,
  EventSeverity,
  EventStat,
  Level,
  PatchId,
} from "@/sim/types";

/**
 * The persistent consequences of a command decision: flags record what the
 * player chose, and scheduled transmissions bring the choice back later as a
 * follow-up. Pure data and pure functions - no engine state, no RNG draws, no
 * share-code fields - so a branch survives for the rest of a run without
 * touching the simulation or its determinism.
 */

/** How long a choice stays in force: a standing order, or a counted measure. */
export type FlagDuration = { kind: "permanent" } | { kind: "days"; days: number };

/** One decision the player made, kept for the rest of the run. */
export interface ChoiceFlag {
  id: string;
  label: string;
  /** Day the choice was recorded. */
  day: number;
  /** Last day the flag counts, exclusive; null for a standing order. */
  expiresDay: number | null;
  sourceEventId: string;
}

/** Who owes a follow-up's answer, and how long they have to give it. */
export interface FollowUpExpectation {
  owner: string;
  deadlineDays: number;
}

/** A follow-up transmission the branch will deliver on its due day. */
export interface ScheduledTransmission {
  id: string;
  dueDay: number;
  flagId: string;
  title: string;
  body: string;
  severity: EventSeverity;
  level: Level;
  patch?: PatchId;
  archiveId?: string;
  actions?: DirectiveId[];
  /** Delivered only while this flag is active. */
  requiresFlag?: string;
  /** Delivered only while this flag is NOT active. */
  excludesFlag?: string;
  /** What the follow-up asks of the player, if it opens a promise. */
  expects?: FollowUpExpectation;
}

/** One obligation a delivered follow-up opened, tracked until settled or renegotiated. */
export interface PromiseRecord {
  id: string;
  flagId: string;
  title: string;
  owner: string;
  openedDay: number;
  deadlineDay: number;
  renegotiations: number;
}

/** A follow-up that never arrived because its gate failed, kept so the player sees why. */
export interface ClosedTransmission {
  id: string;
  title: string;
  flagId: string;
  /** The choice that closed it, as the player read it; absent when unresolved. */
  cause?: string;
  day: number;
}

/** One follow-up that arrived: what the echo names as its promise, door and record. */
export interface ReturnRecord {
  /** The transmission id, which is also the delivered event's suffix. */
  id: string;
  day: number;
  title: string;
  /** The branch flag the follow-up belongs to: the record it made. */
  flagId: string;
  /** The promise opened by this return, if a slot was free. */
  promiseId?: string;
  /** The flag that gated delivery, and whether it held the door open or shut. */
  door?: { flagId: string; state: "held" | "closed" };
}

export interface ThreadState {
  flags: ChoiceFlag[];
  scheduled: ScheduledTransmission[];
  /** Follow-up ids already delivered this run; a second day step cannot repeat one. */
  delivered: string[];
  /** The follow-ups resolved undelivered, with the choice that closed each one. */
  closures: ClosedTransmission[];
  /** Open obligations from delivered follow-ups; capped at MAX_ACTIVE_PROMISES. */
  promises: PromiseRecord[];
  /** Delivered follow-ups, kept so the echo can name its promise, door and record. */
  returns: ReturnRecord[];
}

export const EMPTY_THREADS: ThreadState = {
  flags: [],
  scheduled: [],
  delivered: [],
  closures: [],
  promises: [],
  returns: [],
};

export const MAX_ACTIVE_PROMISES = 3;
export const RENEGOTIATION_DAYS = 7;
export const MAX_RENEGOTIATIONS = 2;

/**
 * A follow-up as a branch definition writes it: either an offset from the day
 * of the choice (`afterDays`) or an absolute day (`dueDay`). recordChoice
 * resolves both to the absolute dueDay stored in the thread.
 */
export type FollowUpInput = Omit<ScheduledTransmission, "flagId" | "dueDay"> &
  ({ afterDays: number } | { dueDay: number });

export interface ChoiceInput {
  flagId: string;
  label: string;
  day: number;
  duration: FlagDuration;
  sourceEventId: string;
  followUps?: FollowUpInput[];
}

/**
 * Record a decision: set (or refresh) its flag and schedule its follow-ups.
 * Flags are unique by id - recording an existing flag replaces its expiry and
 * label rather than duplicating it - and scheduled transmissions are keyed by
 * id the same way, so re-recording a branch moves its follow-ups instead of
 * stacking them.
 */
export function recordChoice(state: ThreadState, choice: ChoiceInput): ThreadState {
  const expiresDay =
    choice.duration.kind === "permanent" ? null : choice.day + choice.duration.days;
  const flag: ChoiceFlag = {
    id: choice.flagId,
    label: choice.label,
    day: choice.day,
    expiresDay,
    sourceEventId: choice.sourceEventId,
  };
  const flags = [...state.flags.filter((entry) => entry.id !== flag.id), flag];
  const scheduled = [...state.scheduled];
  for (const followUp of choice.followUps ?? []) {
    const { afterDays, dueDay, ...rest } = followUp as Omit<ScheduledTransmission, "flagId"> & {
      afterDays?: number;
    };
    const next: ScheduledTransmission = {
      ...rest,
      flagId: choice.flagId,
      dueDay: dueDay ?? choice.day + (afterDays ?? 0),
    };
    const index = scheduled.findIndex((entry) => entry.id === next.id);
    if (index === -1) scheduled.push(next);
    else scheduled[index] = next;
  }
  return {
    flags,
    scheduled,
    delivered: state.delivered,
    closures: state.closures,
    promises: state.promises,
    returns: state.returns,
  };
}

/** Follow-up ids resolved without delivery: the closures as an id set. */
export function precludedIds(state: ThreadState): Set<string> {
  return new Set(state.closures.map((entry) => entry.id));
}

/** Flags still in force on `day`: permanent ones, and counted ones before expiry. */
export function activeFlags(state: ThreadState, day: number): ChoiceFlag[] {
  return state.flags.filter((flag) => flag.expiresDay === null || flag.expiresDay > day);
}

export function hasFlag(state: ThreadState, day: number, flagId: string): boolean {
  return activeFlags(state, day).some((flag) => flag.id === flagId);
}

/**
 * A scheduled return whose gate is already closed: it cannot arrive as things
 * stand, so nothing ahead of the run should count it, name it or wait on it.
 */
export function isReturnPrecluded(
  entry: Pick<ScheduledTransmission, "requiresFlag" | "excludesFlag">,
  active: ReadonlySet<string>,
): boolean {
  return (
    (entry.requiresFlag !== undefined && !active.has(entry.requiresFlag)) ||
    (entry.excludesFlag !== undefined && active.has(entry.excludesFlag))
  );
}

/**
 * Transmissions due on or before `day` whose gates hold, in id order so a
 * day's follow-ups read the same on every run. An overdue follow-up is still
 * due: a skipped or reloaded day must not strand it forever.
 */
function dueOnOrBefore(state: ThreadState, day: number): ScheduledTransmission[] {
  const active = new Set(activeFlags(state, day).map((flag) => flag.id));
  return state.scheduled
    .filter((entry) => entry.dueDay <= day)
    .filter((entry) => entry.requiresFlag === undefined || active.has(entry.requiresFlag))
    .filter((entry) => entry.excludesFlag === undefined || !active.has(entry.excludesFlag))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Transmissions due exactly on `day` whose gates hold. */
export function dueTransmissions(state: ThreadState, day: number): ScheduledTransmission[] {
  return dueOnOrBefore(state, day).filter((entry) => entry.dueDay === day);
}

/** One due follow-up as delivered, with the choice and promise it carries. */
export interface DeliveredTransmission {
  transmission: ScheduledTransmission;
  flag?: ChoiceFlag;
  promise?: PromiseRecord;
}

export interface DeliveryResult {
  state: ThreadState;
  delivered: DeliveredTransmission[];
}

/**
 * Deliver every follow-up due on `day`: remove it from the pending list, record
 * its id so a later step cannot deliver it again, and open a promise when it
 * expects an answer and a slot is free. A due follow-up whose gates fail is
 * recorded as precluded instead, so the pending list never promises an echo
 * that cannot arrive. The promise cap is hard: an over-cap obligation still
 * arrives as a transmission, but is not tracked twice.
 */
export function deliverDue(state: ThreadState, day: number): DeliveryResult {
  const resolved = new Set([...state.delivered, ...precludedIds(state)]);
  const due = state.scheduled
    .filter((entry) => entry.dueDay <= day && !resolved.has(entry.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (due.length === 0) return { state, delivered: [] };
  const deliverable = dueOnOrBefore(state, day).filter((entry) => !resolved.has(entry.id));
  const deliverableIds = new Set(deliverable.map((entry) => entry.id));
  const precluded = due
    .filter((entry) => !deliverableIds.has(entry.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const dueIds = new Set(due.map((entry) => entry.id));
  const flags = new Map(state.flags.map((flag) => [flag.id, flag]));
  const active = new Set(activeFlags(state, day).map((flag) => flag.id));
  const promises = [...state.promises];
  const returns = [...state.returns];
  const delivered: DeliveredTransmission[] = [];
  for (const transmission of deliverable) {
    let promise: PromiseRecord | undefined;
    if (transmission.expects !== undefined && promises.length < MAX_ACTIVE_PROMISES) {
      promise = {
        id: transmission.id,
        flagId: transmission.flagId,
        title: transmission.title,
        owner: transmission.expects.owner,
        openedDay: day,
        deadlineDay: day + transmission.expects.deadlineDays,
        renegotiations: 0,
      };
      promises.push(promise);
    }
    const door =
      transmission.requiresFlag !== undefined
        ? { flagId: transmission.requiresFlag, state: "held" as const }
        : transmission.excludesFlag !== undefined
          ? { flagId: transmission.excludesFlag, state: "closed" as const }
          : undefined;
    returns.push({
      id: transmission.id,
      day,
      title: transmission.title,
      flagId: transmission.flagId,
      ...(promise === undefined ? {} : { promiseId: promise.id }),
      ...(door === undefined ? {} : { door }),
    });
    delivered.push({ transmission, flag: flags.get(transmission.flagId), promise });
  }
  return {
    state: {
      flags: state.flags,
      scheduled: state.scheduled.filter((entry) => !dueIds.has(entry.id)),
      delivered: [...state.delivered, ...deliverableIds],
      closures: [
        ...state.closures,
        ...precluded.map((entry) => {
          // The closing flag is the one that failed the gate, not the branch
          // that scheduled the follow-up: an active exclusion, else a missing
          // requirement. Unresolved stays undefined and reads neutral.
          const closing =
            entry.excludesFlag !== undefined && active.has(entry.excludesFlag)
              ? entry.excludesFlag
              : entry.requiresFlag !== undefined && !active.has(entry.requiresFlag)
                ? entry.requiresFlag
                : undefined;
          return {
            id: entry.id,
            title: entry.title,
            flagId: entry.flagId,
            cause: closing === undefined ? undefined : flags.get(closing)?.label,
            day,
          };
        }),
      ],
      promises,
      returns,
    },
    delivered,
  };
}

/**
 * Buy a promise more time: its deadline moves and the count of renegotiations
 * rises, up to MAX_RENEGOTIATIONS. A promise cannot be deferred forever.
 */
export function renegotiatePromise(
  state: ThreadState,
  id: string,
  days = RENEGOTIATION_DAYS,
): ThreadState {
  return {
    ...state,
    promises: state.promises.map((promise) =>
      promise.id === id && promise.renegotiations < MAX_RENEGOTIATIONS
        ? {
            ...promise,
            deadlineDay: promise.deadlineDay + days,
            renegotiations: promise.renegotiations + 1,
          }
        : promise,
    ),
  };
}

/** Close a promise: the obligation is answered or abandoned, freeing its slot. */
export function settlePromise(state: ThreadState, id: string): ThreadState {
  return { ...state, promises: state.promises.filter((promise) => promise.id !== id) };
}

/**
 * A delivered follow-up as a run event: the same prose and severity the branch
 * wrote, marked responsive, attributed to the choice that caused it, and
 * carrying the promise's owner and deadline when one was opened.
 */
export function deliveredEvent(entry: DeliveredTransmission, day: number): EventRecord {
  const { transmission, flag, promise } = entry;
  const stats: EventStat[] = promise
    ? [
        { label: "OWNER", value: promise.owner },
        { label: "DEADLINE", value: `D${promise.deadlineDay}` },
      ]
    : [];
  return {
    id: `thread-${transmission.id}`,
    day,
    hour: defaultHour(transmission.id),
    level: transmission.level,
    ...(transmission.patch === undefined ? {} : { patch: transmission.patch }),
    title: transmission.title,
    body: transmission.body,
    severity: transmission.severity,
    ...(transmission.archiveId === undefined ? {} : { archiveId: transmission.archiveId }),
    ...(transmission.actions === undefined ? {} : { actions: transmission.actions }),
    ...(stats.length === 0 ? {} : { stats }),
    nature: "responsive",
    attribution: flag === undefined ? undefined : `Because you chose: ${flag.label}`,
  };
}

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** FNV-1a over the UTF-16 code units of `input`, as an unsigned 32-bit integer. */
function fnv1a(input: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Stable seed-keyed choice: the same seed and key always pick the same variant,
 * so a branch can offer alternative follow-ups without ever touching
 * Math.random or the engine RNG. Different seeds spread across the list.
 */
export function pickVariant<T>(seed: number, key: string, variants: T[]): T {
  const variant = variants[fnv1a(`${seed}:${key}`) % variants.length];
  if (variant === undefined) throw new Error("pickVariant: no variants");
  return variant;
}

/** One command's branch: the flag it sets, how long it lasts, and its follow-ups. */
export interface BranchDef {
  directiveId: DirectiveId;
  flagId: string;
  label: string;
  duration: FlagDuration;
  followUps: Array<Omit<ScheduledTransmission, "flagId" | "dueDay"> & { afterDays: number }>;
}
