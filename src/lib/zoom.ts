export interface ZoomView {
  k: number;
  x: number;
  y: number;
}

export const IDENTITY_ZOOM: ZoomView = { k: 1, x: 0, y: 0 };
export const ZOOM_LIMITS = { min: 1, max: 8 };

/**
 * Zooms about a point in viewBox coordinates while keeping that point fixed on
 * screen. The view maps p to s = k(p - c) + c + x, so holding q fixed after
 * scaling k by f gives x' = f·x + (1 - f)(q - c) - valid after any pan.
 */
export function zoomAt(
  view: ZoomView,
  factor: number,
  center: [number, number],
  frame: [number, number],
  limits = ZOOM_LIMITS,
): ZoomView {
  const k = Math.min(limits.max, Math.max(limits.min, view.k * factor));
  const f = k / view.k;
  return {
    k,
    x: f * view.x + (1 - f) * (center[0] - frame[0] / 2),
    y: f * view.y + (1 - f) * (center[1] - frame[1] / 2),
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

/**
 * Pans the view the shortest distance that puts a frame point inside the
 * window, keeping a margin from the edges. Zoom is untouched, and the result
 * is clamped to the same pan limits as a drag.
 */
export function panToInclude(
  view: ZoomView,
  point: [number, number],
  frame: [number, number],
  margin = 0,
): ZoomView {
  const [sx, sy] = viewToFrame(view, frame, point);
  const mx = Math.min(Math.max(0, margin), frame[0] / 2);
  const my = Math.min(Math.max(0, margin), frame[1] / 2);
  const dx = sx < mx ? mx - sx : sx > frame[0] - mx ? frame[0] - mx - sx : 0;
  const dy = sy < my ? my - sy : sy > frame[1] - my ? frame[1] - my - sy : 0;
  if (dx === 0 && dy === 0) return view;
  return clampPan({ ...view, x: view.x + dx, y: view.y + dy }, frame);
}

export function zoomTransform(view: ZoomView, frame: [number, number]): string {
  const [cx, cy] = [frame[0] / 2, frame[1] / 2];
  return `translate(${view.x} ${view.y}) translate(${cx} ${cy}) scale(${view.k}) translate(${-cx} ${-cy})`;
}

/** The viewBox rectangle the zoomed frame shows, grown by a margin. */
export function visibleFrame(
  view: ZoomView,
  frame: [number, number],
  margin = 0,
): { minX: number; minY: number; maxX: number; maxY: number } {
  const [cx, cy] = [frame[0] / 2, frame[1] / 2];
  const unmapped = (shown: number, centre: number, offset: number) =>
    (shown - centre - offset) / view.k + centre;
  return {
    minX: unmapped(0, cx, view.x) - margin,
    maxX: unmapped(frame[0], cx, view.x) + margin,
    minY: unmapped(0, cy, view.y) - margin,
    maxY: unmapped(frame[1], cy, view.y) + margin,
  };
}

/** The viewBox point a map point lands on after the zoom view is applied. */
export function viewToFrame(
  view: ZoomView,
  frame: [number, number],
  point: [number, number],
): [number, number] {
  const [cx, cy] = [frame[0] / 2, frame[1] / 2];
  return [view.k * (point[0] - cx) + cx + view.x, view.k * (point[1] - cy) + cy + view.y];
}

/** The box an SVG occupies on screen, in CSS pixels. */
export interface ViewBoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Maps a client-space point onto viewBox coordinates, honouring the
 * `preserveAspectRatio="xMidYMid meet"` letterboxing the map uses.
 * Returns null when the element has no laid-out size.
 */
export function viewBoxPoint(
  rect: ViewBoxRect,
  clientX: number,
  clientY: number,
  frame: [number, number],
): [number, number] | null {
  const scale = Math.min(rect.width / frame[0], rect.height / frame[1]);
  if (!scale) return null;
  const offsetX = (rect.width - frame[0] * scale) / 2;
  const offsetY = (rect.height - frame[1] * scale) / 2;
  return [(clientX - rect.left - offsetX) / scale, (clientY - rect.top - offsetY) / scale];
}
