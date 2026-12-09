import type { OutbreakEngine } from "@/sim/engine";
import { activeKinds, combinedModifier } from "@/sim/interventions";
import type { DiseaseParams, InterventionKind, PatchEpi } from "@/sim/types";

/** Effective reproduction number in one patch: baseline R0, remaining susceptibles, contact measures. */
export function patchRt(
  state: PatchEpi,
  population: number,
  params: DiseaseParams,
  contactModifier: number,
): number {
  const n = Math.max(population, 1);
  return params.r0 * (state.s / n) * contactModifier;
}

export interface Attribution {
  kind: InterventionKind;
  deltaRt: number;
}

/** One-at-a-time removal: how much Rt each active intervention is currently removing. */
export function attribution(engine: OutbreakEngine): Attribution[] {
  const config = engine.configRef;
  const state = engine.aggregate("US");
  const population = engine.tree.nodes.get("US")?.population ?? 1;
  const base = patchRt(state, population, config.params, combinedModifier(config, engine.day));
  return activeKinds(config, engine.day).map((kind) => {
    const without = combinedModifier(config, engine.day, kind);
    return {
      kind,
      deltaRt: base - patchRt(state, population, config.params, without),
    };
  });
}
