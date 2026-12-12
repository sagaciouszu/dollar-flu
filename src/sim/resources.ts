import type { InterventionKind, RunConfig } from "@/sim/types";

/**
 * Shared fallback when a run sets no trust value at all. Calibrated from
 * multi-country polling: pooled median 44% (IQR 27-54), US 17% with a ~10-point
 * emergency rally, so an agency in an outbreak starts below half. See
 * docs/research/trust-calibration.md.
 */
export const DEFAULT_TRUST = 0.35;

export type TrustUse = "contact" | "medical";

export type TrustTarget = "government" | "publicHealth";

/**
 * The run's depletable stocks, carried on the run config as optional fields
 * with runtime defaults so old share codes keep decoding: two trust
 * reservoirs (government for contact measures, public health for medical
 * ones), accumulated social strain, and the vaccine-dose stockpile.
 */
export interface Resources {
  trustGovernment?: number;
  trustPublicHealth?: number;
  strain?: number;
  vaccineDoses?: number;
}

export function resolveTrust(config: RunConfig, use: TrustUse): number {
  const reservoir = use === "contact" ? config.trustGovernment : config.trustPublicHealth;
  return reservoir ?? config.trust ?? DEFAULT_TRUST;
}

export function trustUseForKind(kind: InterventionKind): TrustUse {
  return kind === "massVax" || kind === "ringVax" || kind === "isolation" ? "medical" : "contact";
}

export function trustTargetForKind(kind: InterventionKind): TrustTarget {
  return trustUseForKind(kind) === "medical" ? "publicHealth" : "government";
}
