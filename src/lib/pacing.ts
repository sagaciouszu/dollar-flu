/**
 * The opening's pacing model: how many authored beats a day may carry, and
 * when the board offers to skip a quiet stretch. Pure functions over numbers,
 * so the event programme, the store and the command bar read one answer.
 */

/** The act-0 window: the opening days the programme reads one beat at a time. */
export const ACT_ZERO_WINDOW = {
  firstDay: 0,
  lastDay: 7,
  beatCap: 1,
  firstDecisionByDay: 3,
} as const;

/** Most authored beats a day may carry once the outbreak is large. */
export const CADENCE_CAP = 3;

/** Below this many days ahead, a jump saves too little to be worth offering. */
export const JUMP_MIN_DAYS = 3;

/** Whether a day sits inside the act-0 opening window. */
export function inActZero(day: number): boolean {
  return Number.isFinite(day) && day >= ACT_ZERO_WINDOW.firstDay && day <= ACT_ZERO_WINDOW.lastDay;
}

/**
 * Authored beats allowed on a day: one plus a logarithmic step per outbreak
 * size, capped at three and floored at one so no day is a dead end. Act 0
 * always reads one beat at a time however large the outbreak already is.
 */
export function cadenceFor(active: number, day: number): number {
  const cases = Number.isNaN(active) ? 0 : Math.max(0, active);
  const scaled = 1 + Math.floor(Math.log10(cases + 10) - 2);
  const capped = Math.min(CADENCE_CAP, Math.max(1, scaled));
  return inActZero(day) ? Math.min(ACT_ZERO_WINDOW.beatCap, capped) : capped;
}

/**
 * Days the advance control may jump: only with nothing queued and a horizon
 * far enough away that stepping day by day would be busywork.
 */
export function horizonJumpDays(input: { queued: number; nextDays: number | null }): number | null {
  if (input.queued > 0) return null;
  if (input.nextDays === null || input.nextDays < JUMP_MIN_DAYS) return null;
  return input.nextDays;
}
