import { describe, expect, it } from "vitest";
import { geoContext } from "@/components/map/pixi/geo-context";
import { worldProjection } from "@/components/map/projection";

const square = {
  type: "Feature" as const,
  properties: {},
  geometry: {
    type: "Polygon" as const,
    coordinates: [
      [
        [-74, 40],
        [-73, 40],
        [-73, 41],
        [-74, 41],
        [-74, 40],
      ],
    ],
  },
};

describe("geoContext", () => {
  it("turns a projected polygon into drawing commands", () => {
    const calls: string[] = [];
    const projection = worldProjection(800, 400);
    projection.contextPath(
      geoContext({
        moveTo: (x, y) => calls.push("M " + Math.round(x) + "," + Math.round(y)),
        lineTo: (x, y) => calls.push("L " + Math.round(x) + "," + Math.round(y)),
        closePath: () => calls.push("Z"),
      }),
    )(square);
    expect(calls[0]?.startsWith("M ")).toBe(true);
    expect(calls.filter((call) => call.startsWith("L")).length).toBeGreaterThan(2);
    expect(calls.at(-1)).toBe("Z");
  });
});
