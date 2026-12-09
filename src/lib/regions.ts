import { activeOf } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import { patchRt } from "@/sim/rt";
import type { DiseaseParams, Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

export interface LabelCandidate {
  id: PatchId;
  active: number;
  population: number;
}

export interface LabelOptions {
  cap: number;
  origin?: PatchId;
}

/**
 * Chooses which regions carry a text label on the map.
 *
 * Active cases lead the ranking, population breaks ties and carries the whole
 * ranking before an outbreak exists (day 0, or a level with no spread yet).
 * Both are normalised against the current view so one metric cannot drown the
 * other. The origin keeps one reserved slot, so the outbreak's start is always
 * named even when it is tiny.
 */
export function prioritizeLabelIds(
  candidates: readonly LabelCandidate[],
  { cap, origin }: LabelOptions,
): PatchId[] {
  const limit = Math.max(0, Math.floor(cap));
  if (limit === 0) return [];

  const byId = new Map<PatchId, LabelCandidate>();
  for (const candidate of candidates) byId.set(candidate.id, candidate);

  const originEntry = origin ? byId.get(origin) : undefined;
  const slots = originEntry ? limit - 1 : limit;
  if (slots <= 0) return originEntry ? [originEntry.id] : [];

  const pool = [...byId.values()].filter((candidate) => candidate.id !== origin);
  const maxActive = pool.reduce((max, candidate) => Math.max(max, candidate.active), 0);
  const maxPopulation = pool.reduce((max, candidate) => Math.max(max, candidate.population), 0);

  const score = (candidate: LabelCandidate): number => {
    const populationShare = maxPopulation > 0 ? candidate.population / maxPopulation : 0;
    if (maxActive <= 0) return populationShare;
    return (candidate.active / maxActive) * 0.65 + populationShare * 0.35;
  };

  const ranked = pool
    .slice()
    .sort((a, b) => score(b) - score(a) || b.population - a.population || a.id.localeCompare(b.id))
    .slice(0, slots)
    .map((candidate) => candidate.id);

  if (originEntry) ranked.push(originEntry.id);
  return ranked;
}

export interface LabelBox {
  id: string;
  /** Box edges in one shared space (screen or zoomed map units) for every box passed in. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DeclutterOptions {
  /** Boxes already on the map (region names); labels must avoid these too. */
  occupied?: readonly LabelBox[];
  /** Minimum breathing room between two boxes, in the same units as the boxes. */
  gap?: number;
}

/**
 * Greedy label placement in priority order: keeps a box only when it does not
 * touch one already kept. Markers are unaffected - this culls text, not data,
 * so at street zoom a crowded area shows the most important names first and
 * reveals the rest as the geometry spreads apart.
 */
export function declutterLabels(
  boxes: readonly LabelBox[],
  { occupied = [], gap = 2 }: DeclutterOptions = {},
): string[] {
  const kept: LabelBox[] = [...occupied];
  const ids: string[] = [];
  for (const box of boxes) {
    const collides = kept.some(
      (other) =>
        box.x < other.x + other.width + gap &&
        box.x + box.width + gap > other.x &&
        box.y < other.y + other.height + gap &&
        box.y + box.height + gap > other.y,
    );
    if (collides) continue;
    kept.push(box);
    ids.push(box.id);
  }
  return ids;
}

export interface RegionRow {
  id: PatchId;
  name: string;
  population: number;
  active: number;
  rt: number;
  hospitalized: number;
  capacity: number;
  /** Hospitalized divided by beds, so 1 is full and above 1 is overwhelmed. */
  hospitalLoad: number;
  deaths: number;
  immunePct: number;
}

/** Per-region readout rows for the table and inspector, busiest first. */
export function regionRows(
  tree: PatchTree,
  ids: readonly PatchId[],
  epiFor: (id: PatchId) => PatchEpi,
  params: DiseaseParams,
  contactModifier = 1,
): RegionRow[] {
  return ids
    .map((id) => {
      const state = epiFor(id);
      const population = Math.max(1, tree.nodes.get(id)?.population ?? 1);
      const capacity = (params.capacityPer100k * population) / 1e5;
      const total = Math.max(1, epiTotal(state));
      return {
        id,
        name: tree.nodes.get(id)?.name ?? id,
        population,
        active: activeOf(state),
        rt: patchRt(state, population, params, contactModifier),
        hospitalized: state.h,
        capacity,
        hospitalLoad: capacity > 0 ? state.h / capacity : 0,
        deaths: state.d,
        immunePct: (state.r / total) * 100,
      };
    })
    .sort(
      (a, b) => b.active - a.active || b.population - a.population || a.name.localeCompare(b.name),
    );
}

/** Ancestor names from the top of the tree down to the patch, world excluded. */
export function patchBreadcrumb(tree: PatchTree, id: PatchId): string[] {
  const names: string[] = [];
  let current: PatchId | null = id;
  while (current && current !== tree.worldId) {
    const node = tree.nodes.get(current);
    if (!node) break;
    names.unshift(node.name);
    current = node.parent;
  }
  return names;
}

export type PatchTier = "World" | "Country" | "State" | "City" | "District" | "Borough";

/** What kind of patch an id is, for the inspector's tier badge. */
export function patchTier(id: PatchId): PatchTier {
  if (id === "WORLD") return "World";
  if (id.startsWith("US-NY-NYC-")) return "Borough";
  if (id === "US-NY-NYC") return "City";
  if (id.startsWith("US-NY-")) return "District";
  if (id.startsWith("US-")) return "State";
  return "Country";
}

/** The examination level a patch naturally belongs to. */
export function levelForRegion(id: PatchId): Level {
  if (id.startsWith("US-NY-NYC")) return 2;
  if (id.startsWith("US-")) return 1;
  return 0;
}
