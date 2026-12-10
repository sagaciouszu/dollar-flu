// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { MouseEvent } from "react";
import { HotspotGlyph } from "@/components/map/markers";
import { formatCompact } from "@/lib/series";
import type { PatchId } from "@/sim/types";

export interface HotspotMarker {
  id: PatchId;
  name: string;
  point: [number, number];
  active: number;
  /** Hospital load, 0..1+ of capacity. */
  pressure: number;
  /** Rt above 1: the outbreak is growing here. */
  growing: boolean;
}

interface HotspotLayerProps {
  hotspots: HotspotMarker[];
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  onHover?: (id: PatchId | null, event?: MouseEvent) => void;
  /** 1 / zoom scale, so markers stay screen-sized while the map zooms. */
  inverse?: number;
  /** Zoomed in far enough that the active-case value can sit beside the ring. */
  showLabels?: boolean;
}

export function HotspotLayer({
  hotspots,
  selected,
  onSelect,
  onHover,
  inverse = 1,
  showLabels = false,
}: HotspotLayerProps) {
  return (
    <g className="hotspots">
      {hotspots
        .filter((spot) => spot.active > 0)
        .map((spot, index) => {
          return (
            <g
              key={spot.id}
              transform={`translate(${spot.point[0]},${spot.point[1]}) scale(${inverse})`}
            >
              <HotspotGlyph
                active={spot.active}
                pressure={spot.pressure}
                growing={spot.growing}
                selected={spot.id === selected}
                label={showLabels && index < 6 ? formatCompact(spot.active) : undefined}
              />
              {/* Generous hit area across the whole glyph. */}
              <circle
                r={14}
                fill="transparent"
                onClick={() => onSelect(spot.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(spot.id);
                  }
                }}
                onMouseEnter={(event) => onHover?.(spot.id, event)}
                onMouseLeave={() => onHover?.(null)}
                tabIndex={0}
                role="button"
                aria-label={`${spot.name} hotspot`}
                className="map-hit cursor-pointer"
              />
            </g>
          );
        })}
    </g>
  );
}
