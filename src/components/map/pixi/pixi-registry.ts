/**
 * A stage scale safe to draw with. A zero-size frame during a relayout makes
 * the fit scale zero, and dividing a screen size by it yields Infinity: text
 * rasterises to an unbounded canvas and WebGL reports insufficient buffer
 * size. Anything that is not finite and positive is not drawable.
 */
export function drawableScale(scale: number): number {
  return Number.isFinite(scale) && scale > 0 ? scale : 0;
}

/**
 * Drops registry entries whose key is no longer live and destroys their
 * display objects. Without it a map-level change leaves the previous level's
 * shapes and labels drawn under the new ones.
 */
export function pruneStale<T extends { destroy: () => void }>(
  registry: Map<string, T>,
  live: ReadonlySet<string>,
): void {
  for (const [id, entry] of registry) {
    if (live.has(id)) continue;
    entry.destroy();
    registry.delete(id);
  }
}
