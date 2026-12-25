import type { ConditionState } from "@/lib/condition";
import { isReturnPrecluded } from "@/lib/threads";
import { MEASURES } from "@/sim/model/measures";
import type { Intervention } from "@/sim/types";

export interface HorizonItem {
  days: number;
  label: string;
}

interface Scheduled {
  dueDay: number;
  title: string;
  requiresFlag?: string;
  excludesFlag?: string;
}

/**
 * The next thing on the horizon: a projected failure, an expiring measure or a
 * scheduled transmission, whichever comes first. Pure, so the rail, the chip
 * row and the tests all read one answer.
 */
export function nextHorizon(input: {
  day: number;
  interventions: Intervention[];
  scheduled: Scheduled[];
  condition: ConditionState;
  /** Flags in force today: a return whose gate is closed is not ahead. */
  activeFlags: ReadonlySet<string>;
}): HorizonItem | null {
  const { day, interventions, scheduled, condition, activeFlags } = input;
  const items: HorizonItem[] = [];
  if (condition.daysToFailure !== null) {
    items.push({
      days: condition.daysToFailure,
      label: `${condition.cause ?? "CONDITION"} FAILURE`,
    });
  }
  for (const entry of interventions) {
    if (entry.endDay !== undefined && entry.endDay > day) {
      items.push({ days: entry.endDay - day, label: `${MEASURES[entry.kind].label} ENDS` });
    }
  }
  for (const entry of scheduled) {
    if (entry.dueDay <= day) continue;
    // A return whose gate is closed will not arrive: it keeps no place on the
    // horizon, and never hides a real one behind it. It is named by its time,
    // never by its title: the player learns what it is when it arrives.
    if (isReturnPrecluded(entry, activeFlags)) continue;
    items.push({ days: entry.dueDay - day, label: "TRANSMISSION SCHEDULED" });
  }
  items.sort((a, b) => a.days - b.days);
  return items[0] ?? null;
}
