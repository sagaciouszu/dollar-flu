// One ramp per lens meaning. Orange is reserved for the outbreak itself
// (infection); capacity is hostile red, compliance is teal, vaccine is green.
export type RampId = "amber" | "red" | "teal" | "green" | "yellow";

const RAMPS: Record<RampId, string[]> = {
  amber: ["#26282c", "#3a3428", "#5c4a2a", "#8a5a18", "#a8650f", "#c96a00"],
  red: ["#26282c", "#3a2a2a", "#5c2a2a", "#8a2020", "#b01c1c", "#d92626"],
  teal: ["#26282c", "#243a3a", "#1f5252", "#187070", "#108c8c", "#0aa8a8"],
  green: ["#26282c", "#243a2a", "#1f5235", "#187045", "#108c55", "#0aa866"],
  yellow: ["#26282c", "#3a3628", "#5c522a", "#8a7a18", "#a8960f", "#c9b400"],
};

/** One stop on a sequential ramp, clamped to its ends. Defaults to amber. */
export function rampColor(t: number, ramp: RampId = "amber"): string {
  const stops = RAMPS[ramp];
  const clamped = Math.max(0, Math.min(1, t));
  return stops[Math.round(clamped * (stops.length - 1))];
}

/** Where active cases per 100k sit on the sequential ramp: log scale, saturating at 10k. */
export function prevalenceT(per100k: number): number {
  const value = Math.log10(1 + Math.max(0, per100k));
  return Math.max(0, Math.min(1, value / 4));
}

/** Sequential ramp for active cases per 100k (log scale, saturating around 10k). */
export function prevalenceColor(per100k: number): string {
  return rampColor(prevalenceT(per100k));
}
