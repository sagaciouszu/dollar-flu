import type { InterventionKind, RunConfig } from "@/sim/types";

export const HORIZON_DAYS = 720;

/**
 * Contact reduction at full strength for each intervention (0 = not a contact
 * measure). Calibrated from the NPI evidence in .research/human-behaviour.md:
 * schools + universities closed cut Rt by 38% [16-54], non-essential business
 * closure 27%, mask efficacy ~40% for wearers with mandates cutting incidence
 * 29-43%, and the common bundle cut Rt by 77% [67-85]. At full strength the
 * measures below multiply to about a 78% reduction, matching that bundle.
 */
export const MODIFIER_STRENGTHS: Record<InterventionKind, number> = {
  isolation: 0.25,
  ringVax: 0.15,
  massVax: 0.35,
  // 38% Rt reduction (schools + universities closed).
  schoolClosure: 0.38,
  // 18% for high-risk businesses, 27% for most non-essential ones.
  workplace: 0.22,
  // ~40% wearer efficacy; mandates cut 8-week incidence 29-43%.
  masking: 0.3,
  travelDomestic: 0,
  travelIntl: 0,
  surge: 0,
  // Mostly narrative: branches, queues and armoured carriers. Kept weak on purpose.
  bankHoliday: 0.08,
  // Confidence only; it has no direct contact effect.
  depositGuarantee: 0,
};

/**
 * Adherence half-life per measure. High-cost distancing measures decay;
 * masks and one-off vaccination hold. Derived from lockdown mobility losing
 * ~30% of its effect per 4 weeks, i.e. a half-life of ~54 days.
 */
export const FATIGUE_HALF_LIFE_DAYS: Partial<Record<InterventionKind, number>> = {
  isolation: 54,
  schoolClosure: 54,
  workplace: 45,
  masking: Number.POSITIVE_INFINITY,
  massVax: Number.POSITIVE_INFINITY,
  ringVax: Number.POSITIVE_INFINITY,
  travelDomestic: 54,
  travelIntl: 54,
  surge: Number.POSITIVE_INFINITY,
  bankHoliday: Number.POSITIVE_INFINITY,
  depositGuarantee: Number.POSITIVE_INFINITY,
};

/** Even a tired population keeps some of a measure's effect. */
export const ADHERENCE_FLOOR = 0.4;
export const DEFAULT_TRUST = 0.5;

/**
 * Fraction of a measure's nominal strength still observed after `daysActive`.
 * Trust scales the whole curve: at 0.5 trust the multiplier is 1, at 0.8 it is
 * 1.24, at 0 it is 0.6 (the research's ~2x stringency-to-compliance slope).
 */
export function adherence(
  daysActive: number,
  kind: InterventionKind,
  trust = DEFAULT_TRUST,
): number {
  const halfLife = FATIGUE_HALF_LIFE_DAYS[kind] ?? 60;
  const days = Math.max(0, daysActive);
  const fatigue = Number.isFinite(halfLife)
    ? ADHERENCE_FLOOR + (1 - ADHERENCE_FLOOR) * 0.5 ** (days / halfLife)
    : 1;
  const trustScale = 0.6 + 0.8 * Math.max(0, Math.min(1, trust));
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

/** Product of all active contact reductions, optionally excluding one intervention. */
export function combinedModifier(
  config: RunConfig,
  day: number,
  exclude?: InterventionKind,
): number {
  let modifier = 1;
  for (const entry of activeInterventions(config, day)) {
    if (entry.kind === exclude) continue;
    const strength = Math.max(0, Math.min(1, entry.strength));
    const decay =
      config.adherenceDecay === false
        ? 1
        : adherence(day - entry.startDay, entry.kind, config.trust ?? DEFAULT_TRUST);
    modifier *= 1 - strength * decay * MODIFIER_STRENGTHS[entry.kind];
  }
  return Math.max(0.05, modifier);
}
