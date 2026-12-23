import type { EvidenceRef } from "@/sim/model/evidence";

/**
 * Provenance for the one tuned number in this file. It is a placeholder
 * queued for the balance pass, not a research finding:
 * - fomite constant k (CASH_FOMITE_K): 1e-5 per susceptible per day at
 *   multiplier 1; canon's multiplier of 100 therefore peaks near a 1e-3
 *   daily fomite probability.
 *
 * Money is the seed vector, not a pressure gauge: the weighted
 * deaths/distrust/strain score, its hoarding/run thresholds and the relief
 * credit were retired on 2026-12-23. Humans are the primary transit; only a
 * few bills were ever contaminated to get the outbreak going.
 */
export const MONEY_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "Banknote fomite constant (design value, brief-specified)",
  note: "Fomite k 1e-5 per susceptible per day at multiplier 1, the only cash constant left after the 2026-12-23 removal of the weighted pressure score and its thresholds.",
};

/** Daily fomite infection probability per susceptible at multiplier 1. */
export const CASH_FOMITE_K = 1e-5;
