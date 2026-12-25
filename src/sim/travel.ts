import { MEASURES } from "@/sim/model/measures";
import { leavesUnder, viewNodes } from "@/sim/tree";
import type { Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

export type TravelMatrix = Map<PatchId, Map<PatchId, number>>;

export interface GravityOptions {
  distanceExponent?: number;
  minDistanceKm?: number;
}

export interface TravelOptions extends GravityOptions {
  totalDailyTravelers: number;
  hubBoost?: ReadonlyMap<PatchId, number>;
  maxRoutesPerNode?: number;
}

const EARTH_RADIUS_KM = 6371;
export const DEFAULT_DISTANCE_EXPONENT = 2;
export const DEFAULT_MIN_DISTANCE_KM = 25;

export function gravityWeight(
  massA: number,
  massB: number,
  distanceKm: number,
  opts: GravityOptions = {},
): number {
  const distance = Math.max(distanceKm, opts.minDistanceKm ?? DEFAULT_MIN_DISTANCE_KM);
  return (massA * massB) / distance ** (opts.distanceExponent ?? DEFAULT_DISTANCE_EXPONENT);
}

export const TRAVEL_SCALE: Record<Level, number> = {
  0: 9_000_000,
  1: 2_500_000,
  2: 3_000_000,
};

export const HUB_BOOST: Record<Level, ReadonlyMap<PatchId, number>> = {
  0: new Map([
    ["AE", 4.0],
    ["QA", 4.0],
    ["IS", 5.0],
    ["NL", 2.0],
    ["TR", 1.9],
    ["GB", 1.6],
    ["KR", 1.4],
    ["IN", 1.2],
    ["US", 1.15],
    ["CN", 1.0],
  ]),
  1: new Map([
    ["US-GA", 1.9],
    ["US-NV", 3.5],
    ["US-CO", 2.5],
    ["US-IL", 1.5],
    ["US-FL", 1.5],
    ["US-TX", 1.2],
    ["US-WA", 1.3],
    ["US-AZ", 1.3],
    ["US-NC", 1.1],
    ["US-CA", 0.9],
    ["US-NY", 0.9],
  ]),
  2: new Map([
    ["US-NY-NYC-MN", 2.2],
    ["US-NY-NYC-QN", 1.3],
  ]),
};

export const TRAVEL_CALIBRATION: Record<
  Level,
  Required<Pick<GravityOptions, "distanceExponent" | "minDistanceKm">> & {
    maxRoutesPerNode?: number;
  }
> = {
  0: { distanceExponent: 1.0, minDistanceKm: 25, maxRoutesPerNode: 12 },
  1: { distanceExponent: 1.5, minDistanceKm: 25, maxRoutesPerNode: 10 },
  2: { distanceExponent: 2.0, minDistanceKm: 2 },
};

/**
 * Reduction caps. Border closure alone is bounded at 80%; a full lockdown
 * (domestic movement limits plus local behaviour) can reach 95%, matching the
 * 2020 mobility trough without pretending a border measure is a lockdown.
 */
export const TRAVEL_REDUCTION_CAPS = { border: 0.8, lockdown: 0.95 } as const;

export const VOLUNTARY_TRAVEL_DROP = 0.5;

export function voluntaryTravelScale(load: number): number {
  const clamped = Math.max(0, Math.min(1, load));
  return 1 - VOLUNTARY_TRAVEL_DROP * clamped;
}

export function arrivalQuarantineScale(strength: number): number {
  const clamped = Math.max(0, Math.min(1, strength));
  return 1 - (MEASURES.travelQuarantine.travelAtFull ?? 0) * clamped;
}

/**
 * Arrival quarantine at a given level and strength. Applies only at levels
 * 0 (international) and 1 (interstate) arrivals; level 2 is local commuting,
 * which contact measures already cover, so cutting it here would
 * double-count and no arrival measure specifies it.
 *
 * The travel exchange is strictly two-way (see applyTravel), so holding
 * arrivals at levels 0/1 also slows the return leg at those levels; there
 * is no directional flow to scale separately.
 */
export function arrivalQuarantineScaleFor(level: Level, strength: number): number {
  return level === 2 ? 1 : arrivalQuarantineScale(strength);
}

/** The Dark Zone cordon: a permanent seal on movement in and out of the line. */
export function cordonTravelScale(strength: number): number {
  const clamped = Math.max(0, Math.min(1, strength));
  return 1 - (MEASURES.darkZone.travelAtFull ?? 0) * clamped;
}

/**
 * The cordon at a given level and strength, with the gate's leak. Like
 * arrival quarantine it acts on arrivals at levels 0 and 1; level 2 is local
 * commuting, which the cordon's contact effect already covers. A leak of 0 is
 * the sealed zone; a leak of 1 would undo the seal entirely.
 */
export function cordonTravelScaleFor(level: Level, strength: number, leak = 0): number {
  if (level === 2) return 1;
  const sealed = cordonTravelScale(strength);
  const open = Math.max(0, Math.min(1, leak));
  return sealed + open * (1 - sealed);
}

export function travelScaleFor(level: Level, strength: number): number {
  if (level === 2) return 1;
  const cap = level === 0 ? TRAVEL_REDUCTION_CAPS.border : TRAVEL_REDUCTION_CAPS.lockdown;
  const clamped = Math.max(0, Math.min(1, strength));
  return 1 - cap * clamped;
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = Math.PI / 180;
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

function keepHubRoutes(
  pairs: Array<[number, PatchId, PatchId]>,
  maxRoutesPerNode: number,
): Array<[number, PatchId, PatchId]> {
  const sorted = [...pairs].sort((x, y) => y[0] - x[0]);
  const kept = new Map<PatchId, number>();
  const out: Array<[number, PatchId, PatchId]> = [];
  for (const pair of sorted) {
    const [, a, b] = pair;
    const countA = kept.get(a) ?? 0;
    const countB = kept.get(b) ?? 0;
    if (countA >= maxRoutesPerNode || countB >= maxRoutesPerNode) continue;
    kept.set(a, countA + 1);
    kept.set(b, countB + 1);
    out.push(pair);
  }
  return out;
}

export function buildTravelMatrix(
  tree: PatchTree,
  level: Level,
  centroids: ReadonlyMap<PatchId, [number, number]>,
  opts: TravelOptions,
): TravelMatrix {
  const nodes = viewNodes(tree, level).filter(
    (id) => centroids.has(id) && (tree.nodes.get(id)?.population ?? 0) > 0,
  );
  const mass = (id: PatchId) =>
    (tree.nodes.get(id)?.population ?? 0) * (opts.hubBoost?.get(id) ?? 1);

  let pairs: Array<[number, PatchId, PatchId]> = [];
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      const i = nodes[a];
      const j = nodes[b];
      const ci = centroids.get(i);
      const cj = centroids.get(j);
      if (!ci || !cj) continue;
      pairs.push([gravityWeight(mass(i), mass(j), haversineKm(ci, cj), opts), i, j]);
    }
  }
  if (opts.maxRoutesPerNode) pairs = keepHubRoutes(pairs, opts.maxRoutesPerNode);

  const rawSum = pairs.reduce((acc, [weight]) => acc + weight, 0);
  const scale = rawSum > 0 ? opts.totalDailyTravelers / rawSum : 0;
  const matrix: TravelMatrix = new Map();
  const setPair = (from: PatchId, to: PatchId, flow: number) => {
    const row = matrix.get(from) ?? new Map<PatchId, number>();
    row.set(to, flow);
    matrix.set(from, row);
  };
  for (const [weight, i, j] of pairs) {
    const flow = weight * scale;
    setPair(i, j, flow);
    setPair(j, i, flow);
  }
  return matrix;
}

