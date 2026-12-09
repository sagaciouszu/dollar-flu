import { geoArea, geoBounds, geoContains } from "d3-geo";
import type { Feature } from "geojson";
import { DARK_ZONE_OUTLINE, DARK_ZONE_SECTORS, DIVISION_PLAYSPACE } from "@/data/division";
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
