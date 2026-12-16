import { activeModifiers } from "@/sim/interventions";
import type { DiseaseParams, RunConfig } from "@/sim/types";

export function surgeOf(config: RunConfig, day: number): number {
  return activeModifiers(config, day).surge ?? 0;
}

export const SURGE_CAPACITY_MULTIPLIER = 1.5;

export function surgedCapacityPer100k(params: DiseaseParams, surge: number): number {
  return params.capacityPer100k * (1 + SURGE_CAPACITY_MULTIPLIER * surge);
}
