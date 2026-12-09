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

export interface HotspotGlyphProps {
  /** Active cases: the core scales with them (square-root, clamped). */
  active: number;
  /** Hospital load, 0..1+ of capacity: the outer arc is the gauge. */
  pressure: number;
  /** Rt above 1: a triangle sits above the ring. */
  growing: boolean;
  selected?: boolean;
  /** Optional mono value drawn to the right of the ring. */
  label?: string;
}

const PRESSURE_COLOR = { nominal: "#8cc83c", alert: "#ffdb00", critical: "#ff3300" } as const;

const pressureColor = (pressure: number): string =>
  pressure > 1
    ? PRESSURE_COLOR.critical
    : pressure >= 0.8
      ? PRESSURE_COLOR.alert
      : PRESSURE_COLOR.nominal;

/**
 * The SHD hotspot mark: a gauge ring whose arc is hospital pressure, a core
 * sized by active cases, a triangle when the outbreak is growing, and an
 * optional value label. One glyph for the map and its legend.
 */
export function HotspotGlyph({
  active,
  pressure,
  growing,
  selected = false,
  label,
}: HotspotGlyphProps) {
  const color = pressureColor(pressure);
  // Log scale across four orders of magnitude: 1 case is a speck, 10k fills
  // the ring. This is what makes the glyphs grow on the map.
  const core = 2.5 + Math.min(11, Math.log10(Math.max(0, active) + 1) * 3.2);
  const ring = core + 4.5;
  const circumference = 2 * Math.PI * ring;
  const arc = circumference * Math.min(1, Math.max(0.08, pressure));
  return (
    <>
      {growing && <circle r={ring + 1.5} className="hotspot-pulse" fill={color} />}
      <circle r={ring} fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={1} />
      <circle
        r={ring}
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="butt"
        strokeDasharray={`${arc} ${circumference}`}
        transform="rotate(-90)"
      />
      {growing && (
        <path
          d={`M 0 ${-(ring + 2)} L 2.2 ${-(ring + 5.4)} L -2.2 ${-(ring + 5.4)} Z`}
          fill="#ff3300"
        />
      )}
      <circle
        r={core}
        fill={selected ? "#f4ffff" : "#ff7f00"}
        fillOpacity={0.95}
        stroke="#202226"
        strokeWidth={0.8}
      />
      {label && (
        <text
          x={ring + 3}
          y={0}
          dominantBaseline="middle"
          fontSize={8}
          className="font-data"
          fill="#f4ffff"
          opacity={0.82}
        >
          {label}
        </text>
      )}
    </>
  );
}
