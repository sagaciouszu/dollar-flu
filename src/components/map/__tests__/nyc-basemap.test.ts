import { geoArea, geoBounds, geoContains } from "d3-geo";
import basemap from "@/data/nyc-basemap.json";
import { countVertices } from "../../../../scripts/basemap/geometry";

const FRAME = { minLon: -74.4681, maxLon: -73.4872, minLat: 40.4966, maxLat: 40.9149 };

const landContains = (point: [number, number]): boolean =>
  basemap.land.features.some((feature) => geoContains(feature as never, point));

const allPolygons = (): number[][][][] => [
  ...basemap.land.features.map((feature) => feature.geometry.coordinates as number[][][]),
  ...(basemap.water.geometry.coordinates as number[][][][]),
];

it("winds every committed polygon for d3-geo", () => {
  for (const polygon of allPolygons()) {
    expect(geoArea({ type: "Polygon", coordinates: polygon } as never)).toBeLessThan(Math.PI);
  }
});

it("draws water over the tidal straits and bays", () => {
  const points: [number, number][] = [
    [-74.025, 40.72], // Hudson
    [-73.942, 40.78], // East River
    [-73.9312, 40.84], // Harlem River (mid-channel; the river is ~150 m wide here)
    [-74.055, 40.64], // Kill Van Kull / inner harbor
    [-74.045, 40.64], // Upper Bay
  ];
  for (const point of points) {
    expect(geoContains(basemap.water as never, point), JSON.stringify(point)).toBe(true);
  }
});

it("keeps surrounding land on land", () => {
  const points: Record<string, [number, number]> = {
    jerseyCity: [-74.04, 40.72],
    yonkers: [-73.88, 40.92],
    hempstead: [-73.62, 40.7],
    newark: [-74.17, 40.735],
  };
  for (const [name, point] of Object.entries(points)) {
    expect(landContains(point), name).toBe(true);
  }
});

it("covers the whole frame and stays within budget", () => {
  const [[minLon, minLat], [maxLon, maxLat]] = geoBounds(basemap.water as never);
  expect(minLon).toBeLessThanOrEqual(FRAME.minLon);
  expect(minLat).toBeLessThanOrEqual(FRAME.minLat);
  expect(maxLon).toBeGreaterThanOrEqual(FRAME.maxLon);
  expect(maxLat).toBeGreaterThanOrEqual(FRAME.maxLat);
  // 40k, not the plan's 16k: see the Task 4 ruling in the SDD ledger.
  expect(countVertices(basemap as never)).toBeLessThan(40_000);
});
