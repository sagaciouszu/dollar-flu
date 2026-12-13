import { Container, Graphics } from "pixi.js";
import {
  type MarkerShape,
  POI_COLOR,
  POI_SHAPE,
  SEVERITY_COLOR,
  SEVERITY_SHAPE,
} from "@/components/map/markers";
import type { MapData } from "@/components/map/useMapData";
import { NYC_POIS } from "@/data/pois";
import { type LoadStatusKind, statusOfLoad } from "@/lib/status";
import type { CashPressure } from "@/sim/money";
import type { Level, PatchId } from "@/sim/types";

export interface PixiMarkersInput {
  container: Container;
  data: MapData;
  level: Level;
  /** viewBox-to-screen scale of the stage, for keeping glyphs a constant screen size. */
  scale: number;
  selected: PatchId | null;
  onSelect?: (id: PatchId) => void;
  /** Opens the milestone's event, the same action the SVG marker carries. */
  onMilestoneSelect?: (id: string) => void;
  /** Milestone that just arrived: its pin carries one pulse ring. */
  pulseMilestone?: string | null;
  /** Money regime: hoarding or a run rings the cash vault. */
  cash?: CashPressure;
}

/** Hex string ("#47e6dc") to the number Pixi's fill styles take. */
export function hexToNumber(hex: string): number {
  return Number.parseInt(hex.replace("#", ""), 16);
}

/** Core radius: log across four orders of magnitude, like the SVG glyph. */
export function hotspotRadius(active: number): number {
  return 3 + Math.min(10, Math.log10(Math.max(0, active) + 1) * 3);
}

export function pressureStep(pressure: number): LoadStatusKind {
  return statusOfLoad(pressure);
}
const PRESSURE_COLOR: Record<LoadStatusKind, number> = {
  nominal: hexToNumber(SEVERITY_COLOR.success),
  alert: hexToNumber(SEVERITY_COLOR.warning),
  critical: hexToNumber(SEVERITY_COLOR.danger),
};
export function pressureColor(pressure: number): number {
  return PRESSURE_COLOR[pressureStep(pressure)];
}
/** Gauge arc from 12 o'clock, clockwise, clamped to a visible minimum. */
export function arcPoints(radius: number, fraction: number, segments = 20): [number, number][] {
  const span = Math.PI * 2 * Math.min(1, Math.max(0.08, fraction));
  const start = -Math.PI / 2;
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = start + (span * i) / segments;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as [number, number];
  });
}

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

/** Trace a closed polygon into a graphics path. */
function trace(g: Graphics, points: [number, number][], dx = 0, dy = 0): void {
  const [first, ...rest] = points;
  if (!first) return;
  g.moveTo(first[0] + dx, first[1] + dy);
  for (const [x, y] of rest) g.lineTo(x + dx, y + dy);
  g.closePath();
}

function glyphAt(at: [number, number], inverse: number): Container {
  const glyph = new Container();
  glyph.position.set(at[0], at[1]);
  glyph.scale.set(inverse);
  return glyph;
}

/**
 * How much a marker says at this scale. On the globe a country is a dot: the
 * hospital gauge is a city-scale fact and would be noise at world distance.
 * One level in, the full glyph returns.
 */
export function markerDetail(level: Level): "icon" | "full" {
  return level === 0 ? "icon" : "full";
}

function drawHotspots(input: PixiMarkersInput, inverse: number): void {
  const detail = markerDetail(input.level);
  for (const spot of input.data.hotspots) {
    const glyph = glyphAt(spot.point, inverse);
    const g = new Graphics();
    const core = hotspotRadius(spot.active);
    const ring = core + 4;
    const color = pressureColor(spot.pressure);
    if (detail === "full") {
      trace(g, arcPoints(ring, spot.pressure));
      g.setStrokeStyle({ width: 1.6, color, alpha: 0.95 });
      g.stroke();
    }
    if (spot.growing) {
      trace(g, shapePoints("triangle", 5), 0, -(ring + 4));
      g.setFillStyle({ color: hexToNumber(SEVERITY_COLOR.danger), alpha: 1 });
      g.fill();
    }
    g.circle(0, 0, core);
    g.setFillStyle({ color: spot.id === input.selected ? 0xffffff : 0xff7f00, alpha: 0.95 });
    g.fill();
    glyph.addChild(g);
    input.container.addChild(glyph);
  }
}
function drawMilestones(input: PixiMarkersInput, inverse: number): void {
  for (const milestone of input.data.visibleMilestones) {
    const point = milestone.point ?? input.data.centroids.get(milestone.patch);
    const at = point ? input.data.projection(point) : null;
    if (!at) continue;
    const glyph = glyphAt(at, inverse);
    const g = new Graphics();
    const color = hexToNumber(SEVERITY_COLOR[milestone.severity]);
    const fresh = milestone.fresh === true;
    const focused = milestone.patch === input.selected;
    trace(g, shapePoints(SEVERITY_SHAPE[milestone.severity], 10));
    g.setFillStyle({ color, alpha: fresh || focused ? 1 : 0.85 });
    g.fill();
    const width = fresh || focused ? 1.4 : 0.8;
    const alpha = fresh ? 0.95 : focused ? 0.7 : 0.25;
    g.setStrokeStyle({ width, color: 0xffffff, alpha });
    g.stroke();
    if (milestone.id === input.pulseMilestone) {
      const pulse = new Graphics();
      pulse.label = "arrival-pulse";
      pulse.circle(0, 0, 16);
      pulse.setStrokeStyle({ width: 1.4, color, alpha: 0.9 });
      pulse.stroke();
      glyph.addChild(pulse);
    }
    if (input.onMilestoneSelect) {
      g.eventMode = "static";
      g.cursor = "pointer";
      g.on("pointertap", () => input.onMilestoneSelect?.(milestone.id));
    }
    glyph.addChild(g);
    input.container.addChild(glyph);
  }
}
function drawPois(input: PixiMarkersInput, inverse: number): void {
  for (const poi of NYC_POIS) {
    const at = input.data.projection([poi.lon, poi.lat]);
    if (!at) continue;
    const glyph = glyphAt(at, inverse);
    const g = new Graphics();
    trace(g, shapePoints(POI_SHAPE[poi.kind], 9));
    g.setFillStyle({ color: hexToNumber(POI_COLOR[poi.kind]), alpha: 0.9 });
    g.fill();
    glyph.addChild(g);
    if (poi.kind === "vault" && input.cash && input.cash !== "normal") {
      const run = input.cash === "run";
      const ring = new Graphics();
      ring.circle(0, 0, 13);
      ring.setStrokeStyle({
        width: 1.4,
        color: hexToNumber(run ? SEVERITY_COLOR.danger : SEVERITY_COLOR.warning),
        alpha: 0.9,
      });
      ring.stroke();
      glyph.addChild(ring);
    }
    input.container.addChild(glyph);
  }
}

/** Draw the map's markers into a Pixi container: hotspots, milestones, then POIs. */
export function drawPixiMarkers(input: PixiMarkersInput): void {
  for (const child of input.container.removeChildren()) {
    (child as { destroy?: () => void }).destroy?.();
  }
  const inverse = input.scale > 0 ? 1 / input.scale : 1;
  drawHotspots(input, inverse);
  drawMilestones(input, inverse);
  if (input.level === 2) drawPois(input, inverse);
}
