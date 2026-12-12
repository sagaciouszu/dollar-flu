import type { InterventionKind, RunConfig } from "@/sim/types";

/**
 * Shared fallback when a run sets no trust value at all. Calibrated from
 * multi-country polling: pooled median 44% (IQR 27-54), US 17% with a ~10-point
 * emergency rally, so an agency in an outbreak starts below half. See
 * docs/research/trust-calibration.md.
 */
export const DEFAULT_TRUST = 0.35;

/** Which reservoir a measure's adherence reads. */
export type TrustUse = "contact" | "medical";

/** Which trust reservoir a directive's cost is paid from. */
export type TrustTarget = "government" | "publicHealth";

/**
 * The run's depletable stocks, carried on the run config as optional fields
 * with runtime defaults so old share codes keep decoding: two trust
 * reservoirs (government for contact measures, public health for medical
 * ones), accumulated social strain, and the vaccine-dose stockpile.
 */
export interface Resources {
  /** Trust in government (0-1); scales adherence to contact measures. */
  trustGovernment?: number;
  /** Trust in public-health authorities (0-1); scales medical adherence. */
  trustPublicHealth?: number;
  /** Accumulated social strain from sustained restrictions. */
  strain?: number;
  /**
   * Vaccine doses available for ring/mass vaccination. Defaults to Infinity.
   * Reserved for Plan 3: not yet consumed; will cap mass/ring vaccination.
   */
  vaccineDoses?: number;
}

/**
 * The trust a measure reads: its reservoir first, then the legacy single
 * trust scalar, then DEFAULT_TRUST. A reservoir only overrides the legacy
 * value for its own use, so split configs keep each side independent.
 */
export function resolveTrust(config: RunConfig, use: TrustUse): number {
  const reservoir = use === "contact" ? config.trustGovernment : config.trustPublicHealth;
  return reservoir ?? config.trust ?? DEFAULT_TRUST;
}

/** Medical measures answer to public-health trust; everything else to government trust. */
export function trustUseForKind(kind: InterventionKind): TrustUse {
  return kind === "massVax" || kind === "ringVax" || kind === "isolation" ? "medical" : "contact";
}

/** The reservoir a measure kind's directive cost is paid from. */
export function trustTargetForKind(kind: InterventionKind): TrustTarget {
  return trustUseForKind(kind) === "medical" ? "publicHealth" : "government";
}
