import { activeModifiers } from "@/sim/interventions";
import type { DiseaseParams, RunConfig } from "@/sim/types";

/** Hospital-surge strength active on a day: 0 when the measure is off. */
export function surgeOf(config: RunConfig, day: number): number {
  return activeModifiers(config, day).surge ?? 0;
}

/**
 * Bed capacity per 100k after hospital-surge measures - the engine's own math,
 * shared so every readout and the model agree on what "over capacity" means.
 */
export function surgedCapacityPer100k(params: DiseaseParams, surge: number): number {
  return params.capacityPer100k * (1 + 1.5 * surge);
}
