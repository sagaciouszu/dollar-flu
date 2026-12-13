import { describe, expect, it } from "vitest";
import { lensValueLabel, topRegions } from "@/components/map/region-index";
import { emptyEpi } from "@/sim/aggregate";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

const node = (id: string, name: string, population: number) =>
  [id, { id, name, population, parent: null, children: [] }] as const;

const tree = {
  nodes: new Map([
    node("a", "Alpha", 1000),
    node("b", "Bravo", 500),
    node("c", "Charlie", 2000),
    node("d", "Delta", 100),
    node("e", "Echo", 800),
    node("f", "Foxtrot", 300),
  ]),
} as unknown as PatchTree;

const cases: Record<string, number> = { a: 100, b: 150, c: 50, d: 10, e: 0, f: 0 };
const epiFor = (id: PatchId): PatchEpi => ({
  ...emptyEpi(),
  i: [cases[id] ?? 0, 0, 0, 0],
});

const base = {
  nodes: ["a", "b", "c", "d", "e", "f"] as PatchId[],
  tree,
  epiFor,
  lens: "infection" as const,
};

describe("topRegions", () => {
  it("ranks regions by the active lens and keeps five", () => {
    const entries = topRegions(base);
    expect(entries.map((entry) => entry.id)).toEqual(["b", "a", "d", "c", "e"]);
  });

  it("breaks a zero tie by population, not dictionary order", () => {
    const entries = topRegions(base);
    expect(entries[4].id).toBe("e");
  });

  it("reads the compliance lens from trust, not cases", () => {
    const entries = topRegions({ ...base, lens: "compliance", trust: 0.4 });
    expect(entries.every((entry) => entry.value === 0.4)).toBe(true);
    expect(entries[0].id).toBe("c");
  });
});

describe("lensValueLabel", () => {
  it("names the unit for infection and percent for the share lenses", () => {
    expect(lensValueLabel("infection", 30_000)).toBe("30K/100k");
    expect(lensValueLabel("capacity", 0.82)).toBe("82%");
    expect(lensValueLabel("compliance", 0.4)).toBe("40%");
  });
});
