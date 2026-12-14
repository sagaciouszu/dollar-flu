import {
  declutterLabels,
  labelPx,
  layoutMapLabels,
  levelForRegion,
  markerPx,
  patchBreadcrumb,
  patchTier,
  prioritizeLabelIds,
  regionLabelOptions,
  regionRows,
} from "@/lib/regions";
import { emptyEpi } from "@/sim/aggregate";
import { buildPatchTree } from "@/sim/tree";
import type { DiseaseParams, PatchEpi } from "@/sim/types";

const PARAMS: DiseaseParams = {
  r0: 3,
  incubationDays: 6,
  infectiousDays: 7,
  cfr: 0.3,
  cfrOverwhelmed: 0.6,
  hospFraction: 0.1,
  hospDays: 10,
  capacityPer100k: 100,
};

describe("regionLabelOptions", () => {
  it("labels every level and opens more slots when zoomed in", () => {
    expect(regionLabelOptions(0, 1).cap).toBe(8);
    expect(regionLabelOptions(1, 1).cap).toBe(12);
    expect(regionLabelOptions(2, 1).cap).toBe(5);
    expect(regionLabelOptions(2, 2).cap).toBe(10);
    expect(regionLabelOptions(2, 1).origin).toBeUndefined();
    expect(regionLabelOptions(0, 1).origin).toBe("US");
    expect(regionLabelOptions(1, 1).origin).toBe("US-NY");
  });

  it("returns all five boroughs from the level-2 cap", () => {
    const boroughs = ["BK", "MN", "QN", "BX", "SI"].map((id) => ({
      id,
      active: 0,
      population: 1,
    }));
    expect(prioritizeLabelIds(boroughs, regionLabelOptions(2, 1))).toHaveLength(5);
  });
});

describe("prioritizeLabelIds", () => {
  const candidates = [
    { id: "SMALL", active: 0, population: 1_000 },
    { id: "BIG", active: 0, population: 1_000_000 },
    { id: "MID", active: 0, population: 50_000 },
  ];

  it("falls back to population when nothing is active", () => {
    expect(prioritizeLabelIds(candidates, { cap: 2 })).toEqual(["BIG", "MID"]);
  });

  it("lets active cases outrank a much larger population", () => {
    const ranked = prioritizeLabelIds(
      candidates.map((candidate) =>
        candidate.id === "SMALL" ? { ...candidate, active: 5_000 } : candidate,
      ),
      { cap: 1 },
    );
    expect(ranked).toEqual(["SMALL"]);
  });

  it("keeps one slot for the origin and respects the cap", () => {
    const ranked = prioritizeLabelIds(candidates, { cap: 2, origin: "SMALL" });
    expect(ranked).toHaveLength(2);
    expect(ranked).toContain("SMALL");
    expect(ranked).toContain("BIG");
  });

  it("does not reserve a slot for an origin outside the view", () => {
    expect(prioritizeLabelIds(candidates, { cap: 2, origin: "NOWHERE" })).toEqual(["BIG", "MID"]);
  });

  it("returns nothing for a zero cap and never repeats an id", () => {
    expect(prioritizeLabelIds(candidates, { cap: 0 })).toEqual([]);
    const ranked = prioritizeLabelIds([...candidates, ...candidates], { cap: 3 });
    expect(new Set(ranked).size).toBe(ranked.length);
  });
});

describe("declutterLabels", () => {
  it("keeps the first label of a colliding pair and skips the later one", () => {
    const ids = declutterLabels([
      { id: "a", x: 0, y: 0, width: 10, height: 8 },
      { id: "b", x: 4, y: 2, width: 10, height: 8 },
      { id: "c", x: 40, y: 2, width: 10, height: 8 },
    ]);
    expect(ids).toEqual(["a", "c"]);
  });

  it("respects already occupied areas such as region names", () => {
    const occupied = [{ id: "region", x: 0, y: 0, width: 30, height: 20 }];
    expect(declutterLabels([{ id: "a", x: 5, y: 5, width: 10, height: 8 }], { occupied })).toEqual(
      [],
    );
    expect(declutterLabels([{ id: "a", x: 35, y: 5, width: 10, height: 8 }], { occupied })).toEqual(
      ["a"],
    );
  });

  it("treats boxes separated by the gap as free and closer ones as colliding", () => {
    const first = { id: "a", x: 0, y: 0, width: 10, height: 8 };
    expect(
      declutterLabels([first, { id: "b", x: 13, y: 0, width: 10, height: 8 }], { gap: 2 }),
    ).toEqual(["a", "b"]);
    expect(
      declutterLabels([first, { id: "b", x: 11, y: 0, width: 10, height: 8 }], { gap: 2 }),
    ).toEqual(["a"]);
  });
});

