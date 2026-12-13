// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import { lazy, type MouseEvent, type RefObject, Suspense } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { ChoroplethLayer } from "@/components/map/ChoroplethLayer";
import { DivisionOverlay } from "@/components/map/DivisionOverlay";
import { EventArcMark } from "@/components/map/EventArcMark";
import { HotspotLayer } from "@/components/map/HotspotLayer";
import {
  MarkerGlyph,
  POI_COLOR,
  POI_SHAPE,
  SEVERITY_COLOR,
  SEVERITY_SHAPE,
} from "@/components/map/markers";
import { pixiEnabled } from "@/components/map/pixi/pixi-flag";
import { RegionLabels } from "@/components/map/RegionLabels";
import { RoadsLayer } from "@/components/map/RoadsLayer";
import { SelectionReticle } from "@/components/map/SelectionReticle";
import { TravelArcs } from "@/components/map/TravelArcs";
import { HEIGHT, LEVEL_LABELS, type MapData, WIDTH } from "@/components/map/useMapData";
import type { MapZoom } from "@/components/map/useMapZoom";
import { NYC_POIS } from "@/data/pois";
import { markerPx } from "@/lib/regions";
import { zoomTransform } from "@/lib/zoom";
import type { Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

// Pixi is only fetched when the experimental renderer is on.
const PixiChoropleth = lazy(() =>
  import("@/components/map/pixi/PixiChoropleth").then((module) => ({
    default: module.PixiChoropleth,
  })),
);

export interface MapLayersProps {
  data: MapData;
  level: Level;
  tree: PatchTree;
  selected: PatchId | null;
  /** The region the index strip points at: a ring, not a selection. */
  highlighted?: PatchId | null;
  focusedMilestone: string | null;
  pulseMilestone?: string | null;
  onMilestoneSelect?: (id: string) => void;
  onSelect: (id: PatchId) => void;
  onHover: (id: PatchId | null, event?: MouseEvent) => void;
  /** The active lens fill for one region. */
  fillFor: (id: PatchId, state: PatchEpi, population: number) => string;
  dim: (kind: string) => string;
  clickSuppressed: () => boolean;
  view: MapZoom["view"];
  onPanBy: (dx: number, dy: number) => void;
  onZoomBy: (factor: number) => void;
  inverse: number;
  svgRef: RefObject<SVGSVGElement | null>;
  pointerHandlers: MapZoom["pointerHandlers"];
}

/** The SVG map layers only: basemap, choropleth, roads, overlay, arcs, hotspots, milestones and labels. */
export function MapLayers({
  data,
  level,
  tree,
  selected,
  highlighted = null,
  focusedMilestone,
  pulseMilestone,
  onMilestoneSelect,
  onSelect: select,
  onHover: handleHover,
  fillFor,
  dim,
  clickSuppressed,
  view,
  onPanBy,
  onZoomBy,
  inverse,
  svgRef,
  pointerHandlers,
}: MapLayersProps) {
  const { cash: cashRegime } = useSituationReadout();
  const {
    features,
    viewNodeIds: nodes,
    epiFor,
    projection,
    centroids,
    roadFlow,
    links: arcLinks,
    hotspots,
    milestones: visibleMilestones,
    labelLayout: mapLabels,
    labelIds,
    graticulePath,
    basemap,
    fontPx,
  } = data;

  if (pixiEnabled()) {
    return (
      <Suspense fallback={<div className="absolute inset-0" />}>
        <PixiChoropleth
          features={features}
          viewNodeIds={nodes}
          tree={tree}
          epiFor={epiFor}
          projection={projection}
          fillFor={fillFor}
          selected={selected}
          highlighted={highlighted}
          onSelect={select}
          onMilestoneSelect={onMilestoneSelect}
          pulseMilestone={pulseMilestone}
          onHover={(id, point) => handleHover(id, point as unknown as MouseEvent)}
          width={WIDTH}
          height={HEIGHT}
          globe={level === 0}
          mapData={data}
          level={level}
          view={view}
          onPanBy={onPanBy}
          onZoomBy={onZoomBy}
          cash={cashRegime}
        />
      </Suspense>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label={`${LEVEL_LABELS[level]} outbreak map`}
      {...pointerHandlers}
    >
      <g transform={zoomTransform(view, [WIDTH, HEIGHT])}>
        <path d={graticulePath} className="map-graticule" />
        {basemap && (
          <g className="pointer-events-none">
            {basemap.land.map((d) => (
              <path key={d.slice(0, 32)} d={d} className="basemap-fill" />
            ))}
            {/* County lines go under the water so they never mesh across
                the harbor; state lines stay above it, where they belong. */}
            <path d={basemap.countyBorders} className="basemap-county-border" />
            <path d={basemap.roads} className="basemap-roads" />
            <path d={basemap.water} className="basemap-water" />
            <path d={basemap.stateBorders} className="basemap-state-border" />
            {basemap.labels.map((label) => (
              <text
                key={label.text}
                x={label.point[0]}
                y={label.point[1]}
                textAnchor="middle"
                fontSize={fontPx * inverse}
                className={`basemap-label basemap-label-${label.kind} font-display uppercase tracking-widest`}
              >
                {label.text}
              </text>
            ))}
          </g>
        )}
        <ChoroplethLayer
          features={features}
          tree={tree}
          viewNodes={nodes}
          epiFor={epiFor}
          pathFor={projection.path}
          fillFor={fillFor}
          selected={selected}
          highlighted={highlighted}
          onSelect={select}
          onHover={handleHover}
        />
        {level === 1 && (
          <g className={dim("roads")}>
            <RoadsLayer projection={projection} states={features} tree={tree} flow={roadFlow} />
          </g>
        )}

        {level === 2 && (
          <g className={dim("division")}>
            <DivisionOverlay
              projection={projection}
              inverse={inverse}
              fontPx={fontPx}
              placed={mapLabels.get("division")}
            />
          </g>
        )}
        <g className={`pointer-events-none ${dim("travel")}`}>
          <TravelArcs links={arcLinks} />
        </g>
        {data.eventArc && (
          <EventArcMark from={data.eventArc.from} to={data.eventArc.to} inverse={inverse} />
        )}
        <g className={dim("hotspots")}>
          <HotspotLayer
            hotspots={hotspots}
            selected={selected}
            onSelect={select}
            onHover={handleHover}
            inverse={inverse}
            grow={markerPx(view.k) / 5}
            labelIds={mapLabels.get("hotspot")}
          />
        </g>
        {selected &&
          nodes.includes(selected) &&
          !focusedMilestone &&
          (() => {
            const point = centroids.get(selected);
            const projected = point ? projection(point) : null;
            return projected ? (
              <SelectionReticle point={projected} inverse={inverse} radius={13} />
            ) : null;
          })()}
        <g className={dim("milestones")}>
          {visibleMilestones.map((milestone) => {
            const point = milestone.point ?? centroids.get(milestone.patch);
            const projected = point ? projection(point) : null;
            if (!projected) return null;
            const focused = milestone.id === focusedMilestone;
            return (
              <g
                key={milestone.id}
                transform={`translate(${projected[0]},${projected[1]})`}
                className="map-hit cursor-pointer"
                onClick={() => {
                  if (!clickSuppressed()) onMilestoneSelect?.(milestone.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onMilestoneSelect?.(milestone.id);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Milestone: ${milestone.label}`}
              >
                {focused && <SelectionReticle point={[0, 0]} inverse={inverse} />}
                {milestone.id === pulseMilestone && (
                  <circle
                    r={markerPx(view.k) * inverse * 1.7}
                    className="hotspot-pulse"
                    fill="none"
                    stroke={SEVERITY_COLOR[milestone.severity]}
                    strokeWidth={1.2 * inverse}
                  />
                )}
                <MarkerGlyph
                  shape={SEVERITY_SHAPE[milestone.severity]}
                  color={SEVERITY_COLOR[milestone.severity]}
                  size={markerPx(view.k) * inverse}
                />
                {milestone.fresh && mapLabels.get("milestone")?.has(`${milestone.id}:new`) && (
                  <text
                    x={-6 * inverse}
                    y={-7 * inverse}
                    fontSize={Math.max(6, fontPx * 0.65) * inverse}
                    fill="#ff7f00"
                    className="font-data uppercase"
                  >
                    New
                  </text>
                )}
                {mapLabels.get("milestone")?.has(milestone.id) && (
                  <text
                    x={7 * inverse}
                    y={3 * inverse}
                    fontSize={fontPx * inverse}
                    fill={focused ? "#ff7f00" : "#f4ffff"}
                    opacity={focused ? 1 : 0.9}
                    stroke="#0d0f10"
                    strokeWidth={2.5 * inverse}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                    className="font-data uppercase"
                  >
                    {milestone.label.length > 26
                      ? `${milestone.label.slice(0, 26)}…`
                      : milestone.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {level < 2 && (
          <g className="pointer-events-none">
            <RegionLabels
              ids={labelIds}
              tree={tree}
              centroids={centroids}
              projection={projection}
              fontSize={fontPx * inverse}
              offsetY={12 * inverse}
              placed={mapLabels.get("region")}
            />
          </g>
        )}
        {level === 2 && (
          <>
            <g className={`pois pointer-events-none ${dim("pois")}`}>
              {NYC_POIS.map((poi) => {
                const point = projection([poi.lon, poi.lat]);
                if (!point) return null;
                return (
                  <g key={poi.id} transform={`translate(${point[0]},${point[1]})`}>
                    <MarkerGlyph
                      shape={POI_SHAPE[poi.kind]}
                      color={POI_COLOR[poi.kind]}
                      size={markerPx(view.k) * 0.85 * inverse}
                    />
                    {mapLabels.get("poi")?.has(poi.id) && (
                      <text
                        x={6 * inverse}
                        y={2.5 * inverse}
                        fontSize={fontPx * inverse}
                        fill="#f4ffff"
                        opacity={0.85}
                        stroke="#0d0f10"
                        strokeWidth={2.5 * inverse}
                        paintOrder="stroke"
                        strokeLinejoin="round"
                        className="font-data uppercase"
                      >
                        {poi.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
            <g className="pointer-events-none">
              <RegionLabels
                ids={nodes}
                tree={tree}
                centroids={centroids}
                projection={projection}
                fontSize={fontPx * inverse}
                offsetY={12 * inverse}
                placed={mapLabels.get("region")}
              />
            </g>
          </>
        )}
      </g>
      {selected && nodes.includes(selected) && (
        <text
          x={16}
          y={HEIGHT - 14}
          fontSize={22}
          fill="#f4ffff"
          opacity={0.16}
          className="pointer-events-none font-display uppercase tracking-widest"
        >
          {"Selected // "}
          {(tree.nodes.get(selected)?.name ?? selected).slice(0, 32)}
        </text>
      )}
    </svg>
  );
}
