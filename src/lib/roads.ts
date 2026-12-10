import { geoContains } from "d3-geo";
import type { Feature, FeatureCollection } from "geojson";
import type { TravelMatrix } from "@/sim/travel";
import type { PatchId } from "@/sim/types";

/** Per-state domestic flow, normalized to 0..1 by the busiest state. */
export function roadFlowShares(matrix: TravelMatrix): Map<PatchId, number> {
  const totals = new Map<PatchId, number>();
  for (const [from, row] of matrix) {
    for (const [to, weight] of row) {
      if (from === to || weight <= 0) continue;
      totals.set(from, (totals.get(from) ?? 0) + weight);
      totals.set(to, (totals.get(to) ?? 0) + weight);
    }
  }
  const max = Math.max(0, ...totals.values());
  return new Map([...totals].map(([id, value]) => [id, max > 0 ? value / max : 0]));
}

function bboxOf(feature: Feature): [number, number, number, number] {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const walk = (node: unknown): void => {
    if (!Array.isArray(node)) return;
    if (typeof node[0] === "number" && typeof node[1] === "number") {
      const [x, y] = node as [number, number];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      return;
    }
    for (const child of node) walk(child);
  };
  const geometry = feature.geometry as { coordinates?: unknown } | null;
  walk(geometry?.coordinates);
  return [minX, minY, maxX, maxY];
}

/**
 * Assigns each polyline to the state containing its midpoint. State features
 * are the same TopoJSON the map draws, so the assignment lines up with the
 * projection by construction; the bbox test keeps geoContains calls few.
 */
export function groupLinesByState(
  lines: readonly (readonly [number, number][])[],
  states: FeatureCollection,
): Map<string, [number, number][][]> {
  const boxes = states.features.map((feature) => ({ feature, box: bboxOf(feature) }));
  const out = new Map<string, [number, number][][]>();
  for (const line of lines) {
    const mid = line[Math.floor(line.length / 2)];
    if (!mid) continue;
    const hit = boxes.find(
      ({ feature, box }) =>
        mid[0] >= box[0] &&
        mid[0] <= box[2] &&
        mid[1] >= box[1] &&
        mid[1] <= box[3] &&
        geoContains(feature, [mid[0], mid[1]]),
    );
    if (!hit) continue;
    const id = String(hit.feature.id ?? "");
    if (!id) continue;
    const list = out.get(id) ?? [];
    list.push(line.map(([x, y]) => [x, y] as [number, number]));
    out.set(id, list);
  }
  return out;
}
