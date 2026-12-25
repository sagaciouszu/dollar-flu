import type { Intervention } from "@/sim/types";

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Share of daily life under compulsion, 0-1, combined from the severity
 * profiles in force: how hard each measure presses (restriction), how many
 * people it reaches (coverage) and how it is enforced. Derived, never stored -
 * a share code needs no extra state. The Guard's rungs raise it by construction
 * (restriction and coverage climb with the stage).
 */
export function coercionOf(entries: readonly Intervention[], day: number): number {
  let free = 1;
  for (const entry of entries) {
    if (entry.startDay > day) continue;
    if (entry.endDay !== undefined && day >= entry.endDay) continue;
    const severity = entry.severity;
    if (!severity) continue;
    const press = clamp01(severity.restriction / 5);
    const reach = clamp01(severity.coverage);
    const force = 0.6 + 0.4 * clamp01(severity.enforcement / 3);
    free *= 1 - press * reach * force;
  }
  return 1 - free;
}

/**
 * Weight of the coercion debt on consent. Proposed shape, not a swept number:
 * at the LMB rung alone (coercion 0.9) it takes 0.45 off a trust of 1.
 */
export const CONSENT_COERCION_WEIGHT = 0.5;

/**
 * Consent is the city's acceptance of the desk's authority, not its belief in
 * the desk's competence. Government trust is the base belief; the coercion in
 * force is the debt. The two are read apart on purpose: a trusted occupier can
 * run out of consent while the wards stay empty, and that is the endgame the
 * synthesis asks the verdict to be able to name.
 */
export function consentOf(input: {
  trustGovernment: number;
  entries: readonly Intervention[];
  day: number;
}): number {
  return clamp01(
    input.trustGovernment - CONSENT_COERCION_WEIGHT * coercionOf(input.entries, input.day),
  );
}
