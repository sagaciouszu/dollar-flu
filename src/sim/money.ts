import type { EvidenceRef } from "@/sim/model/evidence";
import type { InterventionKind } from "@/sim/types";

export type CashPressure = "normal" | "hoarding" | "run";

export interface CashPressureInput {
  /** Cumulative US deaths driving cash demand. */
  usDeaths: number;
  /** Resolved government trust (0-1); lower trust reads as higher pressure. */
  trust: number;
  /** Accumulated social strain from sustained restrictions. */
  strain: number;
  /**
   * A deposit guarantee or bank holiday is in force: confidence measures
   * credit the score down (see CASH_RELIEF_CREDIT) rather than erasing the
   * underlying deaths, so a run can ease to hoarding without vanishing.
   */
  relieved?: boolean;
}

/**
 * Provenance for every tuned number in this file. These are placeholders
 * queued for the balance pass, not research findings:
 * - score weights: deaths 0.5, distrust 0.3, strain 0.2 (they sum to 1);
 *   deaths enter as log10(usDeaths + 1) / 6 so 1e6 US deaths saturate the
 *   component, strain saturates at 100.
 * - regime thresholds on the 0-1 score: hoarding at 0.45, run at 0.8.
 * - relief credit: 0.35 subtracted when a guarantee/holiday is active.
 * - fomite constant k (CASH_FOMITE_K): 1e-5 per susceptible per day at
 *   multiplier 1 and pressure factor 1; canon's multiplier of 100 therefore
 *   peaks near a 1e-3 daily fomite probability before the factor scales it.
 */
export const MONEY_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "Task 7 money-pressure tuning (design values, brief-specified)",
  note: "Weights deaths 0.5 / distrust 0.3 / strain 0.2; thresholds hoarding 0.45, run 0.8; relief credit 0.35; fomite k 1e-5. Reviewed in the 2026-12-10 balance pass and retained as placeholders (docs/research/balance-2026-12-10.md).",
};

/** Daily fomite infection probability per susceptible at multiplier/factor 1. */
export const CASH_FOMITE_K = 1e-5;

/** Score thresholds for the regime bands; see MONEY_EVIDENCE. */
export const CASH_PRESSURE_THRESHOLDS = { hoarding: 0.45, run: 0.8 } as const;

/** Score credit a deposit guarantee or bank holiday buys back; see MONEY_EVIDENCE. */
export const CASH_RELIEF_CREDIT = 0.35;

export const DEATHS_WEIGHT = 0.5;
export const DISTRUST_WEIGHT = 0.3;
export const STRAIN_WEIGHT = 0.2;
export const STRAIN_SATURATION = 100;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Whether any active measure is a confidence measure that eases cash pressure. */
export function cashRelieved(kinds: Iterable<InterventionKind>): boolean {
  for (const kind of kinds) {
    if (kind === "depositGuarantee" || kind === "bankHoliday") return true;
  }
  return false;
}

/**
 * Continuous cash-pressure score in [0, 1]: half log-scaled US deaths, plus
 * distrust and strain. Monotone in every input (relief aside), so the regime
 * can only worsen as deaths mount, trust falls, or strain accrues.
 */
export function cashPressureScore(input: CashPressureInput): number {
  const deaths = clamp01(Math.log10(Math.max(0, input.usDeaths) + 1) / 6);
  const distrust = 1 - clamp01(input.trust);
  const strain = clamp01(Math.max(0, input.strain) / STRAIN_SATURATION);
  let score = DEATHS_WEIGHT * deaths + DISTRUST_WEIGHT * distrust + STRAIN_WEIGHT * strain;
  if (input.relieved) score -= CASH_RELIEF_CREDIT;
  return clamp01(score);
}

/** Derived cash regime for a run state; never stored, recomputed from inputs. */
export function cashPressure(input: CashPressureInput): CashPressure {
  const score = cashPressureScore(input);
  if (score >= CASH_PRESSURE_THRESHOLDS.run) return "run";
  if (score >= CASH_PRESSURE_THRESHOLDS.hoarding) return "hoarding";
  return "normal";
}

/**
 * Continuous 0-1 multiplier on the fomite route: the same score that bands
 * the regime, so cash contact grows smoothly with deaths and distrust
 * instead of switching on at a threshold.
 */
export function cashPressureFactor(input: CashPressureInput): number {
  return cashPressureScore(input);
}
