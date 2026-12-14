import { type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import {
  clampPan,
  IDENTITY_ZOOM,
  panToInclude,
  viewBoxPoint,
  type ZoomView,
  zoomAt,
} from "@/lib/zoom";
import type { Level } from "@/sim/types";

const FOCUS_MARGIN = 48;
const FOCUS_MS = 240;

interface UseMapZoomOptions {
  level: Level;
  svgRef: RefObject<SVGSVGElement | null>;
  width: number;
  height: number;
}

export interface MapZoom {
  view: ZoomView;
  /**
   * Screen-size compensation for markers and text: 1 divided by the zoom and
   * by the viewBox fit scale, so glyphs keep their pixel size at any zoom.
   */
  inverse: number;
  zoomBy: (factor: number) => void;
  /** Bring a frame point into the window, easing unless motion is reduced. */
  focus: (point: [number, number]) => void;
  /** Shift the view by a delta in viewBox units; the canvas owns its drag math. */
  panBy: (dx: number, dy: number) => void;
  reset: () => void;
  /** True for the click that ends a drag: callers must ignore it. */
  clickSuppressed: () => boolean;
  pointerHandlers: {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => void;
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => void;
    onPointerUp: (event: PointerEvent<SVGSVGElement>) => void;
    onPointerCancel: () => void;
    onPointerLeave: (event: PointerEvent<SVGSVGElement>) => void;
  };
}

/**
 * Zoom and pan for the outbreak map: wheel zoom about the cursor, drag to pan,
 * buttons for both, and the fit-scale measurement that keeps markers honest.
 * A level change is a new map, so the view resets with it.
 */
export function useMapZoom({ level, svgRef, width, height }: UseMapZoomOptions): MapZoom {
  const frame: [number, number] = [width, height];
  const [view, setView] = useState<ZoomView>(IDENTITY_ZOOM);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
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

  // The SVG is fitted from its viewBox into the panel: markers must divide by
  // that fit scale too, not only by the zoom, to stay screen-sized.
  const [frameSize, setFrameSize] = useState({ width, height });
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height) setFrameSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [svgRef]);

  // React attaches wheel listeners passively at the root, so preventDefault
  // there is ignored; own the listener to stop the page scrolling while zooming.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const handleWheel = (event: WheelEvent) => {
      const point = viewBoxPoint(el.getBoundingClientRect(), event.clientX, event.clientY, [
        width,
        height,
      ]);
      if (!point) return;
      event.preventDefault();
      setView((current) =>
        clampPan(zoomAt(current, event.deltaY < 0 ? 1.2 : 0.8, point, [width, height]), [
          width,
          height,
        ]),
      );
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [svgRef, width, height]);

  const viewScale = Math.min(frameSize.width / width, frameSize.height / height) || 1;
  const inverse = 1 / (Math.max(1, view.k) * viewScale);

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
    clickSuppressed: () => suppressClickRef.current,
    pointerHandlers: {
      onPointerDown: (event) => {
        // Do not capture yet: capturing on pointerdown retargets the
        // pointerup/mouseup/click to the SVG, so a tap on a region would
        // never reach the region's onClick. Capture once it is a drag.
        dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
      },
      onPointerMove: (event) => {
        const drag = dragRef.current;
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 3) return;
        if (!drag.moved) {
          // Capture keeps the drag alive outside the SVG, but the pointer may
          // already be gone (a cancelled touch, a synthetic event): drag anyway.
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // no active pointer to capture - pointermove still works while inside
          }
        }
        drag.moved = true;
        drag.x = event.clientX;
        drag.y = event.clientY;
        const rect = svgRef.current?.getBoundingClientRect();
        const scale = rect ? Math.min(rect.width / width, rect.height / height) || 1 : 1;
        setView((current) =>
          clampPan({ ...current, x: current.x + dx / scale, y: current.y + dy / scale }, frame),
        );
      },
      onPointerUp: (event) => {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // capture was never taken, or the pointer is already gone
        }
        if (dragRef.current?.moved) {
          suppressClickRef.current = true;
          setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        }
        dragRef.current = null;
      },
      onPointerCancel: () => {
        // A cancelled gesture produces no click, so nothing to suppress.
        dragRef.current = null;
      },
      onPointerLeave: (event) => {
        // Leaving the SVG while a button is held must not end the drag: the
        // pressed target can be replaced mid-press (SVG labels re-render) and
        // browsers then fire a leave with no related target. Capture, taken on
        // the first move, keeps the drag alive past the edge.
        if (event.buttons === 0) dragRef.current = null;
      },
    },
  };
}
