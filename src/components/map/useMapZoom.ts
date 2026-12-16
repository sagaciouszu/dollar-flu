import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { clampPan, IDENTITY_ZOOM, panToInclude, type ZoomView, zoomAt } from "@/lib/zoom";
import type { Level } from "@/sim/types";

const FOCUS_MARGIN = 48;
const FOCUS_MS = 240;

interface UseMapZoomOptions {
  level: Level;
  width: number;
  height: number;
}

export interface MapZoom {
  view: ZoomView;
  /**
   * Screen-size compensation for markers and text: 1 divided by the zoom, so
   * glyphs keep their pixel size at any zoom.
   */
  inverse: number;
  zoomBy: (factor: number) => void;
  /** Bring a frame point into the window, easing unless motion is reduced. */
  focus: (point: [number, number]) => void;
  /** Shift the view by a delta in viewBox units; the canvas owns its drag math. */
  panBy: (dx: number, dy: number) => void;
  reset: () => void;
}

/**
 * Zoom and pan for the outbreak map: buttons, the region focus, and the
 * shared view the Pixi field applies. A level change is a new map, so the
 * view resets with it.
 */
export function useMapZoom({ level, width, height }: UseMapZoomOptions): MapZoom {
  const frame: [number, number] = [width, height];
  const [view, setView] = useState<ZoomView>(IDENTITY_ZOOM);
  const animationRef = useRef<number | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const reducedMotion = useReducedMotion();

  const stopFocusAnimation = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  useEffect(() => stopFocusAnimation, [stopFocusAnimation]);

  // A new level is a new map: a leftover zoom window would open it in a corner.
  useEffect(() => {
    void level;
    stopFocusAnimation();
    setView(IDENTITY_ZOOM);
  }, [level, stopFocusAnimation]);

  const inverse = 1 / Math.max(1, view.k);

  const zoomBy = (factor: number) =>
    setView((current) => clampPan(zoomAt(current, factor, [width / 2, height / 2], frame), frame));

  const panBy = (dx: number, dy: number) =>
    setView((current) => clampPan({ ...current, x: current.x + dx, y: current.y + dy }, frame));

  const focus = useCallback(
    (point: [number, number]) => {
      const current = viewRef.current;
      const target = panToInclude(current, point, [width, height], FOCUS_MARGIN);
      if (target.x === current.x && target.y === current.y) return;
      stopFocusAnimation();
      if (reducedMotion || typeof requestAnimationFrame === "undefined") {
        setView(target);
        return;
      }
      const started = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / FOCUS_MS);
        const eased = 1 - (1 - t) ** 3;
        setView({
          k: current.k,
          x: current.x + (target.x - current.x) * eased,
          y: current.y + (target.y - current.y) * eased,
        });
        animationRef.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      animationRef.current = requestAnimationFrame(step);
    },
    [reducedMotion, stopFocusAnimation, width, height],
  );

  return {
    view,
    inverse,
    zoomBy,
    focus,
    panBy,
    reset: () => setView(IDENTITY_ZOOM),
  };
}
