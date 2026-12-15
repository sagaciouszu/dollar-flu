import { HORIZON_DAYS } from "@/sim/interventions";

/** One shift is the whole run: 18:00 to 06:00, one minute per day. */
export const SHIFT_START_MINUTES = 18 * 60;
export const SHIFT_MINUTES = 12 * 60;
export const SHIFT_RELIEF = "06:00";

/** The shift's face for a day: a wall clock between 18:00 and 06:00. */
export function shiftTime(day: number): string {
  const bounded = Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));
  const minutes = (SHIFT_START_MINUTES + bounded) % (24 * 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
