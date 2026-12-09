import { POPULATION_ROWS } from "@/data/populations";
import { aggregate, buildPatchTree, leavesUnder, viewNodes } from "@/sim/tree";

const tree = () => buildPatchTree(POPULATION_ROWS);

it("derives internal nodes from leaf rows only", () => {
  const t = tree();
  expect(t.nodes.get("US")?.children).toEqual(expect.arrayContaining(["US-NY"]));
  expect(t.nodes.get("US-NY")?.children).toEqual(
    expect.arrayContaining(["US-NY-NYC", "US-NY-REST"]),
  );
  expect(t.nodes.get("US-NY-NYC-MN")).toBeDefined();
});

it("aggregates exactly to the sum of leaves", () => {
  const t = tree();
  const ones = new Map(t.leaves.map((id) => [id, 1]));
  const agg = aggregate(t, ones);
  expect(agg.get("WORLD")).toBe(t.leaves.length);
  expect(agg.get("US")).toBe(leavesUnder(t, "US").length);
});

it("pins real population totals", () => {
  const t = tree();
  expect(t.nodes.get("US")?.population).toBeGreaterThan(328e6);
  expect(t.nodes.get("US")?.population).toBeLessThan(335e6);
  expect(t.nodes.get("US-NY-NYC")?.population).toBeGreaterThan(8e6);
  expect(t.nodes.get("US-NY-NYC")?.population).toBeLessThan(8.7e6);
  expect(t.nodes.get("US-NY-NYC-MN")?.population).toBeGreaterThan(1.5e6);
  expect(t.nodes.get("US-NY-NYC-MN")?.population).toBeLessThan(1.75e6);
  expect(t.nodes.get("WORLD")?.population).toBeGreaterThan(7.5e9);
  expect(t.nodes.get("WORLD")?.population).toBeLessThan(8.5e9);
});

it("views expand the US and NYC only", () => {
  const t = tree();
  expect(viewNodes(t, 0)).toContain("US");
  expect(viewNodes(t, 1)).toContain("US-CA");
  expect(viewNodes(t, 1)).not.toContain("US-NY-NYC-MN");
  expect(viewNodes(t, 2)).toContain("US-NY-NYC-MN");
});
