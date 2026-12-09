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
