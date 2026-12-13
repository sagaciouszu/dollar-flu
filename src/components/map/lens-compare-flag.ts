let cached: boolean | null = null;

/**
 * Hold-to-compare is a prototype until a browser check settles it: the query
 * flag ?lensCompare=1 turns it on, and the default stays the one-at-a-time
 * lens strip.
 */
export function lensCompareEnabled(): boolean {
  if (cached !== null) return cached;
  if (typeof window === "undefined") return false;
  cached = new URLSearchParams(window.location.search).get("lensCompare") === "1";
  return cached;
}

/** Tests and the browser check re-read the URL. */
export function resetLensCompareCache(): void {
  cached = null;
}
