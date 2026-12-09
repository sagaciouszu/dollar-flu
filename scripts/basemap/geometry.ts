import { geoArea } from "d3-geo";
import type { Feature, Geometry } from "geojson";

export type Ring = [number, number][];

/** The borough bounding box: the NYC projection fits exactly this. */
const CITY = { minLon: -74.2548, maxLon: -73.7005, minLat: 40.4966, maxLat: 40.9149 };

/** One viewBox pixel at zoom 1, in degrees of longitude. */
const DEGREES_PER_PX = 0.00102;

/** Half the frame diagonal, so the tolerance ramp saturates at the frame edge. */
const FRAME_RADIUS = 0.7;

function distanceToCity(point: [number, number]): number {
  const dx = Math.max(CITY.minLon - point[0], 0, point[0] - CITY.maxLon);
  const dy = Math.max(CITY.minLat - point[1], 0, point[1] - CITY.maxLat);
  return Math.hypot(dx, dy);
}

/**
 * Detail budget in degrees: 0.3 px near the boroughs, rising linearly to
 * 0.8 px at the frame edge. It is a zoom-1 budget - vectors scale with the
 * zoom, so at 8x the backdrop softens instead of breaking.
 */
export function toleranceFor(point: [number, number]): number {
  const t = Math.min(1, distanceToCity(point) / FRAME_RADIUS);
  return (0.3 + 0.5 * t) * DEGREES_PER_PX;
}

/** Polygon ring sets of a geometry, ignoring non-areal geometries. */
export function polygonsOf(geometry: Geometry | null): Ring[][] {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates as Ring[]];
  if (geometry.type === "MultiPolygon") return geometry.coordinates as Ring[][];
  return [];
}

export function polygonsOfFeature(feature: Feature): Ring[][] {
  return polygonsOf(feature.geometry);
}

/**
 * d3-geo reads a polygon covering more than half the sphere as "everything
 * except this ring" - the bug that once painted the Dark Zone over the whole
 * map. A correct local polygon has a small spherical area, so if the area is
 * above 2 pi, reverse every ring of the polygon (exteriors and holes flip
 * together, keeping their relationship).
 */
export function normalizeWinding(rings: Ring[]): Ring[] {
  const area = geoArea({ type: "Polygon", coordinates: rings } as never);
  return area > 2 * Math.PI ? rings.map((ring) => [...ring].reverse()) : rings;
}

