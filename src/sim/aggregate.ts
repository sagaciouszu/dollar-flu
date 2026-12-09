import { leavesUnder } from "@/sim/tree";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

/** Ids included in every engine snapshot aggregate. */
export const AGGREGATE_IDS = ["WORLD", "US", "US-NY", "US-NY-NYC"] as const;

export function emptyEpi(): PatchEpi {
  return { s: 0, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
}

export function addEpi(a: PatchEpi, b: PatchEpi): PatchEpi {
  return {
    s: a.s + b.s,
    e: a.e.map((value, stage) => value + (b.e[stage] ?? 0)),
    i: a.i.map((value, stage) => value + (b.i[stage] ?? 0)),
    h: a.h + b.h,
    r: a.r + b.r,
    d: a.d + b.d,
  };
}

export function sumLeaves(
  tree: PatchTree,
  patches: ReadonlyMap<PatchId, PatchEpi>,
  id: PatchId,
): PatchEpi {
  return leavesUnder(tree, id).reduce(
    (acc, leaf) => addEpi(acc, patches.get(leaf) ?? emptyEpi()),
    emptyEpi(),
  );
}

/** Exposed + infectious + hospitalized: people who can currently spread or need care. */
export function activeOf(state: PatchEpi): number {
  return (
    state.e.reduce((acc, value) => acc + value, 0) +
    state.i.reduce((acc, value) => acc + value, 0) +
    state.h
  );
}
