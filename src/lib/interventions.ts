import { HORIZON_DAYS } from "@/sim/interventions";
import type { InterventionKind, RunConfig } from "@/sim/types";

const clampDay = (day: number): number => Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));

export function applyIntervention(
  config: RunConfig,
  kind: InterventionKind,
  startDay: number,
  strength: number,
  endDay?: number,
): RunConfig {
  const entry = {
    kind,
    startDay: clampDay(startDay),
    ...(endDay === undefined ? {} : { endDay: clampDay(endDay) }),
    strength: Math.max(0, Math.min(1, strength)),
  };
  const others = config.interventions.filter((existing) => existing.kind !== kind);
  return {
    ...config,
    interventions: [...others, entry].sort((a, b) => a.startDay - b.startDay),
  };
}

export function removeIntervention(config: RunConfig, kind: InterventionKind): RunConfig {
  return {
    ...config,
    interventions: config.interventions.filter((entry) => entry.kind !== kind),
  };
}
