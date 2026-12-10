// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { Feature, FeatureCollection, MultiLineString, MultiPolygon } from "geojson";
import { Map as MapIcon, Maximize, Minimize, Minus, Plus, Scan } from "lucide-react";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { ChoroplethLayer } from "@/components/map/ChoroplethLayer";
import { DivisionOverlay } from "@/components/map/DivisionOverlay";
import { HotspotLayer, type HotspotMarker } from "@/components/map/HotspotLayer";
import { MapLegend } from "@/components/map/MapLegend";
import {
  MarkerGlyph,
  POI_COLOR,
  POI_SHAPE,
  SEVERITY_COLOR,
  SEVERITY_SHAPE,
} from "@/components/map/markers";
import {
  nycProjection,
  type ProjectedMap,
  usProjection,
  worldProjection,
} from "@/components/map/projection";
import { RegionLabels } from "@/components/map/RegionLabels";
import { RoadsLayer } from "@/components/map/RoadsLayer";
import { SelectionReticle } from "@/components/map/SelectionReticle";
import { type ArcLink, TravelArcs } from "@/components/map/TravelArcs";
import { useMapZoom } from "@/components/map/useMapZoom";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DIVISION_ZONES } from "@/data/division";
import { nycBoroughFeatures, patchCentroids, usStateFeatures, worldFeatures } from "@/data/geo";
import nycBasemap from "@/data/nyc-basemap.json";
import { NYC_POIS } from "@/data/pois";
import {
  labelPx,
  layoutMapLabels,
  type MapLabel,
  markerPx,
  prioritizeLabelIds,
} from "@/lib/regions";
import { formatCompact } from "@/lib/series";
import { viewToFrame, zoomTransform } from "@/lib/zoom";
import { activeOf } from "@/sim/aggregate";
import { patchRt } from "@/sim/rt";
import { viewNodes } from "@/sim/tree";
import type {
  DiseaseParams,
  EventSeverity,
  Level,
  PatchEpi,
  PatchId,
  PatchTree,
} from "@/sim/types";

const WIDTH = 960;
const HEIGHT = 540;

export interface LonLatLink {
  from: [number, number];
  to: [number, number];
  weight: number;
}

export interface MapMilestone {
  id: string;
  patch: PatchId;
  label: string;
  severity: EventSeverity;
  level: Level;
  /** Exact [lon, lat] when the story sits at a known spot inside the patch. */
  point?: [number, number];
  /** Created on the current simulation day - marked with a NEW tag. */
  fresh?: boolean;
}

export interface MapPanelProps {
  tree: PatchTree;
  level: Level;
  epiFor: (id: PatchId) => PatchEpi;
  params?: DiseaseParams;
  /** Contact modifier from active measures, so map Rt matches the KPI readout. */
  contactModifier?: number;
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  onLevelChange: (level: Level) => void;
  links?: LonLatLink[];
  /** Normalized domestic flow per patch, used to shade the interstate layer. */
  roadFlow?: ReadonlyMap<PatchId, number>;
  milestones?: MapMilestone[];
  focusedMilestone?: string | null;
  onMilestoneSelect?: (id: string) => void;
  /** Full-screen map state: hides the surrounding layout and shows the title stack. */
  focused?: boolean;
  onToggleFocus?: () => void;
}

const LEVEL_LABELS: Record<Level, string> = {
  0: "World",
  1: "United States",
  2: "New York City",
};

interface BasemapLabel {
  text: string;
  lon: number;
  lat: number;
  kind: "state" | "county" | "city";
}

interface BasemapData {
  land: FeatureCollection;
  water: Feature<MultiPolygon>;
  countyBorders: Feature<MultiLineString>;
  stateBorders: Feature<MultiLineString>;
  roads: Feature<MultiLineString>;
  labels: BasemapLabel[];
}

/** Preprocessed TIGER geometry, see scripts/build-nyc-basemap.ts. */
const BASEMAP = nycBasemap as unknown as BasemapData;

