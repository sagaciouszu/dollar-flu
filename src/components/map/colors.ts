// Calm amber ramp: hostile red is reserved for danger markers, never prevalence.
const RAMP = ["#26282c", "#3a3428", "#5c4a2a", "#8a5a18", "#a8650f", "#c96a00"];

/** Sequential ramp for active cases per 100k (log scale, saturating around 10k). */
export function prevalenceColor(per100k: number): string {
  const value = Math.log10(1 + Math.max(0, per100k));
  const t = Math.min(1, value / 4);
  return RAMP[Math.round(t * (RAMP.length - 1))];
}
