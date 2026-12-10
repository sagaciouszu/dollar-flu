import type { ProjectedMap } from "@/components/map/projection";
import type { PatchId, PatchTree } from "@/sim/types";

/**
 * Region names on the map: one text style at every level, anchored above the
 * region's centroid. Size comes from the caller in map units, so the label
 * grows with zoom; `placed` is the shared declutter result.
 */
export function RegionLabels({
  ids,
  tree,
  centroids,
  projection,
  fontSize,
  offsetY = 12,
  placed,
}: {
  ids: readonly PatchId[];
  tree: PatchTree;
  centroids: Map<PatchId, [number, number]>;
  projection: ProjectedMap;
  /** Rendered font size in map units. */
  fontSize: number;
  /** Offset above the centroid, in map units. */
  offsetY?: number;
  /** Ids kept by the map's shared label layout; unset means keep all. */
  placed?: ReadonlySet<PatchId>;
}) {
  return (
    <>
      {ids.map((id) => {
        if (placed && !placed.has(id)) return null;
        const point = centroids.get(id);
        const projected = point ? projection(point) : null;
        if (!projected) return null;
        const name = tree.nodes.get(id)?.name ?? id;
        return (
          <text
            key={id}
            x={projected[0]}
            y={projected[1] - offsetY}
            textAnchor="middle"
            fontSize={fontSize}
            fill="#f4ffff"
            opacity={0.62}
            stroke="#0d0f10"
            strokeWidth={fontSize * 0.28}
            paintOrder="stroke"
            strokeLinejoin="round"
            className="font-display uppercase tracking-widest"
          >
            {name}
          </text>
        );
      })}
    </>
  );
}
