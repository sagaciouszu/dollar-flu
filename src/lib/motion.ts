/**
 * What an animated surface does this frame. Reduced motion never means
 * "lose the state change": a pending camera target is snapped into place
 * instead of eased, and an idle survey turn simply stops.
 */
export function globeTurn(
  reducedMotion: boolean,
  hasTarget: boolean,
): "idle" | "ease" | "snap" | "still" {
  if (reducedMotion) return hasTarget ? "snap" : "still";
  return hasTarget ? "ease" : "idle";
}
