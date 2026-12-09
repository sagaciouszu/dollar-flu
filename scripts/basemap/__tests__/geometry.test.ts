import { geoArea } from "d3-geo";
import { normalizeWinding, type Ring, toleranceFor } from "../geometry";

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
