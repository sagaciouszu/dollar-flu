export interface ZoomView {
  k: number;
  x: number;
  y: number;
}

export const IDENTITY_ZOOM: ZoomView = { k: 1, x: 0, y: 0 };
export const ZOOM_LIMITS = { min: 1, max: 8 };

/**
 * Zooms about a point in viewBox coordinates while keeping that point fixed on
 * screen: x' = x + (k - k') * (center - frame/2).
 */
export function zoomAt(
  view: ZoomView,
  factor: number,
  center: [number, number],
  frame: [number, number],
  limits = ZOOM_LIMITS,
): ZoomView {
  const k = Math.min(limits.max, Math.max(limits.min, view.k * factor));
  return {
    k,
    x: view.x + (view.k - k) * (center[0] - frame[0] / 2),
    y: view.y + (view.k - k) * (center[1] - frame[1] / 2),
  };
}

/** Keeps the panned frame overlapping the viewport. */
export function clampPan(view: ZoomView, frame: [number, number]): ZoomView {
  const maxX = ((view.k - 1) * frame[0]) / 2;
  const maxY = ((view.k - 1) * frame[1]) / 2;
  return {
    ...view,
    x: Math.min(maxX, Math.max(-maxX, view.x)),
    y: Math.min(maxY, Math.max(-maxY, view.y)),
  };
}

export function zoomTransform(view: ZoomView, frame: [number, number]): string {
  const [cx, cy] = [frame[0] / 2, frame[1] / 2];
  return `translate(${view.x} ${view.y}) translate(${cx} ${cy}) scale(${view.k}) translate(${-cx} ${-cy})`;
}
