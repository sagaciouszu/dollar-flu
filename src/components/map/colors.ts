// Calm amber ramp: hostile red is reserved for danger markers, never prevalence.
const RAMP = ["#26282c", "#3a3428", "#5c4a2a", "#8a5a18", "#a8650f", "#c96a00"];

/** One stop on the sequential ramp, clamped to its ends. */
export function rampColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  return RAMP[Math.round(clamped * (RAMP.length - 1))];
}

/** Sequential ramp for active cases per 100k (log scale, saturating around 10k). */
export function prevalenceColor(per100k: number): string {
  const value = Math.log10(1 + Math.max(0, per100k));
  return rampColor(value / 4);
}
