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

interface MarkerGlyphProps {
  shape: MarkerShape;
  color: string;
  /** Half-extent in the local coordinate system. */
  size?: number;
  className?: string;
}

/** A single marker glyph centered on (0, 0), for use inside an SVG. */
export function MarkerGlyph({ shape, color, size = 5, className }: MarkerGlyphProps) {
  const common = {
    fill: color,
    stroke: "#202226",
    strokeWidth: 0.8,
    // The glyph shrinks with 1/zoom while this outline stays hairline-thin.
    vectorEffect: "non-scaling-stroke" as const,
    className,
  };
  switch (shape) {
    case "circle":
      return <circle r={size * 0.55} {...common} />;
    case "square":
      return <rect x={-size * 0.5} y={-size * 0.5} width={size} height={size} {...common} />;
    case "diamond":
      return (
        <path
          d={`M 0 ${-size * 0.72} L ${size * 0.72} 0 L 0 ${size * 0.72} L ${-size * 0.72} 0 Z`}
          {...common}
        />
      );
    case "triangle":
      return (
        <path
          d={`M 0 ${-size * 0.62} L ${size * 0.68} ${size * 0.52} L ${-size * 0.68} ${size * 0.52} Z`}
          {...common}
        />
      );
    case "cross":
      return (
        <g {...common}>
          <rect x={-size * 0.18} y={-size * 0.55} width={size * 0.36} height={size * 1.1} />
          <rect x={-size * 0.55} y={-size * 0.18} width={size * 1.1} height={size * 0.36} />
        </g>
      );
  }
}

/** A standalone glyph for legends, sized in CSS pixels. */
export function MarkerSwatch({
  shape,
  color,
  label,
}: {
  shape: MarkerShape;
  color: string;
  label: string;
}) {
  return (
    <span className="flex items-center gap-1">
      <svg viewBox="-6 -6 12 12" width="10" height="10" aria-hidden="true">
        <MarkerGlyph shape={shape} color={color} />
      </svg>
      {label}
    </span>
  );
}
