import type { OutbreakEngine } from "@/sim/engine";
import { activeKinds, combinedModifier, vaccineProtection } from "@/sim/interventions";
import type { DiseaseParams, InterventionKind, PatchEpi } from "@/sim/types";

export function patchRt(
  state: PatchEpi,
  population: number,
  params: DiseaseParams,
  contactModifier: number,
  /** Protected share of susceptibles (the vaccine susceptibility channel). */
  protection = 0,
): number {
  const n = Math.max(population, 1);
  const unprotected = 1 - Math.max(0, Math.min(1, protection));
  return params.r0 * (state.s / n) * contactModifier * unprotected;
}

export interface Attribution {
  kind: InterventionKind;
  deltaRt: number;
}

export function attribution(engine: OutbreakEngine): Attribution[] {
  const config = engine.configRef;
  const state = engine.aggregate("US");
  const population = engine.tree.nodes.get("US")?.population ?? 1;
  const protection = vaccineProtection(config, engine.day);
  const base = patchRt(
    state,
    population,
    config.params,
    combinedModifier(config, engine.day),
    protection,
  );
  return activeKinds(config, engine.day).map((kind) => {
    const without = combinedModifier(config, engine.day, kind);
    return {
      kind,
      deltaRt:
        base -
        patchRt(
          state,
          population,
          config.params,
          without,
          vaccineProtection(config, engine.day, kind),
        ),
    };
  });
}
