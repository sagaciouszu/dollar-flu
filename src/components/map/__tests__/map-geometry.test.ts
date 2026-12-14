import { geoArea, geoBounds, geoContains } from "d3-geo";
import type { Feature } from "geojson";
import {
  DARK_ZONE_OUTLINE,
  DARK_ZONE_SECTORS,
  DIVISION_PLAYSPACE,
  WEST_SIDE_PIER,
} from "@/data/division";
import { anchorPoint, nycBoroughFeatures, usStateFeatures, worldFeatures } from "@/data/geo";

/**
 * Winding regressions: a counter-clockwise ring is read by d3-geo as the rest
 * of the sphere, which once painted the Dark Zone over the entire map and made
 * the NYC projection fit the whole planet.
 */
const ringArea = (ring: [number, number][]) =>
  geoArea({ type: "Polygon", coordinates: [ring] } as never);

describe("map geometry", () => {
  it("keeps the NYC boroughs at city scale", () => {
    const [[west, south], [east, north]] = geoBounds(nycBoroughFeatures());
    // Un-rewound Manhattan has world bounds (-180..180, -90..90).
    expect(west).toBeGreaterThan(-75);
    expect(east).toBeLessThan(-73);
    expect(south).toBeGreaterThan(40);
    expect(north).toBeLessThan(42);
  });

  it("winds every Division ring as a small interior, never the sphere", () => {
    const rings = [
      DIVISION_PLAYSPACE.points,
      DARK_ZONE_OUTLINE,
      ...DARK_ZONE_SECTORS.map((sector) => sector.points),
    ];
    for (const ring of rings) {
      expect(ringArea(ring)).toBeLessThan(2 * Math.PI);
    }
  });

  it("has no doubling-back spike in any Division ring", () => {
    // A vertex that lies on its neighbours' line and reverses direction draws
    // a zero-area sliver that reads as a loop.
    const hasSpike = (ring: [number, number][]): boolean => {
      for (let i = 0; i < ring.length; i++) {
        const prev = ring[(i - 1 + ring.length) % ring.length];
        const at = ring[i];
        const next = ring[(i + 1) % ring.length];
        const ux = at[0] - prev[0];
        const uy = at[1] - prev[1];
        const vx = next[0] - at[0];
        const vy = next[1] - at[1];
        const scale = Math.hypot(ux, uy) * Math.hypot(vx, vy);
        if (ux * vx + uy * vy < 0 && Math.abs(ux * vy - uy * vx) < scale * 1e-6) return true;
      }
      return false;
    };
    for (const ring of [
      DIVISION_PLAYSPACE.points,
      WEST_SIDE_PIER.points,
      DARK_ZONE_OUTLINE,
      ...DARK_ZONE_SECTORS.map((sector) => sector.points),
    ]) {
      expect(hasSpike(ring), JSON.stringify(ring.slice(0, 3))).toBe(false);
    }
  });

  it("draws the West Side Pier as one simple ring, not a crescent", () => {
    const ring = WEST_SIDE_PIER.points;
    const cross = (a: [number, number], b: [number, number], c: [number, number]): number =>
      (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const segments: [[number, number], [number, number]][] = ring.map((point, i) => [
      point,
      ring[(i + 1) % ring.length],
    ]);
    const intersects = ([[a, b], [c, d]]: [[number, number], [number, number]][]): boolean =>
      cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
    for (let i = 0; i < segments.length; i++) {
      for (let j = i + 2; j < segments.length; j++) {
        if (i === 0 && j === segments.length - 1) continue;
        expect(intersects([segments[i], segments[j]]), `${i} x ${j}`).toBe(false);
      }
    }
    const lons = ring.map(([lon]) => lon);
    const lats = ring.map(([, lat]) => lat);
    expect(Math.min(...lons)).toBeGreaterThan(-74.02);
    expect(Math.max(...lons)).toBeLessThan(-73.99);
    expect(Math.min(...lats)).toBeGreaterThan(40.75);
    expect(Math.max(...lats)).toBeLessThan(40.77);
  });

  it("derives the Dark Zone outline exactly from its sectors", () => {
    const sectors = DARK_ZONE_SECTORS.reduce((sum, sector) => sum + ringArea(sector.points), 0);
    expect(ringArea(DARK_ZONE_OUTLINE)).toBeCloseTo(sectors, 8);
  });

  it("anchors markers on the feature, never in a hole or open water", () => {
    const outer = [
      [-2, 1],
      [2, 1],
      [2, -1],
      [-2, -1],
      [-2, 1],
    ];
    const hole = [
      [-0.5, 0.5],
      [0.5, 0.5],
      [0.5, -0.5],
      [-0.5, -0.5],
      [-0.5, 0.5],
    ];
    const donut: Feature = {
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates: [outer, hole] },
    };
    // The plain centroid falls in the hole, so the anchor must find a ring point.
    expect(geoContains(donut, [0, 0])).toBe(false);
    const anchor = anchorPoint(donut);
    expect(geoContains(donut, anchor)).toBe(true);
  });

  it("anchors every real country and state marker on its own land", () => {
    const offLand: string[] = [];
    for (const collection of [worldFeatures(), usStateFeatures()]) {
      for (const f of collection.features) {
        if (!f.geometry) continue;
        if (!geoContains(f, anchorPoint(f))) offLand.push(String(f.id ?? f.properties?.name));
      }
    }
    expect(offLand).toEqual([]);
  });
});
