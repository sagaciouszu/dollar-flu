import type { EvidenceRef } from "@/sim/model/evidence";
import type { Intervention, SeverityProfile } from "@/sim/types";

export type { SeverityProfile };

/**
 * Provenance for the tuned constants below (the evidence field on the
 * measure registry is per measure; these are the shared severity-formula
 * numbers). Placeholder tuning, not research findings: strain accrues as
 * coverage * (1 + enforcement) * (1 + restriction / 5) per day, and harder
 * restriction (R3+) shortens the adherence-fatigue half-life to 45 days
 * (R3) or 35 days (R4-R5).
 */
export const SEVERITY_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "Task 3 severity/strain tuning (design values, brief-specified)",
  note: "fatigueHalfLife: base for R0-R2, 45 days for R3, 35 days for R4-R5. Reviewed in the 2026-12-10 balance pass and retained as placeholders (docs/research/balance-2026-12-10.md).",
};

/**
 * Daily strain that eases when restrictions come off. Without it the
 * social-licence meter is a one-way ratchet and a concession can never calm
 * the city. Placeholder tuning for the balance pass, not a research finding.
 */
export const STRAIN_DECAY_PER_DAY = 0.25;

/**
 * Daily legitimacy loss at full strain. Placeholder tuning for the balance
 * pass, not a research finding: bad outcomes should erode trust even when the
 * player issues no order, or the civic loop only runs through directives.
 */
export const TRUST_DRIFT_PER_DAY = 0.0015;

/** Daily social strain an entry accrues: coverage * (1 + enforcement) * (1 + restriction / 5). */
export function strainPerDay(entry: Pick<Intervention, "severity">): number {
  const severity = entry.severity;
  if (!severity) return 0;
  const coverage = Math.max(0, severity.coverage);
  return coverage * (1 + severity.enforcement) * (1 + severity.restriction / 5);
}

/**
 * Adherence-fatigue half-life for an entry: the measure's base for R0-R2
 * (and with no profile), 45 days for R3, 35 days for R4-R5. Never lengthens
 * a half-life that is already shorter than the cap.
 */
export const SEVERITY_FATIGUE_HALF_LIFE_R3 = 45;
export const SEVERITY_FATIGUE_HALF_LIFE_R45 = 35;

export function fatigueHalfLife(entry: Pick<Intervention, "severity">, base: number): number {
  const restriction = entry.severity?.restriction ?? 0;
  if (restriction <= 2) return base;
  return Math.min(
    base,
    restriction === 3 ? SEVERITY_FATIGUE_HALF_LIFE_R3 : SEVERITY_FATIGUE_HALF_LIFE_R45,
  );
}
