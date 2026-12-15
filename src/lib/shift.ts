import { HORIZON_DAYS } from "@/sim/interventions";
import { clampHour, HOURS_PER_DAY } from "@/sim/time";

/**
 * The shift face compresses the run onto a wall clock: it opens at 18:00, the
 * hour hand takes one step per day and the minute hand one step per hour of
 * the day, so a beat's hour and its day both read on the same face.
 */
export const SHIFT_START_MINUTES = 18 * 60;
export const SHIFT_MINUTES = 12 * 60;
export const SHIFT_RELIEF = "06:00";

const MINUTES_PER_DAY = 60;

/** The shift's face for a day and an hour of that day. */
export function shiftTime(day: number, hour = 0): string {
  const bounded = Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));
  const h = clampHour(hour);
  const minutes =
    (SHIFT_START_MINUTES + bounded * MINUTES_PER_DAY + h) % (HOURS_PER_DAY * MINUTES_PER_DAY);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
