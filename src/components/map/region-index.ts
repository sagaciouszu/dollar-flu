import { lensValue, type MapLens } from "@/components/map/lenses";
import { formatCompact } from "@/lib/series";
import { activeOf } from "@/sim/aggregate";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

export interface RegionIndexEntry {
  id: PatchId;
  name: string;
  value: number;
  label: string;
}

export interface RegionIndexInput {
  nodes: PatchId[];
  tree: PatchTree;
  epiFor: (id: PatchId) => PatchEpi;
  lens: MapLens;
  capacityPer100k?: number;
  trust?: number;
  recoveredShare?: number;
  strain?: number;
  militarized?: boolean;
  limit?: number;
}

/** The unit a lens value is read in: cases per 100k, a share as percent, or an unrest score. */
export function lensValueLabel(lens: MapLens, value: number): string {
  if (lens === "infection") return `${formatCompact(Math.round(value))}/100k`;
  if (lens === "unrest") return `${Math.round(value * 100)}`;
  return `${Math.round(value * 100)}%`;
}

/**
 * The regions the active lens says matter most: the map's edge index. It
 * ranks by the same lensValue the choropleth paints with, so the list and the
 * fill can never disagree. A tie falls back to population, which keeps the
 * world-wide lenses (vaccine) from ranking by dictionary order.
 */
export function topRegions({
  nodes,
  tree,
  epiFor,
  lens,
  capacityPer100k = 0,
  trust = 0.5,
  recoveredShare = 0,
  strain = 0,
  militarized = false,
  limit = 5,
}: RegionIndexInput): RegionIndexEntry[] {
  return nodes
    .map((id) => {
      const state = epiFor(id);
      const population = Math.max(1, tree.nodes.get(id)?.population ?? 1);
      const value = lensValue(lens, {
        active: activeOf(state),
        hospitalized: state.h,
        capacity: (capacityPer100k * population) / 1e5,
        population,
        trust,
        recoveredShare,
        strain,
        militarized,
      });
      return { id, name: tree.nodes.get(id)?.name ?? id, value, population };
    })
    .sort(
      (a, b) => b.value - a.value || b.population - a.population || a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .map(({ id, name, value }) => ({ id, name, value, label: lensValueLabel(lens, value) }));
}
