import { FATIGUE_HALF_LIFE_DAYS, MODIFIER_STRENGTHS } from "@/sim/model/measures";
import { DEFAULT_TRUST, resolveTrust, trustUseForKind } from "@/sim/resources";
import { fatigueHalfLife } from "@/sim/severity";
import type { Intervention, InterventionKind, RunConfig } from "@/sim/types";

export const HORIZON_DAYS = 720;

export { FATIGUE_HALF_LIFE_DAYS, MODIFIER_STRENGTHS };

/** Even a tired population keeps some of a measure's effect. */
export const ADHERENCE_FLOOR = 0.4;

/**
 * Maximum contact reduction a full measure bundle can achieve: the common
 * NPI bundle cut Rt by 77% [67-85] in the evidence, so remaining contacts
 * never fall below 0.22 however many measures are stacked at full strength.
 */
export const BUNDLE_REDUCTION_CAP = 0.78;

export { DEFAULT_TRUST };

/** Adherence multiplier bounds across the trust range: at trust 0 and at trust 1. */
export const TRUST_SCALE_MIN = 0.6;
export const TRUST_SCALE_MAX = 1.4;

/**
 * Fraction of a measure's nominal strength still observed after `daysActive`.
 * Trust scales the whole curve: at 0.5 trust the multiplier is 1, at 0.8 it is
 * 1.24, at 0 it is 0.6 (the research's ~2x stringency-to-compliance slope).
 */
export function adherence(
  daysActive: number,
  kind: InterventionKind,
  trust = DEFAULT_TRUST,
  entry?: Pick<Intervention, "severity">,
): number {
  const base = FATIGUE_HALF_LIFE_DAYS[kind] ?? 60;
  const halfLife = entry ? fatigueHalfLife(entry, base) : base;
  const days = Math.max(0, daysActive);
  const fatigue = Number.isFinite(halfLife)
    ? ADHERENCE_FLOOR + (1 - ADHERENCE_FLOOR) * 0.5 ** (days / halfLife)
    : 1;
  // NOTE: MeasureDef.adherenceCurve ("ramp" on masking) is reserved for Plan 3
  // and is intentionally not read here yet; adherence applies the same decay
  // curve to every kind today.
  const trustScale =
    TRUST_SCALE_MIN + (TRUST_SCALE_MAX - TRUST_SCALE_MIN) * Math.max(0, Math.min(1, trust));
  return Math.min(1, fatigue * trustScale);
}

export function activeInterventions(config: RunConfig, day: number) {
  return config.interventions.filter(
    (entry) =>
      entry.startDay <= day &&
      entry.startDay <= HORIZON_DAYS &&
      (entry.endDay === undefined || day < entry.endDay),
  );
}

export function activeKinds(config: RunConfig, day: number): InterventionKind[] {
  return [...new Set(activeInterventions(config, day).map((entry) => entry.kind))];
}

export function activeModifiers(
  config: RunConfig,
  day: number,
): Partial<Record<InterventionKind, number>> {
  const out: Partial<Record<InterventionKind, number>> = {};
  for (const entry of activeInterventions(config, day)) out[entry.kind] = entry.strength;
  return out;
}

/**
 * Product of all active contact reductions, optionally excluding one
 * intervention, clamped at the observed bundle ceiling (see
 * BUNDLE_REDUCTION_CAP): remaining contacts stay at or above 0.22.
 */
export function combinedModifier(
  config: RunConfig,
  day: number,
  exclude?: InterventionKind,
): number {
  let modifier = 1;
  for (const entry of activeInterventions(config, day)) {
    if (entry.kind === exclude) continue;
    const rawStrength = Math.max(0, Math.min(1, entry.strength));
    // NOTE: RunConfig.vaccineDoses is reserved for Plan 3 and is not consumed
    // here yet; it will cap mass/ring vaccination strength when wired up.
    const vaccineScale =
      entry.kind === "massVax" || entry.kind === "ringVax"
        ? Math.max(0, Math.min(1, config.params.vaccineEfficacy ?? 1))
        : 1;
    const strength = rawStrength * vaccineScale;
    const decay =
      config.adherenceDecay === false
        ? 1
        : adherence(
            day - entry.startDay,
            entry.kind,
            resolveTrust(config, trustUseForKind(entry.kind)),
            entry,
          );
    modifier *= 1 - strength * decay * MODIFIER_STRENGTHS[entry.kind];
  }
  return Math.max(1 - BUNDLE_REDUCTION_CAP, modifier);
}
