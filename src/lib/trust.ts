export interface TrustBand {
  label: string;
  tone: "success" | "info" | "warning" | "destructive";
  /** Lowest trust that still reads as this band. */
  min: number;
}

/** Public trust in words, not numbers: the player reads a band, not a stat. */
export const TRUST_BANDS: readonly TrustBand[] = [
  { min: 0.75, label: "Firm", tone: "success" },
  { min: 0.5, label: "Steady", tone: "info" },
  { min: 0.25, label: "Wavering", tone: "warning" },
  { min: 0, label: "Brittle", tone: "destructive" },
];

export function trustBand(trust: number): TrustBand {
  return TRUST_BANDS.find((band) => trust >= band.min) ?? TRUST_BANDS[TRUST_BANDS.length - 1];
}
