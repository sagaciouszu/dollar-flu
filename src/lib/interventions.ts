import { HORIZON_DAYS } from "@/sim/interventions";
import type { InterventionKind, RunConfig, SeverityProfile } from "@/sim/types";

const clampDay = (day: number): number => Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));

/**
 * Replace any same-kind entry with a new one. Severity is inherited from the
 * replaced entry by default (so edits and re-applications keep strain/fatigue
 * and court detectors working); pass a profile to override it, or null to
 * clear it explicitly.
 */
export function applyIntervention(
  config: RunConfig,
  kind: InterventionKind,
  startDay: number,
  strength: number,
  endDay?: number,
  severity?: SeverityProfile | null,
): RunConfig {
  const inherited = config.interventions.find(
    (existing) => existing.kind === kind && existing.severity,
  )?.severity;
  const resolved = severity === undefined ? inherited : severity;
  const entry = {
    kind,
    startDay: clampDay(startDay),
    ...(endDay === undefined ? {} : { endDay: clampDay(endDay) }),
    strength: Math.max(0, Math.min(1, strength)),
    ...(resolved ? { severity: resolved } : {}),
  };
  const others = config.interventions.filter((existing) => existing.kind !== kind);
  return {
    ...config,
    interventions: [...others, entry].sort((a, b) => a.startDay - b.startDay),
  };
}

const TRAVEL_KINDS: ReadonlySet<InterventionKind> = new Set([
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
]);

/**
 * Remove a measure. When a day is supplied, a travel-kind measure that has
 * been running is ended that day (endDay stamped, entry kept) instead of
 * vanishing, so the engine recently-ended logic can observe the lift
 * (travel-rebound). Future-scheduled entries are dropped outright, as are
 * all entries when no day is given.
 */
export function removeIntervention(
  config: RunConfig,
  kind: InterventionKind,
  day?: number,
): RunConfig {
  if (day === undefined || !TRAVEL_KINDS.has(kind)) {
    return {
      ...config,
      interventions: config.interventions.filter((entry) => entry.kind !== kind),
    };
  }
  const endDay = clampDay(day);
  return {
    ...config,
    interventions: config.interventions.flatMap((entry) => {
      if (entry.kind !== kind) return [entry];
      return entry.startDay <= endDay ? [{ ...entry, endDay }] : [];
    }),
  };
}
