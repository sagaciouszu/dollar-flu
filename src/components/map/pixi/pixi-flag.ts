/**
 * Which map renderer runs. Pixi is the default wherever WebGL exists; the
 * SVG engine stays as the fallback for machines and tests without it, and
 * ?renderer=svg forces it. ?renderer=pixi still works explicitly.
 *
 * The WebGL probe runs once: a per-render probe would create a detached
 * context each time and could evict the live map's context at the browser
 * limit. Only the query-string override is re-read per call.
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
  const choice = new URLSearchParams(window.location.search).get("renderer");
  if (choice === "svg") return false;
  return hasWebgl();
}
