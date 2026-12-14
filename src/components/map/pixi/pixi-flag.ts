/**
 * Whether this terminal can draw the Pixi field. WebGL is the only capability
 * the map needs; without it MapLayers shows the no-WebGL notice instead.
 *
 * The probe runs once: a per-render probe would create a detached context each
 * time and could evict the live map's context at the browser limit.
 */
let webglSupported: boolean | null = null;

function hasWebgl(): boolean {
  if (webglSupported !== null) return webglSupported;
  try {
    const canvas = document.createElement("canvas");
    webglSupported = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

/** Test seam: forget the detected capability. */
export function resetWebglCache(): void {
  webglSupported = null;
}

export function pixiEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return hasWebgl();
}
