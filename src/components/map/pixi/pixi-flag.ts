/**
 * Which map renderer runs. Pixi is the default wherever WebGL exists; the
 * SVG engine stays as the fallback for machines and tests without it, and
 * ?renderer=svg forces it. ?renderer=pixi still works explicitly.
 */
function hasWebgl(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function pixiEnabled(): boolean {
  if (typeof window === "undefined") return false;
  const choice = new URLSearchParams(window.location.search).get("renderer");
  if (choice === "svg") return false;
  return hasWebgl();
}
