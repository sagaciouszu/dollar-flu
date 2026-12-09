import type { ProjectedMap } from "@/components/map/projection";
import type { PatchId, PatchTree } from "@/sim/types";

/**
 * Region names on the map: one text style at every level, anchored above the
 * region's centroid. `shorten` only changes the wording (state codes, ellipses),
 * never the placement, so a label never jumps when the level changes.
 */
export function RegionLabels({
  ids,
  tree,
  centroids,
  projection,
  inverse,
  shorten,
}: {
  ids: readonly PatchId[];
  tree: PatchTree;
  centroids: Map<PatchId, [number, number]>;
  projection: ProjectedMap;
  inverse: number;
  shorten?: (id: PatchId, name: string) => string;
}) {
  return (
    <>
      {ids.map((id) => {
        const point = centroids.get(id);
        const projected = point ? projection(point) : null;
        if (!projected) return null;
        const name = tree.nodes.get(id)?.name ?? id;
        return (
          <text
            key={id}
            x={projected[0]}
            y={projected[1] - 12 * inverse}
            textAnchor="middle"
            fontSize={9 * inverse}
            fill="#f4ffff"
            opacity={0.55}
            className="font-display uppercase tracking-widest"
          >
            {shorten ? shorten(id, name) : name}
          </text>
        );
      })}
    </>
  );
}
