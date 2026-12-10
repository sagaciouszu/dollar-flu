import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import type { ProjectedMap } from "@/components/map/projection";
import interstates from "@/data/interstates.json";
import { groupLinesByState } from "@/lib/roads";
import type { PatchId, PatchTree } from "@/sim/types";

const LINES = interstates as [number, number][][];

interface RoadsLayerProps {
  projection: ProjectedMap;
  states: FeatureCollection;
  tree: PatchTree;
  /** Normalized domestic flow per patch, 0..1: brighter where traffic exists. */
  flow: ReadonlyMap<PatchId, number>;
}

/**
 * The interstate substrate under the signal layers: real road geometry from
 * Census TIGERweb, simplified to a hairline network. Opacity follows the
 * domestic travel matrix, so a road is brighter where flow exists. No labels,
 * no animation, never interactive.
 */
export function RoadsLayer({ projection, states, tree, flow }: RoadsLayerProps) {
  const roads = useMemo(() => {
    const patchByGeo = new Map<string, PatchId>();
    for (const node of tree.nodes.values()) {
      if (node.geoKey) patchByGeo.set(node.geoKey, node.id);
    }
    return [...groupLinesByState(LINES, states)].flatMap(([fips, lines]) => {
      const patch = patchByGeo.get(fips);
      const d = lines
        .map((line) =>
          projection.path({
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates: line },
          }),
        )
        .join(" ");
      if (!d) return [];
      return [{ key: patch ?? fips, d, share: patch ? (flow.get(patch) ?? 0) : 0 }];
    });
  }, [projection, states, tree, flow]);

  return (
    <g className="map-roads pointer-events-none">
      {roads.map((road) => (
        <path key={road.key} d={road.d} opacity={0.12 + 0.22 * road.share} />
      ))}
    </g>
  );
}
