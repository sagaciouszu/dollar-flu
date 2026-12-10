import type { Feature, Polygon } from "geojson";
import { useMemo } from "react";
import type { ProjectedMap } from "@/components/map/projection";
import {
  DARK_ZONE_SECTORS,
  DARK_ZONE_ZONE,
  DIVISION_PLAYSPACE,
  DIVISION_ZONES,
  WEST_SIDE_PIER,
} from "@/data/division";

const divisionFeature = (points: [number, number][]): Feature<Polygon> => ({
  type: "Feature",
  properties: {},
  geometry: { type: "Polygon", coordinates: [points] },
});
const PLAYSPACE_SHAPE = divisionFeature(DIVISION_PLAYSPACE.points);
const WEST_SIDE_PIER_SHAPE = divisionFeature(WEST_SIDE_PIER.points);
const DARK_ZONE_OUTLINE_SHAPE = divisionFeature(DARK_ZONE_ZONE.points);
const DARK_ZONE_SECTOR_SHAPES = DARK_ZONE_SECTORS.map((sector) => ({
  sector,
  feature: divisionFeature(sector.points),
}));

/**
 * The Division 1 overlay for the NYC view: playspace, West Side Pier, Dark
 * Zone sectors and outline, and the short zone names. Static geometry, so the
 * projected paths are memoized on the projection alone.
 */
export function DivisionOverlay({
  projection,
  inverse,
  fontPx = 8,
  placed,
}: {
  projection: ProjectedMap;
  inverse: number;
  /** Rendered font size in screen pixels; converted to map units here. */
  fontPx?: number;
  /** Zone ids kept by the map's shared label layout; unset means keep all. */
  placed?: ReadonlySet<string>;
}) {
  const playspacePath = useMemo(() => projection.path(PLAYSPACE_SHAPE), [projection]);
  const westSidePierPath = useMemo(() => projection.path(WEST_SIDE_PIER_SHAPE), [projection]);
  const darkZoneOutlinePath = useMemo(() => projection.path(DARK_ZONE_OUTLINE_SHAPE), [projection]);
  const darkZoneSectorPaths = useMemo(
    () => DARK_ZONE_SECTOR_SHAPES.map((s) => ({ id: s.sector.id, d: projection.path(s.feature) })),
    [projection],
  );

  return (
    <g className="pointer-events-none">
      <defs>
        <pattern
          id="dz-hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" fill="rgb(255 51 0 / 0.05)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgb(255 51 0 / 0.4)" strokeWidth="0.8" />
        </pattern>
      </defs>
      <path d={playspacePath} className="division-zone division-playspace" />
      <path d={westSidePierPath} className="division-zone division-pier" />
      {darkZoneSectorPaths.map((sector) => (
        <path key={sector.id} d={sector.d} className="division-sector" />
      ))}
      <path d={darkZoneOutlinePath} className="division-zone division-darkzone" />
      {DIVISION_ZONES.map((zone) => {
        if (placed && !placed.has(zone.id)) return null;
        const projected = projection(zone.label);
        if (!projected) return null;
        return (
          <text
            key={zone.id}
            x={projected[0]}
            y={projected[1]}
            textAnchor="middle"
            fontSize={fontPx * inverse}
            stroke="#0d0f10"
            strokeWidth={fontPx * inverse * 0.28}
            paintOrder="stroke"
            strokeLinejoin="round"
            className={`division-label division-label-${zone.id} font-display uppercase tracking-widest`}
          >
            {zone.short}
          </text>
        );
      })}
    </g>
  );
}