interface Share {
  id: PatchId;
  share: number;
}

export interface TravelLink {
  flow: number;
  popA: number;
  popB: number;
  sources: Share[];
  dests: Share[];
}

const planCache = new WeakMap<TravelMatrix, Map<PatchTree, TravelLink[]>>();

export function travelPlan(matrix: TravelMatrix, tree: PatchTree): TravelLink[] {
  let perTree = planCache.get(matrix);
  if (!perTree) {
    perTree = new Map();
    planCache.set(matrix, perTree);
  }
  const cached = perTree.get(tree);
  if (cached) return cached;

  const shares = (id: PatchId): { leaves: Share[]; pop: number } => {
    const leaves = leavesUnder(tree, id);
    const pop = leaves.reduce((acc, leaf) => acc + (tree.nodes.get(leaf)?.population ?? 0), 0);
    return {
      pop,
      leaves: leaves.map((leaf) => ({
        id: leaf,
        share: pop > 0 ? (tree.nodes.get(leaf)?.population ?? 0) / pop : 0,
      })),
    };
  };

  const links: TravelLink[] = [];
  for (const [a, row] of matrix) {
    for (const [b, flow] of row) {
      if (a >= b) continue;
      const sa = shares(a);
      const sb = shares(b);
      links.push({
        flow,
        popA: sa.pop,
        popB: sb.pop,
        sources: sa.leaves,
        dests: sb.leaves,
      });
    }
  }
  perTree.set(tree, links);
  return links;
}

