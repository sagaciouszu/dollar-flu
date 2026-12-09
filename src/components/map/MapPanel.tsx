// biome-ignore-all lint/a11y/useSemanticElements: interactive SVG map elements cannot be <button>
import type { Feature, Polygon } from "geojson";
import { Map as MapIcon, Maximize, Minimize, Minus, Plus, Scan } from "lucide-react";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { ChoroplethLayer } from "@/components/map/ChoroplethLayer";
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
import { type ArcLink, TravelArcs } from "@/components/map/TravelArcs";
import { Frame, FrameHeader, FramePanel } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DARK_ZONE_SECTORS,
  DARK_ZONE_ZONE,
  DIVISION_PLAYSPACE,
  DIVISION_ZONES,
  WEST_SIDE_PIER,
} from "@/data/division";
import {
  nycBoroughFeatures,
  nycContextCounties,
  nycContextLand,
  patchCentroids,
  usStateFeatures,
  worldFeatures,
} from "@/data/geo";
import { NYC_POIS } from "@/data/pois";
import { declutterLabels, type LabelBox, prioritizeLabelIds } from "@/lib/regions";
import { formatCompact } from "@/lib/series";
import {
  clampPan,
  IDENTITY_ZOOM,
  viewBoxPoint,
  type ZoomView,
  zoomAt,
  zoomTransform,
} from "@/lib/zoom";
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

// Which POI keeps its name when two labels cannot share the same space.
const POI_PRIORITY: Record<string, number> = { hub: 0, hospital: 1, airport: 2, vault: 3 };

/**
 * Region names on the map: one text style at every level, anchored above the
 * region's centroid. `shorten` only changes the wording (state codes, ellipses),
 * never the placement, so a label never jumps when the level changes.
 */
