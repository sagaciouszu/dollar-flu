import { type Container, Graphics, Text, TextStyle } from "pixi.js";
import { HEIGHT, type MapData, WIDTH } from "@/components/map/useMapData";
import {
  DARK_ZONE_SECTORS,
  DARK_ZONE_ZONE,
  DIVISION_PLAYSPACE,
  DIVISION_ZONES,
  WEST_SIDE_PIER,
} from "@/data/division";
import interstates from "@/data/interstates.json";
import { formatCoord } from "@/lib/coords";
import { groupLinesByState } from "@/lib/roads";
import { activeOf } from "@/sim/aggregate";
import type { Level, PatchId, PatchTree } from "@/sim/types";
import { geoContext } from "./geo-context";
import { drawableScale } from "./pixi-registry";

const LINES = interstates as [number, number][][];

export interface PixiOverlaysInput {
  container: Container;
  data: MapData;
  level: Level;
  /** viewBox-to-screen scale, so screen-sized marks stay screen-sized. */
  scale: number;
  selected: PatchId | null;
  tree: PatchTree;
}

const polygon = (points: [number, number][]) => ({
  type: "Polygon" as const,
  coordinates: [points],
});

function drawRoads(target: Container, data: MapData, tree: PatchTree): void {
  const { features, projection, roadFlow } = data;
  const patchByGeo = new Map<string, PatchId>();
  for (const node of tree.nodes.values()) {
    if (node.geoKey) patchByGeo.set(node.geoKey, node.id);
  }
  for (const [fips, lines] of groupLinesByState(LINES, features)) {
    const patch = patchByGeo.get(fips);
    const share = patch ? (roadFlow.get(patch) ?? 0) : 0;
    const graphics = new Graphics();
    for (const line of lines) {
      let started = false;
      for (const [lon, lat] of line) {
        const point = projection([lon, lat]);
        if (!point) {
          started = false;
          continue;
        }
        if (started) graphics.lineTo(point[0], point[1]);
        else {
          graphics.moveTo(point[0], point[1]);
          started = true;
        }
      }
    }
    graphics.setStrokeStyle({ width: 0.6, color: 0x47e6dc, alpha: 0.24 + 0.3 * share });
    graphics.stroke();
    target.addChild(graphics);
  }
}

function drawArcs(target: Container, data: MapData): void {
  const links = data.arcLinks;
  const max = links.reduce((acc, link) => Math.max(acc, link.weight), 0);
  const graphics = new Graphics();
  for (const link of links) {
    const [x1, y1] = link.from;
    const [x2, y2] = link.to;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.max(1, Math.hypot(dx, dy));
    const bend = length * 0.18;
    const cx = (x1 + x2) / 2 - (dy / length) * bend;
    const cy = (y1 + y2) / 2 + (dx / length) * bend;
    const strength = max > 0 ? link.weight / max : 0;
    graphics.moveTo(x1, y1);
    graphics.quadraticCurveTo(cx, cy, x2, y2);
    graphics.setStrokeStyle({
      width: 0.5 + strength * 1.5,
      color: 0x47e6dc,
      alpha: 0.15 + strength * 0.5,
    });
    graphics.stroke();
  }
  target.addChild(graphics);
}

function drawDivision(target: Container, data: MapData, scale: number): void {
  const { projection } = data;
  const shapes: Array<{
    points: [number, number][];
    fill: number;
    fillAlpha: number;
    stroke: number;
    strokeAlpha: number;
  }> = [
    {
      points: DIVISION_PLAYSPACE.points,
      fill: 0xff7a00,
      fillAlpha: 0.06,
      stroke: 0xff7a00,
      strokeAlpha: 0.35,
    },
    {
      points: WEST_SIDE_PIER.points,
      fill: 0xff7a00,
      fillAlpha: 0.06,
      stroke: 0xff7a00,
      strokeAlpha: 0.35,
    },
    ...DARK_ZONE_SECTORS.map((sector) => ({
      points: sector.points,
      fill: 0xff3300,
      fillAlpha: 0.05,
      stroke: 0xff3300,
      strokeAlpha: 0.28,
    })),
    { points: DARK_ZONE_ZONE.points, fill: 0, fillAlpha: 0, stroke: 0xff3300, strokeAlpha: 0.5 },
  ];
  for (const shape of shapes) {
    const graphics = new Graphics();
    projection.contextPath(
      geoContext({
        beginPath: () => {},
        moveTo: (x, y) => graphics.moveTo(x, y),
        lineTo: (x, y) => graphics.lineTo(x, y),
        closePath: () => graphics.closePath(),
        arc: (x, y, radius) => graphics.circle(x, y, radius),
      }),
    )(polygon(shape.points));
    if (shape.fillAlpha > 0) {
      graphics.setFillStyle({ color: shape.fill, alpha: shape.fillAlpha });
      graphics.fill();
    }
    graphics.setStrokeStyle({ width: 0.7, color: shape.stroke, alpha: shape.strokeAlpha });
    graphics.stroke();
    target.addChild(graphics);
  }
  // The zone anchors sit ~0.001 deg apart, so at screen size their name and
  // coordinate lines would land on top of each other. Blocks are stacked
  // downward from the topmost zone by a fixed screen offset, so the gap
  // between them survives whatever zoom the map is at.
  const blockPx = 40;
  const stamps = DIVISION_ZONES.flatMap((zone) => {
    const point = projection(zone.label);
    return point ? [{ zone, point }] : [];
  }).sort((a, b) => a.point[1] - b.point[1]);
  for (const [index, { zone, point }] of stamps.entries()) {
    const dy = (index * blockPx) / scale;
    const text = new Text({
      text: zone.short,
      style: new TextStyle({
        fontFamily: "Borda, sans-serif",
        fontSize: 12,
        fontWeight: "600",
        letterSpacing: 1.2,
        fill: 0xd8dee2,
      }),
    });
    text.anchor.set(0.5);
    text.scale.set(1 / scale);
    text.position.set(point[0], point[1] - 7 / scale + dy);
    target.addChild(text);
    // The stamp under the name: the same place as a coordinate. Diegetic, and
    // the one label a player can read back into a report.
    const coord = new Text({
      text: formatCoord(zone.label[0], zone.label[1]),
      style: new TextStyle({
        fontFamily: "Share Tech Mono, monospace",
        fontSize: 12,
        letterSpacing: 0.8,
        fill: 0x9aa2a8,
      }),
    });
    coord.anchor.set(0.5);
    coord.scale.set(1 / scale);
    coord.position.set(point[0], point[1] + 8 / scale + dy);
    target.addChild(coord);
  }
}