// Which POI keeps its name when two labels cannot share the same space.
const POI_PRIORITY: Record<string, number> = { hub: 0, hospital: 1, airport: 2, vault: 3 };

const EMPTY_FLOW: ReadonlyMap<PatchId, number> = new Map();

export function MapPanel({
  tree,
  level,
  epiFor,
  params,
  contactModifier = 1,
  selected,
  onSelect,
  onLevelChange,
  links = [],
  roadFlow = EMPTY_FLOW,
  milestones = [],
  focusedMilestone = null,
  onMilestoneSelect,
  focused = false,
  onToggleFocus,
}: MapPanelProps) {
  const features = useMemo(
    () => (level === 0 ? worldFeatures() : level === 1 ? usStateFeatures() : nycBoroughFeatures()),
    [level],
  );
  const projection: ProjectedMap = useMemo(
    () =>
      level === 0
        ? worldProjection(WIDTH, HEIGHT)
        : level === 1
          ? usProjection(WIDTH, HEIGHT, usStateFeatures())
          : nycProjection(WIDTH, HEIGHT, nycBoroughFeatures()),
    [level],
  );

  const nodes = viewNodes(tree, level);
  const centroids = useMemo(() => patchCentroids(tree), [tree]);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ id: PatchId; x: number; y: number } | null>(null);
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(() => new Set());
  const zoom = useMapZoom({ level, svgRef, width: WIDTH, height: HEIGHT });
  const { view, inverse } = zoom;

  // A new level is a new map: a leftover zoom window would open it in a corner.
  useEffect(() => {
    // Referenced so the dependency is honest: the reset is triggered by `level`.
    void level;
    setHover(null);
  }, [level]);

  // Legend-driven layer switches: a hidden layer is dimmed to the background.
  const dim = (kind: string) =>
    `transition-opacity duration-200 ${hiddenLayers.has(kind) ? "opacity-20" : ""}`;
  const toggleLayer = (kind: string) =>
    setHiddenLayers((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const handleHover = (id: PatchId | null, event?: MouseEvent) => {
    if (!id) {
      setHover(null);
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    setHover({
      id,
      x: event ? event.clientX - (rect?.left ?? 0) : 24,
      y: event ? event.clientY - (rect?.top ?? 0) : 24,
    });
  };

  const select = (id: PatchId) => {
    if (!zoom.clickSuppressed()) onSelect(id);
  };

  // Expensive per-day derivations: hover and zoom re-renders must not rebuild
  // them, so they are memoized on the data they actually read.
  const { nodeStats, allHotspots } = useMemo(() => {
    const stats: { id: PatchId; active: number; population: number }[] = [];
    const spots: HotspotMarker[] = [];
    for (const id of nodes) {
      const state = epiFor(id);
      const population = Math.max(1, tree.nodes.get(id)?.population ?? 1);
      const capacity = params ? (params.capacityPer100k * population) / 1e5 : 0;
      const rt = params ? patchRt(state, population, params, contactModifier) : 1;
      const active = activeOf(state);
      const point = centroids.get(id);
      const projected = point ? projection(point) : null;
      if (projected) {
        spots.push({
          id,
          name: tree.nodes.get(id)?.name ?? id,
          point: projected,
          active,
          pressure: capacity > 0 ? state.h / capacity : 0,
          growing: rt > 1,
        });
      }
      stats.push({ id, active, population });
    }
    return { nodeStats: stats, allHotspots: spots };
  }, [nodes, epiFor, params, contactModifier, tree, centroids, projection]);

  // Worlds do not get the same detail as a city: cap markers per level and
  // only pulse the few most active - hundreds of animated markers are heavy.
  const markerCap = level === 0 ? 8 : level === 1 ? 12 : allHotspots.length;
  const hotspots = useMemo(
    () =>
      [...allHotspots]
        .sort((a, b) => b.active - a.active)
        .slice(0, markerCap)
        .map((spot, index) => ({ ...spot, growing: spot.growing && index < 3 })),
    [allHotspots, markerCap],
  );

  const visibleMilestones = milestones.filter((milestone) => milestone.level <= level);

  // Zoom-adaptive detail: text and markers keep their screen size while the
  // geometry zooms, and a closer view is allowed to carry more labels.
  // Path strings are pure functions of the projection and the static geometry:
  // memoize them so hover and zoom re-renders never re-project the map.
  const graticulePath = useMemo(() => projection.graticule(), [projection]);
  const basemap = useMemo(() => {
    if (level !== 2) return null;
    return {
      land: BASEMAP.land.features.map((feature) => projection.path(feature)),
      water: projection.path(BASEMAP.water),
      countyBorders: projection.path(BASEMAP.countyBorders),
      stateBorders: projection.path(BASEMAP.stateBorders),
      roads: projection.path(BASEMAP.roads),
      labels: BASEMAP.labels.flatMap((label) => {
        const point = projection([label.lon, label.lat]);
        return point ? [{ ...label, point }] : [];
      }),
    };
  }, [level, projection]);
  // The Division overlay only exists on the NYC view: don't project it elsewhere.
  // Same labeling convention at every level: name what the view actually shows
  // - the busiest regions first, then the most populous - plus the origin.
  const labelIds: PatchId[] = useMemo(
    () =>
      level < 2
        ? prioritizeLabelIds(nodeStats, {
            cap: (level === 0 ? 8 : 12) * (view.k >= 1.6 ? 2 : 1),
            origin: level === 0 ? "US" : "US-NY",
          })
        : [],
    [level, nodeStats, view.k],
  );

  // One label pass for every class on the map, in final viewBox units: region
  // names claim space first, then milestones, hotspot values, POIs and the
  // Division names. Font sizes grow with zoom, so zooming in reveals detail
  // instead of keeping everything at 8px.
  const fontPx = labelPx(view.k);
  const mapLabels = useMemo(() => {
    const inputs: MapLabel[] = [];
    // The layout works in viewBox units: u is one screen pixel, labelFont the
    // text height in the same space.
    const u = inverse * view.k;
    const labelFont = fontPx * u;
    const at = (point: [number, number]) => viewToFrame(view, [WIDTH, HEIGHT], point);

    const regionIds = level < 2 ? labelIds : nodes;
    for (const id of regionIds) {
      const point = centroids.get(id);
      const projected = point ? projection(point) : null;
      if (!projected) continue;
      const name = tree.nodes.get(id)?.name ?? id;
      const text =
        level === 1
          ? id.replace("US-", "")
          : level === 0 && name.length > 16
            ? `${name.slice(0, 16)}\u2026`
            : name;
      const [x, y] = at(projected);
      inputs.push({
        id,
        kind: "region",
        x,
        y: y - 12 * u,
        text,
        fontPx: labelFont,
        anchor: "middle",
      });
    }

    const severityRank: Record<EventSeverity, number> = {
      danger: 0,
      warning: 1,
      success: 2,
      info: 3,
    };
    const orderedMilestones = [...visibleMilestones].sort(
      (a, b) =>
        (a.id === focusedMilestone ? -1 : b.id === focusedMilestone ? 1 : 0) ||
        severityRank[a.severity] - severityRank[b.severity] ||
        Number(b.fresh) - Number(a.fresh),
    );
    for (const milestone of orderedMilestones) {
      const point = milestone.point ?? centroids.get(milestone.patch);
      const projected = point ? projection(point) : null;
      if (!projected) continue;
      const [x, y] = at(projected);
      if (milestone.fresh) {
        inputs.push({
          id: `${milestone.id}:new`,
          kind: "milestone",
          x: x - 6 * u,
          y: y - 7 * u,
          text: "NEW",
          fontPx: Math.max(6, fontPx * 0.65) * u,
          anchor: "middle",
        });
      }
      inputs.push({
        id: milestone.id,
        kind: "milestone",
        x: x + 7 * u,
        y: y + 3 * u,
        text:
          milestone.label.length > 26 ? `${milestone.label.slice(0, 26)}\u2026` : milestone.label,
        fontPx: labelFont,
        anchor: "start",
      });
    }

    if (view.k >= 2) {
      for (const spot of hotspots.slice(0, 6)) {
        const [x, y] = at(spot.point);
        inputs.push({
          id: spot.id,
          kind: "hotspot",
          x: x + 18 * u,
          y,
          text: formatCompact(spot.active),
          fontPx: labelFont,
          anchor: "start",
        });
      }
    }

    if (level === 2) {
      for (const poi of [...NYC_POIS].sort(
        (a, b) => (POI_PRIORITY[a.kind] ?? 9) - (POI_PRIORITY[b.kind] ?? 9),
      )) {
        const projected = projection([poi.lon, poi.lat]);
        if (!projected) continue;
        const [x, y] = at(projected);
        inputs.push({
          id: poi.id,
          kind: "poi",
          x: x + 6 * u,
          y: y + 3 * u,
          text: poi.name,
          fontPx: labelFont,
          anchor: "start",
        });
      }
      for (const zone of DIVISION_ZONES) {
        const projected = projection(zone.label);
        if (!projected) continue;
        const [x, y] = at(projected);
        inputs.push({
          id: zone.id,
          kind: "division",
          x,
          y,
          text: zone.short,
          fontPx: labelFont,
          anchor: "middle",
        });
      }
    }

    return layoutMapLabels(inputs);
  }, [
    level,
    view,
    fontPx,
    tree,
    centroids,
    projection,
    nodes,
    labelIds,
    inverse,
    visibleMilestones,
    focusedMilestone,
    hotspots,
  ]);

  const arcLinks: ArcLink[] = useMemo(
    () =>
      links.flatMap((link) => {
        const from = projection(link.from);
        const to = projection(link.to);
        return from && to ? [{ from, to, weight: link.weight }] : [];
      }),
    [links, projection],
  );

  const hovered = hover ? { node: tree.nodes.get(hover.id), state: epiFor(hover.id) } : null;
  const hoveredPopulation = hover ? Math.max(1, tree.nodes.get(hover.id)?.population ?? 1) : 1;
  const hoveredRt =
    hovered && params ? patchRt(hovered.state, hoveredPopulation, params, contactModifier) : null;
  const hoveredCapacity = params ? (params.capacityPer100k * hoveredPopulation) / 1e5 : 0;

  return (
    <Frame stacked dense className="min-h-0 flex-1">
      <FrameHeader>
        <SectionHeading
          icon={MapIcon}
          title="Outbreak Map"
          right={<span>{LEVEL_LABELS[level]}</span>}
        />
      </FrameHeader>
      <FramePanel className="flex min-h-0 flex-1 flex-col gap-3">
        <Tabs
          value={String(level)}
          onValueChange={(value) => onLevelChange(Number(value) as Level)}
        >
          <TabsList>
            <TabsTrigger value="0">World</TabsTrigger>
            <TabsTrigger value="1">United States</TabsTrigger>
            <TabsTrigger value="2">New York City</TabsTrigger>
          </TabsList>
        </Tabs>
        {features.features.length === 0 ? (
          <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
            No map data for this level.
          </div>
        ) : (
          <div
            ref={containerRef}
            className="map-field relative min-h-72 flex-1 border border-border/40"
          >
            <span className="shd-corner hud-map-corner shd-corner-tl" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-tr" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-bl" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-br" aria-hidden="true" />
            <span className="hud-map-ticks" aria-hidden="true" />
            <span className="hud-meta pointer-events-none absolute top-1 left-2 z-10">
              {LEVEL_LABELS[level]} {"//"} {nodes.length} REGIONS {"//"} x{view.k.toFixed(1)}
            </span>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
              preserveAspectRatio="xMidYMid meet"
              role="group"
              aria-label={`${LEVEL_LABELS[level]} outbreak map`}
              {...zoom.pointerHandlers}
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
                  selected={selected}
                  onSelect={select}
                  onHover={handleHover}
                />
                {level === 1 && (
                  <g className={dim("roads")}>
                    <RoadsLayer
                      projection={projection}
                      states={features}
                      tree={tree}
                      flow={roadFlow}
                    />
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
                          if (!zoom.clickSuppressed()) onMilestoneSelect?.(milestone.id);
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
                        <MarkerGlyph
                          shape={SEVERITY_SHAPE[milestone.severity]}
                          color={SEVERITY_COLOR[milestone.severity]}
                          size={markerPx(view.k) * inverse}
                        />
                        {milestone.fresh &&
                          mapLabels.get("milestone")?.has(`${milestone.id}:new`) && (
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
            <div
              key={level}
              className="map-scanline pointer-events-none absolute inset-0"
              aria-hidden="true"
            />
            {focused && (
              <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex flex-col items-center gap-1">
                <span className="border border-border bg-popover px-5 py-1 font-display text-lg font-semibold uppercase tracking-widest">
                  Outbreak Map
                </span>
                <span className="flex items-center gap-1.5 border border-border bg-popover px-3 py-0.5 font-data text-xs uppercase tracking-widest text-muted-foreground">
                  <MapIcon className="size-3 text-primary" aria-hidden="true" />
                  {LEVEL_LABELS[level]} {"//"} {nodes.length} regions
                </span>
              </div>
            )}

            <div className="absolute top-2 right-2 flex flex-col gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom in"
                onClick={() => zoom.zoomBy(1.4)}
              >
                <Plus aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom out"
                onClick={() => zoom.zoomBy(1 / 1.4)}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="Reset zoom" onClick={zoom.reset}>
                <Scan aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={focused ? "Exit map focus" : "Focus map"}
                aria-pressed={focused}
                onClick={onToggleFocus}
              >
                {focused ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              </Button>
            </div>

            {hovered && hover && (
              <div
                className="pointer-events-none absolute z-10 w-52 border border-border bg-popover p-2 text-xs"
                style={{
                  left: Math.max(
                    0,
                    Math.min(hover.x + 12, (containerRef.current?.clientWidth ?? 640) - 220),
                  ),
                  top: Math.max(
                    0,
                    Math.min(hover.y + 12, (containerRef.current?.clientHeight ?? 380) - 170),
                  ),
                }}
              >
                <div className="font-display text-sm font-semibold uppercase tracking-tight">
                  {hovered.node?.name ?? hover.id}
                </div>
                <dl className="grid grid-cols-2 gap-x-2 text-muted-foreground">
                  <dt>Active</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(activeOf(hovered.state))}
                  </dd>
                  {hoveredRt !== null && (
                    <>
                      <dt>Rt</dt>
                      <dd
                        className={`text-right font-data tabular-nums ${hoveredRt > 1 ? "text-destructive" : "text-success"}`}
                      >
                        {hoveredRt.toFixed(2)}
                      </dd>
                    </>
                  )}
                  <dt>Hospitalized</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hovered.state.h)}
                    {hoveredCapacity > 0 && (
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatCompact(hoveredCapacity)}
                      </span>
                    )}
                  </dd>
                  <dt>Deaths</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hovered.state.d)}
                  </dd>
                  <dt>Population</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hoveredPopulation)}
                  </dd>
                </dl>
              </div>
            )}
            <div className="absolute right-2 bottom-2">
              <MapLegend
                level={level}
                hidden={hiddenLayers}
                onToggle={toggleLayer}
                hasLinks={arcLinks.length > 0}
                hasMilestones={visibleMilestones.length > 0}
                hotspots={{
                  count: hotspots.length,
                  growing: hotspots.filter((spot) => spot.growing).length,
                  over: hotspots.filter((spot) => spot.pressure > 1).length,
                }}
              />
            </div>
          </div>
        )}
      </FramePanel>
    </Frame>
  );
}
