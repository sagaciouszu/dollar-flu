import { type KeyboardEvent, type PointerEvent, useCallback, useRef, useState } from "react";

interface ResizableOptions {
  /** localStorage key; the size survives reloads. */
  storageKey: string;
  initial: number;
  min: number;
  max: number;
}

interface ResizableSize {
  size: number;
  setSize: (size: number) => void;
  handleProps: {
    role: "separator";
    tabIndex: 0;
    "aria-orientation": "vertical" | "horizontal";
    "aria-valuenow": number;
    "aria-valuemin": number;
    "aria-valuemax": number;
    "aria-label": string;
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function storedSize(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    const value = raw === null ? Number.NaN : Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

/**
 * One draggable split size, persisted across reloads. The handle is a real
 * separator: pointer drag, arrow keys, and aria-valuenow for assistive tech.
 * `direction` says which way a larger size moves: "left" for a rail docked on
 * the right (drag left to widen), "up" for a panel below the map.
 */
export function useResizableSize({
  storageKey,
  initial,
  min,
  max,
  direction = "left",
  orientation = "vertical",
  label = "Resize panel",
  step = 16,
}: ResizableOptions & {
  direction?: "left" | "up" | "down";
  orientation?: "vertical" | "horizontal";
  label?: string;
  step?: number;
}): ResizableSize {
  const [size, setSizeState] = useState(() => clamp(storedSize(storageKey, initial), min, max));
  const drag = useRef<{ start: number; size: number } | null>(null);

  const setSize = useCallback(
    (next: number) => {
      const value = clamp(Math.round(next), min, max);
      setSizeState(value);
      try {
        window.localStorage.setItem(storageKey, String(value));
      } catch {
        // storage unavailable: the size still applies for this session
      }
    },
    [storageKey, min, max],
  );

  return {
    size,
    setSize,
    handleProps: {
      role: "separator",
      tabIndex: 0,
      "aria-orientation": orientation,
      "aria-valuenow": size,
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-label": label,
      onPointerDown: (event) => {
        drag.current = { start: direction === "left" ? event.clientX : event.clientY, size };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove: (event) => {
        const current = drag.current;
        if (!current) return;
        const delta =
          direction === "left"
            ? current.start - event.clientX
            : direction === "up"
              ? current.start - event.clientY
              : event.clientY - current.start;
        setSize(current.size + delta);
      },
      onPointerUp: (event) => {
        drag.current = null;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
      },
      onKeyDown: (event) => {
        const grow =
          direction === "left"
            ? event.key === "ArrowLeft"
            : direction === "up"
              ? event.key === "ArrowUp"
              : event.key === "ArrowDown";
        const shrink =
          direction === "left"
            ? event.key === "ArrowRight"
            : direction === "up"
              ? event.key === "ArrowDown"
              : event.key === "ArrowUp";
        if (!grow && !shrink) return;
        event.preventDefault();
        setSize(size + (grow ? step : -step));
      },
    },
  };
}
