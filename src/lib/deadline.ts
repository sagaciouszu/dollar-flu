export interface ResponseWindow {
  deadlineDay: number;
  remainingDays: number;
  closed: boolean;
}

/** The response window for an event that arrived on arrivalDay, or null when it has no deadline. */
export function responseWindow(
  arrivalDay: number,
  deadlineDays: number | undefined,
  day: number,
): ResponseWindow | null {
  if (deadlineDays === undefined) return null;
  const deadlineDay = arrivalDay + deadlineDays;
  return {
    deadlineDay,
    remainingDays: Math.max(0, deadlineDay - day),
    closed: day > deadlineDay,
  };
}