function RegionLabels({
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

// The Division overlay is static geometry: build its GeoJSON once per module.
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
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [hover, setHover] = useState<{ id: PatchId; x: number; y: number } | null>(null);
  const [view, setView] = useState<ZoomView>(IDENTITY_ZOOM);
  const [highlight, setHighlight] = useState<string | null>(null);
  // A new level is a new map: a leftover zoom window would open it in a corner.
  useEffect(() => {
    // Referenced so the dependency is honest: the reset is triggered by `level`.
    void level;
    setView(IDENTITY_ZOOM);
    setHover(null);
  }, [level]);

  // The SVG is fitted from its 960x540 viewBox into the panel: markers must
  // divide by that fit scale too, not only by the zoom, to stay screen-sized.
  const [frameSize, setFrameSize] = useState({ width: WIDTH, height: HEIGHT });
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height) setFrameSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // React attaches wheel listeners passively at the root, so preventDefault
  // there is ignored; own the listener to stop the page scrolling while zooming.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const handleWheel = (event: WheelEvent) => {
      const point = viewBoxPoint(el.getBoundingClientRect(), event.clientX, event.clientY, [
        WIDTH,
        HEIGHT,
      ]);
      if (!point) return;
      event.preventDefault();
      setView((current) =>
        clampPan(zoomAt(current, event.deltaY < 0 ? 1.2 : 0.8, point, [WIDTH, HEIGHT]), [
          WIDTH,
          HEIGHT,
        ]),
      );
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);
  // Legend-driven emphasis: dim every marker class that is not being pointed at.
  const dim = (kind: string) =>
    `transition-opacity duration-200 ${highlight && highlight !== kind ? "opacity-20" : ""}`;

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
    if (!suppressClickRef.current) onSelect(id);
  };

  const zoomBy = (factor: number) => {
    setView((current) =>
      clampPan(zoomAt(current, factor, [WIDTH / 2, HEIGHT / 2], [WIDTH, HEIGHT]), [WIDTH, HEIGHT]),
    );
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
  const viewScale = Math.min(frameSize.width / WIDTH, frameSize.height / HEIGHT) || 1;
  const inverse = 1 / (Math.max(1, view.k) * viewScale);

  // Path strings are pure functions of the projection and the static geometry:
  // memoize them so hover and zoom re-renders never re-project the map.
  const graticulePath = useMemo(() => projection.graticule(), [projection]);
  const basemapPath = useMemo(
    () => (level === 2 ? projection.path(nycContextLand()) : ""),
    [level, projection],
  );
  const countiesPath = useMemo(
    () => (level === 2 ? projection.path(nycContextCounties()) : ""),
    [level, projection],
  );
  // The Division overlay only exists on the NYC view: don't project it elsewhere.
  const playspacePath = useMemo(
    () => (level === 2 ? projection.path(PLAYSPACE_SHAPE) : ""),
    [level, projection],
  );
  const westSidePierPath = useMemo(
    () => (level === 2 ? projection.path(WEST_SIDE_PIER_SHAPE) : ""),
    [level, projection],
  );
  const darkZoneOutlinePath = useMemo(
    () => (level === 2 ? projection.path(DARK_ZONE_OUTLINE_SHAPE) : ""),
    [level, projection],
  );
  const darkZoneSectorPaths = useMemo(
    () =>
      level === 2
        ? DARK_ZONE_SECTOR_SHAPES.map((s) => ({ id: s.sector.id, d: projection.path(s.feature) }))
        : [],
    [level, projection],
  );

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

  // Labels are culled, markers are not: Manhattan cannot carry five POI names
  // at street zoom, so the higher-priority ones claim the space first and the
  // rest appear as the geometry spreads apart. Borough names are obstacles too.
  const visiblePoiLabels = useMemo(() => {
    if (level !== 2) return null;
    const occupied: LabelBox[] = nodes.flatMap((id) => {
      const point = centroids.get(id);
      const projected = point ? projection(point) : null;
      if (!projected) return [];
      const name = tree.nodes.get(id)?.name ?? id;
      const width = name.length * 5.4;
      return [
        {
          id: `region-${id}`,
          x: projected[0] * view.k - width / 2,
          y: projected[1] * view.k - 21,
          width,
          height: 10,
        },
      ];
    });
    for (const zone of DIVISION_ZONES) {
      const projected = projection(zone.label);
      if (!projected) continue;
      const width = zone.short.length * 4.8;
      occupied.push({
        id: `division-${zone.id}`,
        x: projected[0] * view.k - width / 2,
        y: projected[1] * view.k - 7,
        width,
        height: 8,
      });
    }
    const boxes: LabelBox[] = [...NYC_POIS]
      .sort((a, b) => (POI_PRIORITY[a.kind] ?? 9) - (POI_PRIORITY[b.kind] ?? 9))
      .flatMap((poi) => {
        const projected = projection([poi.lon, poi.lat]);
        return projected
          ? [
              {
                id: poi.id,
                x: projected[0] * view.k + 6,
                y: projected[1] * view.k - 5.5,
                width: poi.name.length * 4.8,
                height: 8,
              },
            ]
          : [];
      });
    return new Set(declutterLabels(boxes, { occupied }));
  }, [level, view, tree, centroids, projection, nodes]);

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
          <div ref={containerRef} className="map-field relative min-h-72 flex-1">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
              preserveAspectRatio="xMidYMid meet"
              role="group"
              aria-label={`${LEVEL_LABELS[level]} outbreak map`}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture?.(event.pointerId);
                dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
              }}
              onPointerMove={(event) => {
                const drag = dragRef.current;
                if (!drag) return;
                const dx = event.clientX - drag.x;
                const dy = event.clientY - drag.y;
                if (!drag.moved && Math.hypot(dx, dy) < 3) return;
                drag.moved = true;
                drag.x = event.clientX;
                drag.y = event.clientY;
                const rect = svgRef.current?.getBoundingClientRect();
                const scale = rect ? Math.min(rect.width / WIDTH, rect.height / HEIGHT) || 1 : 1;
                setView((current) =>
                  clampPan({ ...current, x: current.x + dx / scale, y: current.y + dy / scale }, [
                    WIDTH,
                    HEIGHT,
                  ]),
                );
              }}
              onPointerUp={(event) => {
                event.currentTarget.releasePointerCapture?.(event.pointerId);
                if (dragRef.current?.moved) {
                  suppressClickRef.current = true;
                  setTimeout(() => {
                    suppressClickRef.current = false;
                  }, 0);
                }
                dragRef.current = null;
              }}
              onPointerLeave={() => {
                dragRef.current = null;
              }}
            >
              <g transform={zoomTransform(view, [WIDTH, HEIGHT])}>
                <path d={graticulePath} className="map-graticule" />
                {level === 2 && (
                  <g>
                    <path d={basemapPath} className="basemap-fill" />
                    <path d={basemapPath} className="basemap-outline" />
                    {(() => {
                      const cityPoint = centroids.get("US-NY-NYC-MN");
                      const city = cityPoint ? projection(cityPoint) : null;
                      const cx = city ? city[0] : WIDTH / 2;
                      const cy = city ? city[1] : HEIGHT / 2;
                      return (
                        <>
                          <defs>
                            <radialGradient
                              id="county-fade"
                              gradientUnits="userSpaceOnUse"
                              cx={cx}
                              cy={cy}
                              r={WIDTH * 0.32}
                            >
                              <stop offset="0%" stopColor="#fff" stopOpacity={0.9} />
                              <stop offset="55%" stopColor="#fff" stopOpacity={0.3} />
                              <stop offset="100%" stopColor="#fff" stopOpacity={0} />
                            </radialGradient>
                            <mask id="county-mask">
                              <rect
                                x={-WIDTH}
                                y={-HEIGHT}
                                width={WIDTH * 3}
                                height={HEIGHT * 3}
                                fill="url(#county-fade)"
                              />
                            </mask>
                          </defs>
                          <path
                            d={countiesPath}
                            className="basemap-counties"
                            mask="url(#county-mask)"
                          />
                        </>
                      );
                    })()}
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
                  inverse={inverse}
                />
                {level === 2 && (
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
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="6"
                          stroke="rgb(255 51 0 / 0.4)"
                          strokeWidth="0.8"
                        />
                      </pattern>
                    </defs>
                    <path d={playspacePath} className="division-zone division-playspace" />
                    <path d={westSidePierPath} className="division-zone division-pier" />
                    {darkZoneSectorPaths.map((sector) => (
                      <path key={sector.id} d={sector.d} className="division-sector" />
                    ))}
                    <path d={darkZoneOutlinePath} className="division-zone division-darkzone" />
                    {DIVISION_ZONES.map((zone) => {
                      const projected = projection(zone.label);
                      if (!projected) return null;
                      return (
                        <text
                          key={zone.id}
                          x={projected[0]}
                          y={projected[1]}
                          textAnchor="middle"
                          fontSize={8 * inverse}
                          className={`division-label division-label-${zone.id} font-display uppercase tracking-widest`}
                        >
                          {zone.short}
                        </text>
                      );
                    })}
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
                  />
                </g>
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
                        className="cursor-pointer"
                        onClick={() => {
                          if (!suppressClickRef.current) onMilestoneSelect?.(milestone.id);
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
                        {focused && (
                          <circle
                            r={9 * inverse}
                            fill="none"
                            stroke="#ff7f00"
                            strokeWidth={1.4}
                            strokeDasharray={`${3 * inverse} ${2 * inverse}`}
                            className="map-reticle"
                          />
                        )}
                        <MarkerGlyph
                          shape={SEVERITY_SHAPE[milestone.severity]}
                          color={SEVERITY_COLOR[milestone.severity]}
                          size={5 * inverse}
                        />
                        {milestone.fresh && (
                          <text
                            x={-6 * inverse}
                            y={-7 * inverse}
                            fontSize={6 * inverse}
                            fill="#ff7f00"
                            className="font-data uppercase"
                          >
                            New
                          </text>
                        )}
                        <text
                          x={7 * inverse}
                          y={3 * inverse}
                          fontSize={8 * inverse}
                          fill={focused ? "#ff7f00" : "#f4ffff"}
                          opacity={focused ? 1 : 0.85}
                          className="font-data uppercase"
                        >
                          {milestone.label.length > 26
                            ? `${milestone.label.slice(0, 26)}…`
                            : milestone.label}
                        </text>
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
                      inverse={inverse}
                      shorten={(id, name) =>
                        level === 1
                          ? id.replace("US-", "")
                          : name.length > 16
                            ? `${name.slice(0, 16)}…`
                            : name
                      }
                    />
                  </g>
                )}
                {level === 2 && (
                  <g className={`pois pointer-events-none ${dim("pois")}`}>
                    {NYC_POIS.map((poi) => {
                      const point = projection([poi.lon, poi.lat]);
                      if (!point) return null;
                      return (
                        <g key={poi.id} transform={`translate(${point[0]},${point[1]})`}>
                          <MarkerGlyph
                            shape={POI_SHAPE[poi.kind]}
                            color={POI_COLOR[poi.kind]}
                            size={4.5 * inverse}
                          />
                          {visiblePoiLabels?.has(poi.id) && (
                            <text
                              x={6 * inverse}
                              y={2.5 * inverse}
                              fontSize={8 * inverse}
                              fill="#f4ffff"
                              opacity={0.75}
                              className="font-data uppercase"
                            >
                              {poi.name}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    <RegionLabels
                      ids={nodes}
                      tree={tree}
                      centroids={centroids}
                      projection={projection}
                      inverse={inverse}
                    />
                  </g>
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
                onClick={() => zoomBy(1.4)}
              >
                <Plus aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom out"
                onClick={() => zoomBy(1 / 1.4)}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Reset zoom"
                onClick={() => setView(IDENTITY_ZOOM)}
              >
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
                onHighlight={setHighlight}
                hasLinks={arcLinks.length > 0}
                hasMilestones={visibleMilestones.length > 0}
              />
            </div>
          </div>
        )}
      </FramePanel>
    </Frame>
  );
}
