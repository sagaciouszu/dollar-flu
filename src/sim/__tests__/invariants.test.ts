import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { OutbreakEngine } from "@/sim/engine";
import { buildPatchTree } from "@/sim/tree";

const DAYS = 90;
const SEEDS = [1, 42, 1234, 998877];

function numbersOf(state: {
  s: number;
  e: number[];
  i: number[];
  h: number;
  r: number;
  d: number;
}): number[] {
  return [state.s, state.h, state.r, state.d, ...state.e, ...state.i];
}

it("stays finite and non-negative on every seed", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  for (const seed of SEEDS) {
    const engine = new OutbreakEngine(tree, { ...TEST_CONFIG, seed });
    for (let day = 0; day < DAYS; day++) {
      engine.step();
      if (day % 10 !== 0) continue;
      const snapshot = engine.snapshot();
      for (const [id, state] of snapshot.patches) {
        for (const value of numbersOf(state)) {
          expect(Number.isFinite(value), `${id} finite at day ${day}`).toBe(true);
          expect(value, `${id} non-negative at day ${day}`).toBeGreaterThanOrEqual(0);
        }
      }
      for (const [id, aggregate] of snapshot.aggregates) {
        for (const value of numbersOf(aggregate)) {
          expect(Number.isFinite(value), `${id} aggregate finite at day ${day}`).toBe(true);
        }
      }
    }
  }
});
