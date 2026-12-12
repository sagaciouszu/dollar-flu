// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { MouseEvent } from "react";
import { HotspotGlyph } from "@/components/map/markers";
import { formatCompact } from "@/lib/series";
import { STATUS, statusOfLoad } from "@/lib/status";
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
  /** 1 / zoom scale, so markers keep a readable size while the map zooms. */
  inverse?: number;
  /** Extra scale so glyphs grow with zoom instead of staying at 5px. */
  grow?: number;
  /** Ids kept by the map's shared label layout. */
  labelIds?: ReadonlySet<PatchId>;
}

export function HotspotLayer({
  hotspots,
  selected,
  onSelect,
  onHover,
  inverse = 1,
  grow = 1,
  labelIds,
}: HotspotLayerProps) {
  return (
    <g className="hotspots">
      {hotspots
        .filter((spot) => spot.active > 0)
        .map((spot) => {
          return (
            <g
              key={spot.id}
              transform={`translate(${spot.point[0]},${spot.point[1]}) scale(${inverse * grow})`}
            >
              <HotspotGlyph
                active={spot.active}
                pressure={spot.pressure}
                growing={spot.growing}
                selected={spot.id === selected}
                label={labelIds?.has(spot.id) ? formatCompact(spot.active) : undefined}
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
                // Keyboard focus reveals the same readout as hover.
                onFocus={() => onHover?.(spot.id)}
                onBlur={() => onHover?.(null)}
                tabIndex={0}
                role="button"
                // Name + status + trend: the state never rides on colour alone.
                aria-label={`${spot.name} pin, ${STATUS[statusOfLoad(spot.pressure)].label}, ${
                  spot.growing ? "rising" : "steady"
                }`}
                className="map-hit cursor-pointer"
              />
            </g>
          );
        })}
    </g>
  );
}
