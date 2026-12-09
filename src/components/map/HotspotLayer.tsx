// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { MouseEvent } from "react";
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
}

export function HotspotLayer({
  hotspots,
  selected,
  onSelect,
  onHover,
  inverse = 1,
}: HotspotLayerProps) {
  return (
    <g className="hotspots">
      {hotspots
        .filter((spot) => spot.active > 0)
        .map((spot) => {
          const core = 2 + Math.min(10, spot.pressure * 10);
          const ring = core + 4;
          const color = spot.growing ? "#ff3300" : "#8cc83c";
          return (
            <g
              key={spot.id}
              transform={`translate(${spot.point[0]},${spot.point[1]}) scale(${inverse})`}
            >
              {spot.growing && (
                <circle r={ring} className="hotspot-pulse pointer-events-none" fill={color} />
              )}
              <circle
                r={ring}
                className="pointer-events-none"
                fill="none"
                stroke={color}
                strokeWidth={1.2}
                strokeOpacity={0.9}
              />
              <circle
                r={core}
                fill={spot.id === selected ? "#f4ffff" : "#ff7f00"}
                fillOpacity={0.9}
                stroke="#202226"
                strokeWidth={0.8}
              />
              {/* The hit area matches the visible ring, not just the small core. */}
              <circle
                r={ring}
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
                className="cursor-pointer"
              />
            </g>
          );
        })}
    </g>
  );
}