describe("regionRows", () => {
  const tree = buildPatchTree([
    { id: "US-AA", name: "Alder", population: 1_000_000 },
    { id: "US-BB", name: "Birch", population: 500_000 },
  ]);

  it("sorts by active cases and derives load, Rt and immunity", () => {
    const states = new Map<string, PatchEpi>([
      [
        "US-AA",
        {
          ...emptyEpi(),
          s: 800_000,
          i: [100_000, 0, 0],
          h: 50_000,
          r: 40_000,
          d: 10_000,
        },
      ],
      ["US-BB", { ...emptyEpi(), s: 400_000, i: [10_000, 0, 0] }],
    ]);
    const rows = regionRows(tree, ["US-AA", "US-BB"], (id) => states.get(id) ?? emptyEpi(), PARAMS);

    expect(rows.map((row) => row.id)).toEqual(["US-AA", "US-BB"]);
    expect(rows[0].active).toBe(150_000);
    // 100 beds per 100k over 1M people = 1,000 beds; 50k hospitalized = 50x load.
    expect(rows[0].capacity).toBeCloseTo(1_000);
    expect(rows[0].hospitalLoad).toBeCloseTo(50);
    expect(rows[0].rt).toBeCloseTo(3 * 0.8);
    expect(rows[0].immunePct).toBeCloseTo(4);
  });

  it("sorts empty regions by population", () => {
    const rows = regionRows(tree, ["US-BB", "US-AA"], () => emptyEpi(), PARAMS);
    expect(rows.map((row) => row.id)).toEqual(["US-AA", "US-BB"]);
  });
});

describe("patch location helpers", () => {
  const tree = buildPatchTree(
    [
      { id: "US-NY-NYC-MN", name: "Manhattan", population: 1_500_000 },
      { id: "US-CA", name: "California", population: 39_000_000 },
    ],
    {
      US: { name: "United States" },
      "US-NY": { name: "New York" },
      "US-NY-NYC": { name: "New York City" },
    },
  );

  it("walks the breadcrumb from the root down", () => {
    expect(patchBreadcrumb(tree, "US-NY-NYC-MN")).toEqual([
      "United States",
      "New York",
      "New York City",
      "Manhattan",
    ]);
  });

  it("classifies the tier from the id", () => {
    expect(patchTier("US-NY-NYC-MN")).toBe("Borough");
    expect(patchTier("US-NY-NYC")).toBe("City");
    expect(patchTier("US-NY-REST")).toBe("District");
    expect(patchTier("US-CA")).toBe("State");
    expect(patchTier("CA")).toBe("Country");
    expect(patchTier("WORLD")).toBe("World");
  });

  it("maps a region to its examination level", () => {
    expect(levelForRegion("US-NY-NYC-BK")).toBe(2);
    expect(levelForRegion("US-TX")).toBe(1);
    expect(levelForRegion("BR")).toBe(0);
  });
});

it("grows the map type with zoom up to a cap", () => {
  expect(labelPx(1)).toBe(10);
  expect(labelPx(2)).toBe(12);
  expect(labelPx(4)).toBe(14);
  expect(labelPx(8)).toBe(16);
  expect(labelPx(16)).toBe(16);
  expect(markerPx(1)).toBe(5);
  expect(markerPx(8)).toBeGreaterThan(markerPx(1));
  expect(markerPx(64)).toBeLessThanOrEqual(11);
});

it("places region labels before POI labels when they collide", () => {
  const placed = layoutMapLabels([
    { id: "poi", kind: "poi", x: 100, y: 100, text: "POI NAME", fontPx: 10, anchor: "start" },
    { id: "mn", kind: "region", x: 100, y: 100, text: "MANHATTAN", fontPx: 10, anchor: "middle" },
  ]);
  expect(placed.get("region")).toEqual(new Set(["mn"]));
  expect(placed.get("poi")).toEqual(new Set());
});

it("keeps labels apart when there is room", () => {
  const placed = layoutMapLabels([
    { id: "a", kind: "poi", x: 0, y: 0, text: "A", fontPx: 10, anchor: "start" },
    { id: "b", kind: "poi", x: 0, y: 40, text: "B", fontPx: 10, anchor: "start" },
  ]);
  expect(placed.get("poi")).toEqual(new Set(["a", "b"]));
});
