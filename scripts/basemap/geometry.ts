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

  // Degree of each vertex inside the shared-edge graph: at branches (three or
  // more shared edges meeting) a run must split, or the two rings on one side
  // would key different edge sets and lose their pairing. Each shared edge is
  // counted once, not once per ring that traverses it.
  const vertexKey = (p: [number, number]): string => `${p[0]},${p[1]}`;
  const sharedDegree = new Map<string, number>();
  const seenShared = new Set<string>();
  for (const ring of closed) {
    for (let i = 0; i < ring.length - 1; i++) {
      const key = edgeKey(ring[i], ring[i + 1]);
      if ((counts.get(key) ?? 0) < 2 || seenShared.has(key)) continue;
      seenShared.add(key);
      for (const p of [ring[i], ring[i + 1]]) {
        sharedDegree.set(vertexKey(p), (sharedDegree.get(vertexKey(p)) ?? 0) + 1);
      }
    }
  }
  const isBranch = (p: [number, number]): boolean => (sharedDegree.get(vertexKey(p)) ?? 0) !== 2;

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
      if (!current || current.shared !== shared || (shared && isBranch(ring[i]))) {
        current = { shared, points: [ring[i]], ring: r };
        runs.push(current);
      }
      current.points.push(ring[(i + 1) % n]);
    }
    // The rotation can split one cyclic run into the first and last run.
    if (
      runs.length > 1 &&
      runs[0].shared === runs[runs.length - 1].shared &&
      (!runs[0].shared || !isBranch(ring[start]))
    ) {
      const last = runs.pop() as Run;
      runs[0].points = [...last.points.slice(0, -1), ...runs[0].points];
    }
    runsPerRing.push(runs);
  }

  // One simplified geometry per distinct shared run. The key is the run's
  // EDGE SET, not its vertex sequence: a run that wraps a ring's start is
  // rotated differently per ring, but its edges are the same set everywhere.
  const arcKey = (points: Ring): string => {
    const edges: string[] = [];
    for (let i = 0; i < points.length - 1; i++) edges.push(edgeKey(points[i], points[i + 1]));
    return edges.sort().join(";");
  };
  const orient = (points: Ring): Ring => {
    const forward = JSON.stringify(points);
    const backward = JSON.stringify([...points].reverse());
    return forward <= backward ? points : [...points].reverse();
  };
  const sharedSources = new Map<string, { points: Ring; rings: Set<number> }>();
  for (const runs of runsPerRing) {
    for (const run of runs) {
      if (!run.shared) continue;
      const key = arcKey(run.points);
      const entry = sharedSources.get(key) ?? {
        points: orient(run.points),
        rings: new Set<number>(),
      };
      entry.rings.add(run.ring);
      sharedSources.set(key, entry);
    }
  }
  const simplifiedShared = new Map<string, Ring>();
  for (const [key, entry] of sharedSources) {
    simplifiedShared.set(key, simplifyRing(entry.points, toleranceFor(centreOf(entry.points))));
  }
  /** Whether a ring's run traverses the stored arc in its stored direction. */
  const traversesForward = (run: Ring, stored: Ring): boolean | null => {
    const same = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
    if (same(run[0], stored[0])) return true;
    if (same(run[0], stored[stored.length - 1])) return false;
    if (run.length > 1) {
      if (same(run[1], stored[0])) return true;
      if (same(run[1], stored[stored.length - 2])) return false;
    }
    return null;
  };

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
        const key = arcKey(run.points);
        segment = simplifiedShared.get(key) as Ring;
        if (traversesForward(run.points, sharedSources.get(key)?.points as Ring) === false) {
          segment = [...segment].reverse();
        }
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
export const VERTEX_BUDGET = 40_000;

/** Planar exterior-ring area in square degrees; fine at city scale. */
export function ringAreaDeg2(ring: Ring): number {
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
  return polygons.filter(
    (polygon) => polygon.length > 0 && ringAreaDeg2(polygon[0]) >= minAreaDeg2,
  );
}

export interface Box {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

function clipEdge(
  points: Ring,
  inside: (p: [number, number]) => boolean,
  intersect: (a: [number, number], b: [number, number]) => [number, number],
): Ring {
  const out: Ring = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[(i + points.length - 1) % points.length];
    const b = points[i];
    const aIn = inside(a);
    const bIn = inside(b);
    if (bIn) {
      if (!aIn) out.push(intersect(a, b));
      out.push(b);
    } else if (aIn) {
      out.push(intersect(a, b));
    }
  }
  return out;
}

/**
 * Sutherland-Hodgman clip of a closed ring to an axis-aligned box. Rings far
 * outside the frame carry most of a national dataset's vertices; clipping
 * first spends the detail budget where it can actually be seen.
 */
export function clipRingToBox(ring: Ring, box: Box): Ring {
  const lerpLon = (a: [number, number], b: [number, number], lon: number): [number, number] => [
    lon,
    a[1] + ((b[1] - a[1]) * (lon - a[0])) / (b[0] - a[0]),
  ];
  const lerpLat = (a: [number, number], b: [number, number], lat: number): [number, number] => [
    a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]),
    lat,
  ];
  let points = ring;
  points = clipEdge(
    points,
    (p) => p[0] >= box.minLon,
    (a, b) => lerpLon(a, b, box.minLon),
  );
  points = clipEdge(
    points,
    (p) => p[0] <= box.maxLon,
    (a, b) => lerpLon(a, b, box.maxLon),
  );
  points = clipEdge(
    points,
    (p) => p[1] >= box.minLat,
    (a, b) => lerpLat(a, b, box.minLat),
  );
  points = clipEdge(
    points,
    (p) => p[1] <= box.maxLat,
    (a, b) => lerpLat(a, b, box.maxLat),
  );
  return points;
}
