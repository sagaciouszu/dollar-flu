import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { compareRuns } from "@/lib/compare";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";

const tree = () => buildPatchTree(POPULATION_ROWS, PATCH_META);

it("reports zero deltas for identical runs", () => {
  const result = compareRuns(tree(), PRESETS.extrapolated, PRESETS.extrapolated, 200);
  expect(result.deltas.deathsAverted).toBe(0);
  expect(result.deltas.peakReduction).toBe(0);
});

it("credits a stronger response with fewer deaths on the same seed", () => {
  const result = compareRuns(tree(), PRESETS["no-response"], PRESETS.aggressive, 300);
  expect(result.deltas.deathsAverted).toBeGreaterThan(0);
  expect(result.deltas.peakReduction).toBeGreaterThanOrEqual(0);
  expect(result.a.hospitalizedSeries.length).toBe(300);
  expect(result.b.hospitalizedSeries.length).toBe(300);
});
