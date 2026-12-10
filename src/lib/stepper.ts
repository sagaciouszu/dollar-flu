import type { EventRecord } from "@/sim/types";

/** Distinct, finite event days in ascending order. */
function eventDays(events: EventRecord[]): number[] {
  return [...new Set(events.map((event) => event.day).filter(Number.isFinite))].sort(
    (a, b) => a - b,
  );
}

/** Earliest event day strictly after `day`, or null when the log holds nothing ahead. */
export function nextEventDay(events: EventRecord[], day: number): number | null {
  return eventDays(events).find((eventDay) => eventDay > day) ?? null;
}

/** Latest event day strictly before `day`, or null when nothing happened before it. */
export function previousEventDay(events: EventRecord[], day: number): number | null {
  const days = eventDays(events);
  for (let index = days.length - 1; index >= 0; index--) {
    if (days[index] < day) return days[index];
  }
  return null;
}
