import { geoArea, geoBounds, geoCentroid } from "d3-geo";
import type { Feature, FeatureCollection } from "geojson";
import { feature, merge } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import usCountiesTopo from "us-atlas/counties-10m.json";
import usTopo from "us-atlas/states-10m.json";
import worldTopo from "world-atlas/countries-110m.json";
import nycRaw from "@/data/nyc-boroughs.json";
import { type Point, simplifyRing, smoothRing } from "@/lib/simplify";
import type { PatchId, PatchTree } from "@/sim/types";

const NYC_CENTROIDS: Record<string, [number, number]> = {
  MN: [-73.97, 40.78],
  BX: [-73.86, 40.84],
  BK: [-73.95, 40.65],
  QN: [-73.79, 40.73],
  SI: [-74.15, 40.58],
};

function centroidsByFeatureId(
  topo: Topology<Record<string, GeometryCollection>>,
  objectName: string,
): Map<string, [number, number]> {
  const fc = feature(topo, topo.objects[objectName]) as unknown as FeatureCollection;
  const out = new Map<string, [number, number]>();
  for (const f of fc.features as Feature[]) {
    if (f.id === undefined || f.id === null) continue;
    const [lon, lat] = geoCentroid(f);
    out.set(String(f.id), [lon, lat]);
  }
  return out;
}

let cache: {
  countries: Map<string, [number, number]>;
  states: Map<string, [number, number]>;
} | null = null;

function featureCentroids() {
  if (!cache) {
    cache = {
      countries: centroidsByFeatureId(
        worldTopo as unknown as Topology<Record<string, GeometryCollection>>,
        "countries",
      ),
      states: centroidsByFeatureId(
        usTopo as unknown as Topology<Record<string, GeometryCollection>>,
        "states",
      ),
    };
  }
  return cache;
}

/** [lon, lat] centroids for every patch that carries a geoKey. */
export function patchCentroids(tree: PatchTree): Map<PatchId, [number, number]> {
  const { countries, states } = featureCentroids();
  const out = new Map<PatchId, [number, number]>();
  for (const node of tree.nodes.values()) {
    if (!node.geoKey) continue;
    const centroid =
      NYC_CENTROIDS[node.geoKey] ?? states.get(node.geoKey) ?? countries.get(node.geoKey);
    if (centroid) out.set(node.id, centroid);
  }
  return out;
}

let worldFc: FeatureCollection | null = null;
let usFc: FeatureCollection | null = null;
let nycFc: FeatureCollection | null = null;

export function worldFeatures(): FeatureCollection {
  if (!worldFc) {
    worldFc = feature(
      worldTopo as unknown as Topology<Record<string, GeometryCollection>>,
      (worldTopo as unknown as Topology<Record<string, GeometryCollection>>).objects.countries,
    ) as unknown as FeatureCollection;
  }
  return worldFc;
}

export function usStateFeatures(): FeatureCollection {
  if (!usFc) {
    usFc = feature(
      usTopo as unknown as Topology<Record<string, GeometryCollection>>,
      (usTopo as unknown as Topology<Record<string, GeometryCollection>>).objects.states,
    ) as unknown as FeatureCollection;
  }
  return usFc;
}

const BORO_CODE: Record<number, string> = {
  1: "MN",
  2: "BX",
  3: "BK",
  4: "QN",
  5: "SI",
};

// A few source polygons are wound the wrong way for spherical GeoJSON, which
// makes d3-geo treat them as the whole planet minus a speck (world-sized bounds).
function rewindPolygon(polygon: number[][][]): number[][][] {
  const area = geoArea({ type: "Polygon", coordinates: polygon } as never);
  if (area <= 2 * Math.PI) return polygon;
  return polygon.map((ring) => [...ring].reverse());
}

export function nycBoroughFeatures(): FeatureCollection {
  if (!nycFc) {
    const raw = nycRaw as unknown as FeatureCollection;
    nycFc = {
      type: "FeatureCollection",
      features: raw.features.map((f) => {
        const code =
          BORO_CODE[Number((f.properties as { BoroCode?: number } | null)?.BoroCode ?? 0)];
        const geometry = f.geometry as { type: string; coordinates: number[][][][] };
        return {
          ...f,
          id: code ?? "??",
          geometry: { ...geometry, coordinates: geometry.coordinates.map(rewindPolygon) },
        };
      }),
    } as unknown as FeatureCollection;
  }
  return nycFc;
}

let contextFc: FeatureCollection | null = null;
let contextLandFc: Feature | null = null;

/** Padded bounds of the NYC view; rings outside them are invisible and only cost render time. */
const NYC_CONTEXT_BOUNDS = { minLon: -75.2, maxLon: -72.6, minLat: 39.6, maxLat: 41.8 };

