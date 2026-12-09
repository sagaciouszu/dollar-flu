import { geoArea } from "d3-geo";
import {
  bordersFromArcs,
  clipRingToBox,
  countVertices,
  dropTinyPolygons,
  MIN_WATER_AREA_DEG2,
  normalizeWinding,
  type Ring,
  simplifySharedRings,
  toleranceFor,
} from "../geometry";

const square = (clockwise: boolean): Ring => {
  const ring: Ring = [
    [-74.0, 40.7],
    [-74.01, 40.7],
    [-74.01, 40.71],
    [-74.0, 40.71],
    [-74.0, 40.7],
  ];
  return clockwise ? ring : [...ring].reverse();
};

it("leaves a correctly wound polygon alone", () => {
  const rings = normalizeWinding([square(true)]);
  expect(rings).toEqual([square(true)]);
  expect(geoArea({ type: "Polygon", coordinates: rings } as never)).toBeLessThan(0.01);
});

it("flips a polygon that d3 would read as the rest of the sphere", () => {
  const rings = normalizeWinding([square(false)]);
  expect(geoArea({ type: "Polygon", coordinates: rings } as never)).toBeLessThan(0.01);
});

it("scales tolerance from the city centre to the frame edge", () => {
  expect(toleranceFor([-73.98, 40.7])).toBeCloseTo(0.3 * 0.00102, 3);
  expect(toleranceFor([-74.468, 40.49])).toBeGreaterThan(toleranceFor([-73.98, 40.7]));
  expect(toleranceFor([-74.468, 40.49])).toBeLessThanOrEqual(0.8 * 0.00102 + 1e-9);
});

it("keeps adjacent rings glued after simplification", () => {
  const left: Ring = [
    [-74.01, 40.7],
    [-74.0, 40.7],
    [-74.001, 40.705],
    [-74.0, 40.71],
    [-74.01, 40.71],
    [-74.01, 40.7],
  ];
  const right: Ring = [
    [-74.0, 40.7],
    [-73.99, 40.7],
    [-73.99, 40.71],
    [-74.0, 40.71],
    [-74.001, 40.705],
    [-74.0, 40.7],
  ];
  const { rings } = simplifySharedRings([left, right]);
  const sharedLeft = rings[0].filter((p) => p[0] === -74.0 || p[0] === -74.001);
  const sharedRight = rings[1].filter((p) => p[0] === -74.0 || p[0] === -74.001);
  expect(sharedLeft).toEqual([...sharedRight].reverse());
});

it("classifies shared arcs into state and county borders", () => {
  const a: Ring = [
    [-74.0, 40.7],
    [-73.99, 40.7],
    [-73.99, 40.71],
    [-74.0, 40.71],
    [-74.0, 40.7],
  ];
  const b: Ring = [
    [-73.99, 40.7],
    [-73.98, 40.7],
    [-73.98, 40.71],
    [-73.99, 40.71],
    [-73.99, 40.7],
  ];
  const { shared } = simplifySharedRings([a, b]);
  const same = bordersFromArcs(shared, ["36", "36"]);
  const cross = bordersFromArcs(shared, ["34", "36"]);
  expect(same.county.length).toBe(1);
  expect(same.state.length).toBe(0);
  expect(cross.state.length).toBe(1);
});

it("counts vertices across polygon parts", () => {
  expect(
    countVertices({
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    }),
  ).toBe(4);
  expect(
    countVertices({
      type: "MultiPolygon",
      coordinates: [
        [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
        [
          [
            [2, 2],
            [3, 2],
            [3, 3],
            [2, 2],
          ],
        ],
      ],
    }),
  ).toBe(8);
});

it("drops imperceptible water and keeps real water", () => {
  const pond: Ring[] = [
    [
      [-74.0, 40.7],
      [-74.0001, 40.7],
      [-74.0001, 40.7001],
      [-74.0, 40.7],
    ],
  ];
  const river: Ring[] = [
    [
      [-74.0, 40.7],
      [-73.99, 40.7],
      [-73.99, 40.71],
      [-74.0, 40.7],
    ],
  ];
  expect(dropTinyPolygons([pond, river], MIN_WATER_AREA_DEG2)).toEqual([river]);
});

it("clips a ring to the frame box", () => {
  const box = { minLon: -74.02, maxLon: -73.98, minLat: 40.68, maxLat: 40.72 };
  const ring: Ring = [
    [-74.0, 40.7],
    [-74.0, 40.73],
    [-74.03, 40.73],
    [-74.03, 40.7],
    [-74.0, 40.7],
  ];
  const clipped = clipRingToBox(ring, box);
  for (const [lon, lat] of clipped) {
    expect(lon).toBeGreaterThanOrEqual(box.minLon - 1e-12);
    expect(lon).toBeLessThanOrEqual(box.maxLon + 1e-12);
    expect(lat).toBeGreaterThanOrEqual(box.minLat - 1e-12);
    expect(lat).toBeLessThanOrEqual(box.maxLat + 1e-12);
  }
  expect(clipped.length).toBeGreaterThan(2);
});

it("drops a ring entirely outside the box", () => {
  const box = { minLon: -74.02, maxLon: -73.98, minLat: 40.68, maxLat: 40.72 };
  const ring = square(true).map(([lon, lat]) => [lon + 1, lat] as [number, number]);
  expect(clipRingToBox(ring, box)).toEqual([]);
});
