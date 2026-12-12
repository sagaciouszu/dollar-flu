import type { DirectiveId, EventSeverity, Level, PatchId } from "@/sim/types";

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
}

export interface ThreadState {
  flags: ChoiceFlag[];
  scheduled: ScheduledTransmission[];
}

export const EMPTY_THREADS: ThreadState = { flags: [], scheduled: [] };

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
  return { flags, scheduled };
}

/** Flags still in force on `day`: permanent ones, and counted ones before expiry. */
export function activeFlags(state: ThreadState, day: number): ChoiceFlag[] {
  return state.flags.filter((flag) => flag.expiresDay === null || flag.expiresDay > day);
}

export function hasFlag(state: ThreadState, day: number, flagId: string): boolean {
  return activeFlags(state, day).some((flag) => flag.id === flagId);
}

/**
 * Transmissions due exactly on `day` whose gates hold, in id order so a day's
 * follow-ups read the same on every run.
 */
export function dueTransmissions(state: ThreadState, day: number): ScheduledTransmission[] {
  const active = new Set(activeFlags(state, day).map((flag) => flag.id));
  return state.scheduled
    .filter((entry) => entry.dueDay === day)
    .filter((entry) => entry.requiresFlag === undefined || active.has(entry.requiresFlag))
    .filter((entry) => entry.excludesFlag === undefined || !active.has(entry.excludesFlag))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
