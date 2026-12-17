import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { OutbreakEngine } from "@/sim/engine";
import { buildPatchTree } from "@/sim/tree";

const DAYS = 30;

/** A stable digest of every patch compartment, day by day. */
function digest(seed: number): string {
  const engine = new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
    ...TEST_CONFIG,
    seed,
  });
  let hash = 2166136261;
  const mix = (value: number) => {
    hash ^= Math.round(value * 1e6);
    hash = Math.imul(hash, 16777619);
  };
  for (let day = 0; day < DAYS; day++) {
    engine.step();
    const snapshot = engine.snapshot();
    for (const [id, state] of [...snapshot.patches].sort(([a], [b]) => a.localeCompare(b))) {
      for (const ch of id) mix(ch.charCodeAt(0));
      for (const value of [state.s, state.h, state.r, state.d, ...state.e, ...state.i]) mix(value);
    }
  }
  return (hash >>> 0).toString(16);
}

it("the same seed replays to the same run", () => {
  expect(digest(424242)).toBe(digest(424242));
});

it("a different seed makes a different run", () => {
  expect(digest(424242)).not.toBe(digest(424243));
});