function sumStages(stages: number[]): number {
  return stages.reduce((acc, value) => acc + value, 0);
}

export function livingOf(state: PatchEpi): number {
  return state.s + sumStages(state.e) + sumStages(state.i) + state.h + state.r;
}

function takeOut(state: PatchEpi, amount: number): PatchEpi {
  const living = livingOf(state);
  const share = living > 0 ? Math.min(1, amount / living) : 0;
  const out: PatchEpi = {
    s: state.s * share,
    e: state.e.map((value) => value * share),
    i: state.i.map((value) => value * share),
    h: state.h * share,
    r: state.r * share,
    d: 0,
  };
  state.s -= out.s;
  for (let stage = 0; stage < state.e.length; stage++) state.e[stage] -= out.e[stage];
  for (let stage = 0; stage < state.i.length; stage++) state.i[stage] -= out.i[stage];
  state.h -= out.h;
  state.r -= out.r;
  return out;
}

function addInto(target: PatchEpi, incoming: PatchEpi): void {
  target.s += incoming.s;
  for (let stage = 0; stage < target.e.length; stage++) target.e[stage] += incoming.e[stage];
  for (let stage = 0; stage < target.i.length; stage++) target.i[stage] += incoming.i[stage];
  target.h += incoming.h;
  target.r += incoming.r;
}

/**
 * Exchanges travellers between every connected pair, once per pair.
 * Every swap is strictly two-way: a leaf never receives more people than it
 * sends, so travel can never grow a patch's living population.
 */
export function applyTravel(
  states: Map<PatchId, PatchEpi>,
  matrix: TravelMatrix,
  tree: PatchTree,
  flowScale = 1,
): void {
  const budget = new Map<PatchId, number>();
  const remaining = (id: PatchId): number => {
    const cached = budget.get(id);
    if (cached !== undefined) return cached;
    const state = states.get(id);
    const value = state ? livingOf(state) : 0;
    budget.set(id, value);
    return value;
  };

  const exchangePair = (idA: PatchId, idB: PatchId, amount: number): void => {
    const a = states.get(idA);
    const b = states.get(idB);
    if (!a || !b) return;
    const actual = Math.min(amount, remaining(idA), remaining(idB));
    if (actual <= 0) return;
    budget.set(idA, remaining(idA) - actual);
    budget.set(idB, remaining(idB) - actual);
    const sentA = takeOut(a, actual);
    const sentB = takeOut(b, actual);
    addInto(a, sentB);
    addInto(b, sentA);
  };

  for (const link of travelPlan(matrix, tree)) {
    const amount = Math.min(link.flow * flowScale, link.popA * 0.2, link.popB * 0.2);
    if (amount <= 0) continue;
    for (const source of link.sources) {
      for (const dest of link.dests) {
        exchangePair(source.id, dest.id, amount * source.share * dest.share);
      }
    }
  }
}
