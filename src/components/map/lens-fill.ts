import { lensColor, lensValue, type MapLens } from "@/components/map/lenses";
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

/** The choropleth colour for one region under the active lens. */
export function lensFillFor(
  input: LensFillInput,
): (id: PatchId, state: PatchEpi, population: number) => string {
  return (_id, state, population) =>
    lensColor(
      input.lens,
      lensValue(input.lens, {
        active: activeOf(state),
        hospitalized: state.h,
        capacity: (input.capacityPer100k * population) / 1e5,
        population,
        trust: input.trust,
        recoveredShare: input.recoveredShare,
        strain: input.strain,
        militarized: input.militarized,
      }),
    );
}
