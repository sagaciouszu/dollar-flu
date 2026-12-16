import { lensColor, lensDef, lensValue, type MapLens } from "@/components/map/lenses";
import { activeOf } from "@/sim/aggregate";
import type { PatchEpi, PatchId } from "@/sim/types";

export interface LensFillInput {
  lens: MapLens;
  capacityPer100k: number;
  trust: number;
  recoveredShare: number;
  strain: number;
  militarized: boolean;
}

/** The lens value for one region, read from state the run already holds. */
export function lensValueFor(
  input: LensFillInput,
): (id: PatchId, state: PatchEpi, population: number) => number {
  return (_id, state, population) =>
    lensValue(input.lens, {
      active: activeOf(state),
      hospitalized: state.h,
      capacity: (input.capacityPer100k * population) / 1e5,
      population,
      trust: input.trust,
      recoveredShare: input.recoveredShare,
      strain: input.strain,
      militarized: input.militarized,
    });
}

/** The choropleth colour for one region under the active lens. */
export function lensFillFor(
  input: LensFillInput,
): (id: PatchId, state: PatchEpi, population: number) => string {
  const valueFor = lensValueFor(input);
  return (id, state, population) => lensColor(input.lens, valueFor(id, state, population));
}

/**
 * Whether a region is critical under the active lens. The map draws a ring as
 * well as the fill, so a critical patch is never colour alone.
 */
export function lensCriticalFor(
  input: LensFillInput,
): (id: PatchId, state: PatchEpi, population: number) => boolean {
  const threshold = lensDef(input.lens).criticalAt;
  if (threshold === undefined) return () => false;
  const valueFor = lensValueFor(input);
  return (id, state, population) => valueFor(id, state, population) >= threshold;
}
