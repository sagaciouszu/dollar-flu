import { describe, expect, it } from "vitest";
import {
  commandsBounds,
  commandsToPath,
  countPathPoints,
  pathToCommands,
  ringArea,
  simplifyCommands,
  simplifyPath,
  simplifyPoints,
} from "@/components/map/path";
import { nycProjection, usProjection, worldProjection } from "@/components/map/projection";
import { HEIGHT, WIDTH } from "@/components/map/useMapData";
import { nycBoroughFeatures, usStateFeatures, worldFeatures } from "@/data/geo";
import basemap from "@/data/nyc-basemap.json";

type Basemap = {
  land: { features: object[] };
  water: object;
  countyBorders: object;
  stateBorders: object;
  roads: object;
};

const points = (path: string): number => countPathPoints(pathToCommands(path));

describe("commandsBounds", () => {
  it("covers every drawn point and ignores the close", () => {
    expect(commandsBounds(pathToCommands("M2,3L-1,7L4,0Z"))).toEqual({
      minX: -1,
      minY: 0,
      maxX: 4,
      maxY: 7,
    });
    expect(commandsBounds([])).toBeNull();
  });
});

describe("simplifyPoints", () => {
  it("keeps the endpoints and drops a point within the tolerance", () => {
    const line: [number, number][] = [
      [0, 0],
      [1, 0.1],
      [2, 0],
    ];
    expect(simplifyPoints(line, 0.5)).toEqual([
      [0, 0],
      [2, 0],
    ]);
  });

  it("keeps a point that bends the line beyond the tolerance", () => {
    expect(
      simplifyPoints(
        [
          [0, 0],
          [1, 2],
          [2, 0],
        ],
        0.5,
      ),
    ).toHaveLength(3);
  });

  it("leaves a short line and a zero tolerance untouched", () => {
    const line: [number, number][] = [
      [0, 0],
      [1, 1],
    ];
    expect(simplifyPoints(line, 1)).toBe(line);
    expect(
      simplifyPoints(
        [
          [0, 0],
          [1, 0.1],
          [2, 0],
        ],
        0,
      ),
    ).toHaveLength(3);
  });
});

describe("simplifyCommands", () => {
  it("round-trips through the path syntax", () => {
    const commands = pathToCommands("M0,0L10,0L10,10ZM20,20L30,20L30,30Z");
    const simplified = simplifyCommands(commands, 0.5);
    expect(commandsToPath(simplified)).toContain("Z");
    expect(countPathPoints(simplified)).toBeLessThanOrEqual(countPathPoints(commands));
  });

  it("drops a ring under the minimum area but keeps a visible island", () => {
    expect(
      ringArea([
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]),
    ).toBeCloseTo(1, 5);
    const commands = pathToCommands("M0,0L0.5,0L0.5,0.5L0,0.5ZM10,10L20,10L20,20L10,20Z");
    const simplified = simplifyCommands(commands, 0.5, 1);
    expect(simplified.filter((command) => command.type === "M")).toHaveLength(1);
  });
});

describe("projected geometry counts", () => {
  // The committed NYC basemap was already simplified offline in degree space,
  // so a second 0.5 px pass in projected space only trims its remainder
  // (measured 36,594 -> 28,809 points), not the audit's raw-source estimate.
  it("cuts the NYC basemap at 0.5 px", () => {
    const data = basemap as unknown as Basemap;
    const projection = nycProjection(WIDTH, HEIGHT, nycBoroughFeatures());
    const paths = [
      ...data.land.features.map((feature) => projection.path(feature as never)),
      projection.path(data.water as never),
      projection.path(data.countyBorders as never),
      projection.path(data.stateBorders as never),
      projection.path(data.roads as never),
    ];
    const before = paths.reduce((n, path) => n + points(path), 0);
    const after = paths.reduce((n, path) => n + points(simplifyPath(path, 0.5)), 0);
    expect(before).toBeGreaterThan(30_000);
    expect(after).toBeLessThan(before * 0.9);
    expect(after).toBeGreaterThan(20_000);
  });

  // Measured: world 10,330 -> 7,381; US 13,930 -> 6,297.
  it("cuts the world and US regions at 0.35 px", () => {
    const world = worldFeatures();
    const worldProjected = worldProjection(WIDTH, HEIGHT);
    const worldBefore = world.features.reduce(
      (n, feature) => n + points(worldProjected.path(feature)),
      0,
    );
    const worldAfter = world.features.reduce(
      (n, feature) => n + points(simplifyPath(worldProjected.path(feature), 0.35)),
      0,
    );
    const states = usStateFeatures();
    const usProjected = usProjection(WIDTH, HEIGHT, states);
    const usBefore = states.features.reduce(
      (n, feature) => n + points(usProjected.path(feature)),
      0,
    );
    const usAfter = states.features.reduce(
      (n, feature) => n + points(simplifyPath(usProjected.path(feature), 0.35)),
      0,
    );
    expect(worldBefore).toBeGreaterThan(10_000);
    expect(worldAfter).toBeLessThan(8_000);
    expect(usBefore).toBeGreaterThan(13_000);
    expect(usAfter).toBeLessThan(7_000);
  });
});
