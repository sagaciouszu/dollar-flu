import type { RunConfig } from "@/sim/types";

const SEED_SPACE = 2_147_483_647;

/** A fresh 31-bit seed for a new run. A shared run keeps the seed it was shared with. */
export function newSeed(): number {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
    return value % SEED_SPACE;
  }
  return Date.now() % SEED_SPACE;
}

export function withFreshSeed(config: RunConfig, seed?: number): RunConfig {
  return { ...config, seed: seed ?? newSeed() };
}

/** Deep copy of a config (structuredClone) so the start state is never mutated by the run. */
export function cloneConfig(config: RunConfig): RunConfig {
  return structuredClone(config);
}
