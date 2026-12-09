// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { Feature, FeatureCollection } from "geojson";
import { type MouseEvent, useMemo } from "react";
import { prevalenceColor } from "@/components/map/colors";
import { activeOf } from "@/sim/aggregate";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

interface ChoroplethLayerProps {
  features: FeatureCollection;
  tree: PatchTree;
  viewNodes: PatchId[];
  epiFor: (id: PatchId) => PatchEpi;
  pathFor: (feature: Feature) => string;
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  onHover?: (id: PatchId | null, event?: MouseEvent) => void;
  /** 1 / zoom scale, so the reticle's dash pattern stays screen-sized. */
  inverse?: number;
}

export function ChoroplethLayer({
  features,
  tree,
  viewNodes,
  epiFor,
  pathFor,
  selected,
  onSelect,
  onHover,
  inverse = 1,
}: ChoroplethLayerProps) {
  // Geometry is static per level; memoize it so tick updates and hover
  // re-renders only recompute the colours.
  const regions = useMemo(() => {
    const byGeoKey = new Map<string, PatchId>();
    for (const id of viewNodes) {
      const geoKey = tree.nodes.get(id)?.geoKey;
      if (geoKey) byGeoKey.set(geoKey, id);
    }
    return features.features.flatMap((f) => {
      const geoKey = f.id === undefined || f.id === null ? "" : String(f.id);
      const patchId = byGeoKey.get(geoKey);
      if (!patchId) return [];
      const node = tree.nodes.get(patchId);
      return [
        {
          patchId,
          path: pathFor(f),
          name: node?.name ?? patchId,
          population: node?.population ?? 0,
        },
      ];
    });
  }, [features, pathFor, tree, viewNodes]);

  return (
    <g className="choropleth">
      {regions.map((region) => {
        const state = epiFor(region.patchId);
        const per100k = region.population > 0 ? (activeOf(state) / region.population) * 1e5 : 0;
        return (
          <g key={region.patchId}>
            <path
              d={region.path}
              className={`map-region${region.patchId === selected ? " selected" : ""}`}
              fill={prevalenceColor(per100k)}
              tabIndex={0}
              role="button"
              aria-label={region.name}
              onClick={() => onSelect(region.patchId)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(region.patchId);
                }
              }}
              onMouseEnter={(event) => onHover?.(region.patchId, event)}
              onMouseMove={(event) => onHover?.(region.patchId, event)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(region.patchId)}
              onBlur={() => onHover?.(null)}
            />
            {region.patchId === selected && (
              <path
                d={region.path}
                className="map-reticle"
                strokeDasharray={`${6 * inverse} ${4 * inverse}`}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}