/** Douglas-Peucker on an open polyline, in degree space. */
export function simplifyRing(ring: Ring, tolerance: number): Ring {
  if (ring.length <= 2) return ring;
  const sqTolerance = tolerance * tolerance;
  const sqSegDist = (p: [number, number], a: [number, number], b: [number, number]): number => {
    let x = a[0];
    let y = a[1];
    let dx = b[0] - x;
    let dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = b[0];
        y = b[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = p[0] - x;
    dy = p[1] - y;
    return dx * dx + dy * dy;
  };
  const keep = new Uint8Array(ring.length);
  keep[0] = 1;
  keep[ring.length - 1] = 1;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDist = sqTolerance;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const dist = sqSegDist(ring[i], ring[first], ring[last]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return ring.filter((_, i) => keep[i] === 1);
}

export interface SharedArc {
  /** The two ring indices that traverse this arc. */
  rings: [number, number];
  /** Simplified vertices, in the direction of the first ring. */
  points: Ring;
}

const edgeKey = (a: [number, number], b: [number, number]): string => {
  const ka = `${a[0]},${a[1]}`;
  const kb = `${b[0]},${b[1]}`;
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

const centreOf = (points: Ring): [number, number] => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return [(minX + maxX) / 2, (minY + maxY) / 2];
};

/**
 * Simplifies a set of closed rings while keeping shared boundaries identical:
 * each run of edges shared by exactly two rings is simplified once and both
 * rings reuse it (reversed when traversed backwards). Without this, two
 * independently simplified neighbours would drift apart and leave slivers.
 */
export function simplifySharedRings(rings: Ring[]): { rings: Ring[]; shared: SharedArc[] } {
  const closed = rings.map((ring) => {
    const first = ring[0];
    const last = ring[ring.length - 1];
    return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
  });

  const counts = new Map<string, number>();
  for (const ring of closed) {
    for (let i = 0; i < ring.length - 1; i++) {
      const key = edgeKey(ring[i], ring[i + 1]);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const isShared = (a: [number, number], b: [number, number]): boolean =>
    (counts.get(edgeKey(a, b)) ?? 0) > 1;

  interface Run {
    shared: boolean;
    points: Ring;
    ring: number;
  }

  // Split every ring into cyclic runs of shared or unique edges.
  const runsPerRing: Run[][] = [];
  for (let r = 0; r < closed.length; r++) {
    const ring = closed[r];
    const n = ring.length - 1;
    if (n < 1) {
      runsPerRing.push([]);
      continue;
    }
    let start = 0;
    for (let i = 0; i < n; i++) {
      const prev = (i + n - 1) % n;
      if (isShared(ring[i], ring[(i + 1) % n]) !== isShared(ring[prev], ring[i])) {
        start = i;
        break;
      }
    }
    const runs: Run[] = [];
    let current: Run | null = null;
    for (let offset = 0; offset < n; offset++) {
      const i = (start + offset) % n;
      const shared = isShared(ring[i], ring[(i + 1) % n]);
      if (!current || current.shared !== shared) {
        current = { shared, points: [ring[i]], ring: r };
        runs.push(current);
      }
      current.points.push(ring[(i + 1) % n]);
    }
    // The rotation can split one cyclic run into the first and last run.
    if (runs.length > 1 && runs[0].shared === runs[runs.length - 1].shared) {
      const last = runs.pop() as Run;
      runs[0].points = [...last.points.slice(0, -1), ...runs[0].points];
    }
    runsPerRing.push(runs);
  }

  // One simplified geometry per distinct shared run, keyed canonically.
  const canonical = (points: Ring): { key: string; points: Ring } => {
    const forward = JSON.stringify(points);
    const backward = JSON.stringify([...points].reverse());
    return forward <= backward
      ? { key: forward, points }
      : { key: backward, points: [...points].reverse() };
  };
  const sharedSources = new Map<string, { points: Ring; rings: Set<number> }>();
  for (const runs of runsPerRing) {
    for (const run of runs) {
      if (!run.shared) continue;
      const { key, points } = canonical(run.points);
      const entry = sharedSources.get(key) ?? { points, rings: new Set<number>() };
      entry.rings.add(run.ring);
      sharedSources.set(key, entry);
    }
  }
  const simplifiedShared = new Map<string, Ring>();
  for (const [key, entry] of sharedSources) {
    simplifiedShared.set(key, simplifyRing(entry.points, toleranceFor(centreOf(entry.points))));
  }

  const rebuilt: Ring[] = [];
  for (let r = 0; r < runsPerRing.length; r++) {
    const runs = runsPerRing[r];
    if (runs.length === 0) {
      rebuilt.push(closed[r]);
      continue;
    }
    const points: Ring = [];
    for (const run of runs) {
      let segment: Ring;
      if (run.shared) {
        const { key, points: canonicalPoints } = canonical(run.points);
        segment = simplifiedShared.get(key) as Ring;
        if (canonicalPoints !== run.points) segment = [...segment].reverse();
      } else {
        segment = simplifyRing(run.points, toleranceFor(centreOf(run.points)));
      }
      points.push(...segment.slice(0, -1));
    }
    points.push(points[0]);
    rebuilt.push(points);
  }

  const shared: SharedArc[] = [...sharedSources.entries()].map(([key, entry]) => {
    const ringIds = [...entry.rings];
    return {
      rings: [ringIds[0], ringIds[1]] as [number, number],
      points: simplifiedShared.get(key) as Ring,
    };
  });
  return { rings: rebuilt, shared };
}

/** Splits shared arcs into state borders (different states) and county borders. */
export function bordersFromArcs(
  shared: SharedArc[],
  ringState: string[],
): { state: Ring[]; county: Ring[] } {
  const state: Ring[] = [];
  const county: Ring[] = [];
  for (const arc of shared) {
    const [a, b] = arc.rings;
    (ringState[a] !== ringState[b] ? state : county).push(arc.points);
  }
  return { state, county };
}

/** Total vertex count of a geometry, across every part and ring. */
export function countVertices(geometry: Geometry | null): number {
  if (!geometry) return 0;
  switch (geometry.type) {
    case "Polygon":
      return geometry.coordinates.reduce((n, ring) => n + ring.length, 0);
    case "MultiPolygon":
      return geometry.coordinates.reduce(
        (n, polygon) => n + polygon.reduce((m, ring) => m + ring.length, 0),
        0,
      );
    case "LineString":
      return geometry.coordinates.length;
    case "MultiLineString":
      return geometry.coordinates.reduce((n, line) => n + line.length, 0);
    case "GeometryCollection":
      return geometry.geometries.reduce((n, part) => n + countVertices(part), 0);
    default:
      return 0;
  }
}

/** About 0.6 px^2 at zoom 1 (one pixel is roughly 1.04e-6 square degrees). */
export const MIN_WATER_AREA_DEG2 = 6e-7;

/** Total committed vertices allowed across land, water and borders. */
export const VERTEX_BUDGET = 16_000;

/** Planar exterior-ring area in square degrees; fine at city scale. */
function ringArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

/** Drops water polygons too small to see at this scale (ponds, ditches). */
export function dropTinyPolygons(polygons: Ring[][], minAreaDeg2: number): Ring[][] {
  return polygons.filter((polygon) => polygon.length > 0 && ringArea(polygon[0]) >= minAreaDeg2);
}
