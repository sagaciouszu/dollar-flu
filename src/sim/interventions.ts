import { FATIGUE_HALF_LIFE_DAYS, MEASURES, MODIFIER_STRENGTHS } from "@/sim/model/measures";
import { DEFAULT_TRUST, resolveTrust, trustUseForKind } from "@/sim/resources";
import { fatigueHalfLife } from "@/sim/severity";
import type { Intervention, InterventionKind, RunConfig } from "@/sim/types";

export const HORIZON_DAYS = 365;

export { FATIGUE_HALF_LIFE_DAYS, MODIFIER_STRENGTHS };

export const ADHERENCE_FLOOR = 0.4;

/**
 * Mask mandates ramp instead of decaying: mask wearing rose while distancing
 * fell (05-civic-response 3.1). Adherence starts at the floor and reaches full
 * in a month, then holds. Placeholder tuning, to be swept with the balance pass.
 */
const MASK_RAMP_DAYS = 30;
const MASK_RAMP_FLOOR = 0.75;

/**
 * Maximum contact reduction a full measure bundle can achieve: the common
 * NPI bundle cut Rt by 77% [67-85] in the evidence, so remaining contacts
 * never fall below 0.22 however many measures are stacked at full strength.
 */
export const BUNDLE_REDUCTION_CAP = 0.78;

export const VACCINE_ARC_CEILING = 0.45;

export const VACCINE_PROVISIONAL_EFFICACY = 0.3;

export { DEFAULT_TRUST };

export const TRUST_SCALE_MIN = 0.6;
export const TRUST_SCALE_MAX = 1.4;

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
  const trustScale =
    TRUST_SCALE_MIN + (TRUST_SCALE_MAX - TRUST_SCALE_MIN) * Math.max(0, Math.min(1, trust));
  const ramp =
    MEASURES[kind]?.adherenceCurve === "ramp"
      ? MASK_RAMP_FLOOR + (1 - MASK_RAMP_FLOOR) * Math.min(1, days / MASK_RAMP_DAYS)
      : 1;
  return Math.min(1, fatigue * ramp * trustScale);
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

const VACCINE_KINDS: ReadonlySet<InterventionKind> = new Set([
  "massVax",
  "ringVax",
  "mandatoryVax",
]);

export function clampVaccineEfficacy(value: number | undefined): number {
  return Math.max(0, Math.min(1, value ?? 1));
}

/** Adherence of one active entry today: the fatigue and trust curve, or 1 when decay is off. */
function entryAdherence(config: RunConfig, day: number, entry: Intervention): number {
  if (config.adherenceDecay === false) return 1;
  return adherence(
    day - entry.startDay,
    entry.kind,
    resolveTrust(config, trustUseForKind(entry.kind)),
    entry,
  );
}

/**
 * Protective share from vaccine kinds, applied to susceptibles instead of
 * contacts. Zero on the default contact channel, where the vaccine stays
 * inside combinedModifier (and under the bundle cap) as it always was.
 * A/B measured: docs/research/design-iteration-numbers.md.
 */
export function vaccineProtection(
  config: RunConfig,
  day: number,
  exclude?: InterventionKind,
): number {
  // Susceptibility is the default: a vaccine that only ever eats into the NPI
  // bundle cap is worth nothing at the cap (measured A/B). "contact" stays
  // selectable for comparison.
  if (config.vaccineChannel === "contact") return 0;
  let remaining = 1;
  for (const entry of activeInterventions(config, day)) {
    if (!VACCINE_KINDS.has(entry.kind) || entry.kind === exclude) continue;
    const strength = Math.max(0, Math.min(1, entry.strength));
    remaining *=
      1 -
      strength *
        entryAdherence(config, day, entry) *
        MODIFIER_STRENGTHS[entry.kind] *
        clampVaccineEfficacy(config.params.vaccineEfficacy);
  }
  return 1 - remaining;
}

export function combinedModifier(
  config: RunConfig,
  day: number,
  exclude?: InterventionKind,
): number {
  let modifier = 1;
  for (const entry of activeInterventions(config, day)) {
    if (entry.kind === exclude) continue;
    // On the susceptibility channel the vaccine protects people, not contacts:
    // it leaves the bundle so the 0.78 cap cannot swallow it.
    if (config.vaccineChannel !== "contact" && VACCINE_KINDS.has(entry.kind)) continue;
    const rawStrength = Math.max(0, Math.min(1, entry.strength));
    const vaccineScale = VACCINE_KINDS.has(entry.kind)
      ? clampVaccineEfficacy(config.params.vaccineEfficacy)
      : 1;
    const strength = rawStrength * vaccineScale;
    const decay = entryAdherence(config, day, entry);
    modifier *= 1 - strength * decay * MODIFIER_STRENGTHS[entry.kind];
  }
  return Math.max(1 - BUNDLE_REDUCTION_CAP, modifier);
}
