import type { Poi } from "@/data/pois";
import type { EventSeverity } from "@/sim/types";

export type MarkerShape = "circle" | "square" | "diamond" | "triangle" | "cross";

/** One shape per POI kind, shared by the map and its legend. */
export const POI_SHAPE: Record<Poi["kind"], MarkerShape> = {
  airport: "triangle",
  hub: "square",
  hospital: "cross",
  vault: "circle",
};

/** One colour per POI kind, shared by the map and its legend. */
export const POI_COLOR: Record<Poi["kind"], string> = {
  airport: "#47e6dc",
  hub: "#f4ffff",
  hospital: "#8cc83c",
  vault: "#ffdb00",
};

/** One shape per event severity, shared by the map pins and its legend. */
export const SEVERITY_SHAPE: Record<EventSeverity, MarkerShape> = {
  info: "circle",
  warning: "diamond",
  danger: "triangle",
  success: "square",
};

/** One colour per event severity, shared by the map pins and its legend. */
export const SEVERITY_COLOR: Record<EventSeverity, string> = {
  info: "#47e6dc",
  warning: "#ffdb00",
  danger: "#ff3300",
  success: "#8cc83c",
};

function polygon(sides: number, radius: number, rotation = 0): [number, number][] {
  return Array.from({ length: sides }, (_, i) => {
    const angle = rotation + (Math.PI * 2 * i) / sides;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as [number, number];
  });
}

/** Vertices for each marker shape, so state reads as shape as well as colour. */
export function shapePoints(shape: MarkerShape, size: number): [number, number][] {
  switch (shape) {
    case "circle":
      return polygon(12, size * 0.55);
    case "square":
      return polygon(4, size * 0.68, Math.PI / 4);
    case "diamond":
      return polygon(4, size * 0.72, -Math.PI / 2);
    case "triangle":
      return polygon(3, size * 0.65, -Math.PI / 2);
    case "cross": {
      const t = size * 0.18;
      return [
        [-t, -size * 0.55],
        [t, -size * 0.55],
        [t, -t],
        [size * 0.55, -t],
        [size * 0.55, t],
        [t, t],
        [t, size * 0.55],
        [-t, size * 0.55],
        [-t, t],
        [-size * 0.55, t],
        [-size * 0.55, -t],
        [-t, -t],
      ];
    }
  }
}
