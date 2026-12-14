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

/**
 * GPU budget for one baked map layer, in bytes of RGBA8 texels. A bake is a
 * full-frame texture, so its resolution is capped by this, not only by zoom.
 */
export const CACHE_GPU_CAP_BYTES = 32 * 1024 * 1024;

/** Bytes a baked layer of these bounds costs at a resolution. */
export function cacheBytes(width: number, height: number, resolution: number): number {
  return width * height * resolution * resolution * 4;
}

/**
 * Texels per viewBox unit for a zoom bucket. The layer is shown at
 * fitScale * bucket * pixelRatio screen pixels per unit, so that is what a
 * sharp bake wants; the result is capped so one layer stays inside
 * CACHE_GPU_CAP_BYTES.
 */
export function cacheResolution(
  bucket: number,
  fitScale: number,
  width: number,
  height: number,
  pixelRatio = 1,
): number {
  const wanted = Math.max(1, bucket * fitScale * pixelRatio);
  const cap = Math.sqrt(CACHE_GPU_CAP_BYTES / Math.max(1, width * height * 4));
  return Math.max(1, Math.min(wanted, cap));
}
