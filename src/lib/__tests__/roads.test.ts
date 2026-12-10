import type { Feature, FeatureCollection } from "geojson";
import interstates from "@/data/interstates.json";
import { groupLinesByState, roadFlowShares } from "@/lib/roads";
import type { TravelMatrix } from "@/sim/travel";

it("normalizes domestic flow by the busiest state", () => {
  const matrix: TravelMatrix = new Map([
    ["A", new Map([["B", 10]])],
    ["B", new Map([["A", 10]])],
    ["C", new Map([["A", 5]])],
  ]);
  const shares = roadFlowShares(matrix);
  expect(shares.get("A")).toBe(1);
  expect(shares.get("B")).toBeCloseTo(0.8, 6);
  expect(shares.get("C")).toBeCloseTo(0.2, 6);
});

it("assigns each line to the state containing its midpoint", () => {
  const square = (id: string, x: number, y: number): Feature => ({
    type: "Feature",
    id,
    properties: {},
    geometry: {
      type: "Polygon",
      // Clockwise: d3-geo reads a counter-clockwise ring as the sphere minus
      // the square, the same winding rule the Division geometry documents.
      coordinates: [
        [
          [x, y],
          [x, y + 2],
          [x + 2, y + 2],
          [x + 2, y],
          [x, y],
        ],
      ],
    },
  });
  const states: FeatureCollection = {
    type: "FeatureCollection",
    features: [square("1", -2, -2), square("2", 2, 2)],
  };
  const grouped = groupLinesByState(
    [
      [
        [-1, -1],
        [-0.5, -0.5],
      ],
      [
        [2.5, 2.5],
        [3, 3],
      ],
      [
        [10, 10],
        [11, 11],
      ],
    ],
    states,
  );
  expect(grouped.get("1")).toHaveLength(1);
  expect(grouped.get("2")).toHaveLength(1);
  expect([...grouped.keys()]).toEqual(["1", "2"]);
});

it("ships a simplified continental network, not a hairball", () => {
  const lines = interstates as [number, number][][];
  expect(lines.length).toBeGreaterThan(500);
  expect(JSON.stringify(lines).length).toBeLessThan(200_000);
  const points = lines.flat();
  expect(points.every(([x, y]) => x > -125 && x < -66 && y > 24 && y < 50)).toBe(true);
});
