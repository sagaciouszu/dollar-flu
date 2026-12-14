import type { Feature, FeatureCollection, MultiLineString, MultiPolygon } from "geojson";
import { type ReactNode, useMemo } from "react";
import type { EventArc } from "@/components/map/event-arc";
import {
  nycProjection,
  type ProjectedMap,
  usProjection,
  worldProjection,
} from "@/components/map/projection";
import { DIVISION_ZONES } from "@/data/division";
import { nycBoroughFeatures, patchCentroids, usStateFeatures, worldFeatures } from "@/data/geo";
import nycBasemap from "@/data/nyc-basemap.json";
import { NYC_POIS, POI_KIND_LABEL } from "@/data/pois";
import {
  labelPx,
  layoutMapLabels,
  type MapLabel,
  type MapLabelKind,
  prioritizeLabelIds,
} from "@/lib/regions";
import { formatCompact } from "@/lib/series";
import { viewToFrame, type ZoomView } from "@/lib/zoom";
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

export const WIDTH = 960;
export const HEIGHT = 540;

/** One projected hotspot: the marker's data, shared by the Pixi layer and the chrome. */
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

/** One projected travel route, for the arc overlay. */
export interface ArcLink {
  from: [number, number];
  to: [number, number];
  weight: number;
}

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
  /** Government trust 0-1: the compliance lens's only input. */
  trust?: number;
  /** Social strain 0-100+: one input of the civil-order lens. */
  strain?: number;
  /** Guard deployment stands: suppresses the civil-order read while active. */
  militarized?: boolean;
  /** Centred in the map heading: the collapse warning and its kin. */
  alert?: ReactNode;
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  onLevelChange: (level: Level) => void;
  links?: LonLatLink[];
  /** Normalized domestic flow per patch, used to shade the interstate layer. */
  roadFlow?: ReadonlyMap<PatchId, number>;
  milestones?: MapMilestone[];
  focusedMilestone?: string | null;
  /** The open event's causal arc, already resolved to two patch ids. */
  eventArc?: EventArc | null;
  /** Milestone that just arrived: ringed with one pulse, then released. */
  pulseMilestone?: string | null;
  onMilestoneSelect?: (id: string) => void;
  /** Full-screen map state: hides the surrounding layout and shows the title stack. */
  focused?: boolean;
  onToggleFocus?: () => void;
}

export const LEVEL_LABELS: Record<Level, string> = {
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

/** NYC basemap geometry projected into viewBox coordinates. */
export interface ProjectedBasemap {
  land: string[];
  water: string;
  countyBorders: string;
  stateBorders: string;
  roads: string;
  labels: (BasemapLabel & { point: [number, number] })[];
}

const BASEMAP = nycBasemap as unknown as BasemapData;

// Which POI keeps its name when two labels cannot share the same space.
const POI_PRIORITY: Record<string, number> = { hub: 0, hospital: 1, airport: 2, vault: 3 };

export const EMPTY_FLOW: ReadonlyMap<PatchId, number> = new Map();

export interface UseMapDataProps {
  tree: PatchTree;
  level: Level;
  epiFor: (id: PatchId) => PatchEpi;
  params?: DiseaseParams;
  contactModifier?: number;
  links?: LonLatLink[];
  roadFlow?: ReadonlyMap<PatchId, number>;
  milestones?: MapMilestone[];
  focusedMilestone?: string | null;
  eventArc?: EventArc | null;
  view: ZoomView;
  inverse: number;
}

/** The open event's arc in viewBox coordinates, or null when nothing is open. */
export interface ProjectedEventArc {
  from: [number, number];
  to: [number, number];
}

export interface MapData {
  epiFor: (id: PatchId) => PatchEpi;
  capacityPer100k: number;
  links: ArcLink[];
  roadFlow: ReadonlyMap<PatchId, number>;
  milestones: MapMilestone[];
  viewNodeIds: PatchId[];
  projection: ProjectedMap;
  labelLayout: Map<MapLabelKind, Set<string>>;
  features: FeatureCollection;
  centroids: Map<PatchId, [number, number]>;
  hotspots: HotspotMarker[];
  labelIds: PatchId[];
  graticulePath: string;
  basemap: ProjectedBasemap | null;
  fontPx: number;
  arcLinks: ArcLink[];
  visibleMilestones: MapMilestone[];
  eventArc: ProjectedEventArc | null;
  nodeStats: { id: PatchId; active: number; population: number }[];
}

export function useMapData({
  tree,
  level,
  epiFor,
  params,
  contactModifier = 1,
  links = [],
  roadFlow = EMPTY_FLOW,
  milestones = [],
  focusedMilestone = null,
  eventArc = null,
  view,
  inverse,
}: UseMapDataProps): MapData {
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
          text: `${poi.name} · ${POI_KIND_LABEL[poi.kind]}`,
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

  // One causal arc for the open event: the origin patch and the event patch,
  // projected like every other map mark. Both must resolve or nothing draws.
  const projectedEventArc = useMemo<ProjectedEventArc | null>(() => {
    if (!eventArc) return null;
    const from = centroids.get(eventArc.from);
    const to = centroids.get(eventArc.to);
    if (!from || !to) return null;
    const a = projection(from);
    const b = projection(to);
    return a && b ? { from: a, to: b } : null;
  }, [eventArc, centroids, projection]);

  return {
    epiFor,
    capacityPer100k: params?.capacityPer100k ?? 0,
    links: arcLinks,
    roadFlow,
    milestones: visibleMilestones,
    viewNodeIds: nodes,
    projection,
    labelLayout: mapLabels,
    features,
    centroids,
    hotspots,
    labelIds,
    graticulePath,
    basemap,
    fontPx,
    arcLinks,
    visibleMilestones,
    eventArc: projectedEventArc,
    nodeStats,
  };
}