function drawReticle(target: Container, data: MapData, selected: PatchId, scale: number): void {
  const centroid = data.centroids.get(selected);
  if (!centroid) return;
  const point = data.projection(centroid);
  if (!point) return;
  const r = 10 / scale;
  const tick = 4 / scale;
  const graphics = new Graphics();
  graphics.setStrokeStyle({ width: 0.8, color: 0xff7a00, alpha: 0.75 });
  graphics.circle(0, 0, r);
  graphics.stroke();
  graphics.setStrokeStyle({ width: 0.6, color: 0xff7a00, alpha: 0.45 });
  graphics.circle(0, 0, r * 0.52);
  graphics.stroke();
  graphics.setStrokeStyle({ width: 0.8, color: 0xff7a00, alpha: 0.9 });
  for (const angle of [0, 90, 180, 270]) {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    graphics.moveTo(dx * (r - tick * 0.45), dy * (r - tick * 0.45));
    graphics.lineTo(dx * (r + tick), dy * (r + tick));
    graphics.stroke();
  }
  graphics.setFillStyle({ color: 0xff7a00 });
  graphics.circle(0, 0, 1.5 / scale);
  graphics.fill();
  graphics.position.set(point[0], point[1]);
  target.addChild(graphics);
}

/**
 * The infection front: the boundary of every infected patch, brighter with
 * prevalence, plus outward chevrons on the growing hotspots. Four alpha bands
 * keep it to four Graphics instead of one per region.
 */
function drawFrontline(target: Container, data: MapData, scale: number, tree: PatchTree): void {
  const patchByGeo = new Map<string, PatchId>();
  for (const node of tree.nodes.values()) {
    if (node.geoKey) patchByGeo.set(node.geoKey, node.id);
  }
  const bands = [new Graphics(), new Graphics(), new Graphics(), new Graphics()];
  const alphas = [0.18, 0.34, 0.52, 0.78];
  const counts = [0, 0, 0, 0];
  for (const feature of data.features.features) {
    const geoKey = feature.id === undefined || feature.id === null ? "" : String(feature.id);
    const patch = patchByGeo.get(geoKey);
    if (!patch) continue;
    const active = activeOf(data.epiFor(patch));
    if (active <= 0) continue;
    const population = Math.max(1, tree.nodes.get(patch)?.population ?? 1);
    const share = active / population;
    const band = share > 0.01 ? 3 : share > 0.002 ? 2 : share > 0.0002 ? 1 : 0;
    const graphics = bands[band];
    data.projection.contextPath(
      geoContext({
        beginPath: () => {},
        moveTo: (x, y) => graphics.moveTo(x, y),
        lineTo: (x, y) => graphics.lineTo(x, y),
        closePath: () => graphics.closePath(),
        arc: (x, y, radius) => graphics.circle(x, y, radius),
      }),
    )(feature);
    counts[band] += 1;
  }
  for (const [band, graphics] of bands.entries()) {
    if (counts[band] === 0) continue;
    graphics.setStrokeStyle({ width: 0.7, color: 0xffb15c, alpha: alphas[band] });
    graphics.stroke();
    target.addChild(graphics);
  }

  for (const spot of data.hotspots.filter((entry) => entry.growing).slice(0, 6)) {
    const [x, y] = spot.point;
    const angle = Math.atan2(y - HEIGHT / 2, x - WIDTH / 2);
    const size = 6 / scale;
    const arrow = new Graphics();
    arrow.moveTo(-size, -size * 0.6);
    arrow.lineTo(size * 0.8, 0);
    arrow.lineTo(-size, size * 0.6);
    arrow.setStrokeStyle({ width: 1.2 / scale, color: 0xff5a28, alpha: 0.9 });
    arrow.stroke();
    arrow.position.set(x + Math.cos(angle) * (8 / scale), y + Math.sin(angle) * (8 / scale));
    arrow.rotation = angle;
    target.addChild(arrow);
  }
}

/** The flat-map layers that used to be SVG-only: roads, arcs, zones, reticle. */
export function drawPixiOverlays({
  container,
  data,
  level,
  scale,
  selected,
  tree,
}: PixiOverlaysInput): void {
  const drawScale = drawableScale(scale);
  if (drawScale === 0) return;
  if (level === 1) drawRoads(container, data, tree);
  drawArcs(container, data);
  drawFrontline(container, data, drawScale, tree);
  if (level === 2) drawDivision(container, data, drawScale);
  if (selected) drawReticle(container, data, selected, drawScale);
}
