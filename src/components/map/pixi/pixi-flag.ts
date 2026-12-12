/**
 * Whether the experimental Pixi map field is on. It needs an explicit opt-in
 * (?renderer=pixi) and a real WebGL context, so tests and older machines keep
 * the SVG map. Kept in its own module so checking it never pulls in Pixi.
 */
export function pixiEnabled(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("renderer") !== "pixi") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