function nearContext(feature: Feature): boolean {
  const [[minLon, minLat], [maxLon, maxLat]] = geoBounds(feature);
  return (
    maxLon >= NYC_CONTEXT_BOUNDS.minLon &&
    minLon <= NYC_CONTEXT_BOUNDS.maxLon &&
    maxLat >= NYC_CONTEXT_BOUNDS.minLat &&
    minLat <= NYC_CONTEXT_BOUNDS.maxLat
  );
}

/**
 * Surrounding states near NYC, at the atlas's native detail. The 10m source is
 * already coarser than the borough geometry, so no further simplification: the
 * most realistic coastline available locally is the raw one.
 */
/**
 * Matches the preprocessed NYC borough geometry (Douglas-Peucker at 1e-3
 * degrees, ~110 m, then Chaikin corner-cutting), so the surrounding land has
 * the same definition as the city itself.
 */
const NYC_DETAIL_TOLERANCE = 0.001;

function ringInContext(ring: Point[]): boolean {
  let minLon = Number.POSITIVE_INFINITY;
  let maxLon = Number.NEGATIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return (
    maxLon >= NYC_CONTEXT_BOUNDS.minLon &&
    minLon <= NYC_CONTEXT_BOUNDS.maxLon &&
    maxLat >= NYC_CONTEXT_BOUNDS.minLat &&
    minLat <= NYC_CONTEXT_BOUNDS.maxLat
  );
}

function smoothFeature(feature: Feature): Feature {
  const geometry = feature.geometry;
  if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) {
    return feature;
  }
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const processed = polygons
    .map((polygon) =>
      polygon.map((ring) => smoothRing(simplifyRing(ring as Point[], NYC_DETAIL_TOLERANCE), 2)),
    )
    // Filter whole polygons by their outer ring: dropping rings individually can
    // orphan a hole, which d3-geo misreads as an exterior with inverted winding.
    .filter((polygon) => polygon.length > 0 && ringInContext(polygon[0]));
  if (processed.length === 0) return feature;
  return {
    ...feature,
    geometry: {
      ...geometry,
      coordinates: geometry.type === "Polygon" ? processed[0] : processed,
    },
  } as Feature;
}

export function nycContextFeatures(): FeatureCollection {
  if (!contextFc) {
    // Filter by geometry bounds, not centroid: New York State's centroid is far
    // upstate, yet the land around the city is exactly what should be drawn.
    contextFc = {
      type: "FeatureCollection",
      features: usStateFeatures().features.filter(nearContext).map(smoothFeature),
    };
  }
  return contextFc;
}

/**
 * The surrounding land as one merged shape built from county polygons.
 *
 * State outlines are drawn at roughly one vertex every few kilometres, so
 * smoothing them turns the coast into rounded blobs. Counties carry the same
 * coast at several times the vertex density, and merging them through the
 * shared topology dissolves the internal borders - one continuous landmass with
 * an outline that holds its shape at city zoom.
 */
export function nycContextLand(): Feature {
  if (!contextLandFc) {
    const topo = usCountiesTopo as unknown as Topology<Record<string, GeometryCollection>>;
    const counties = feature(topo, topo.objects.counties) as unknown as FeatureCollection;
    const keep = new Set(
      counties.features.filter(nearContext).map((f) => String(f.id ?? "").padStart(5, "0")),
    );
    const geometries = topo.objects.counties.geometries.filter((g) =>
      keep.has(String(g.id ?? "").padStart(5, "0")),
    );
    const merged = merge(topo as never, geometries as never);
    contextLandFc = smoothFeature({ type: "Feature", geometry: merged } as Feature);
  }
  return contextLandFc;
}

let countyFc: FeatureCollection | null = null;

function usCountyFeatures(): FeatureCollection {
  if (!countyFc) {
    countyFc = feature(
      usCountiesTopo as unknown as Topology<Record<string, GeometryCollection>>,
      (usCountiesTopo as unknown as Topology<Record<string, GeometryCollection>>).objects.counties,
    ) as unknown as FeatureCollection;
  }
  return countyFc;
}

let contextCountyFc: FeatureCollection | null = null;

/** County boundaries inside the context states: the internal line-work of the overmap. */
export function nycContextCounties(): FeatureCollection {
  if (!contextCountyFc) {
    const prefixes = new Set(
      nycContextFeatures().features.map((f) => String(f.id ?? "").padStart(2, "0")),
    );
    contextCountyFc = {
      type: "FeatureCollection",
      features: usCountyFeatures().features.filter((f) =>
        prefixes.has(
          String(f.id ?? "")
            .padStart(5, "0")
            .slice(0, 2),
        ),
      ),
    };
  }
  return contextCountyFc;
}
