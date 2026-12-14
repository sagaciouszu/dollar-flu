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

/**
 * Zoom rounded to half steps. A cached texture is sharp only near the scale it
 * was baked at, so static layers re-cache when the bucket changes, not on every
 * wheel notch.
 */
export function zoomBucket(k: number): number {
  return Math.max(1, Math.round(k * 2) / 2);
}

/** Cache texture resolution: enough for the bucket, capped for GPU memory. */
export function cacheResolution(bucket: number): number {
  return Math.min(2, Math.max(1, bucket));
}
