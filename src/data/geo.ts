import { geoArea, geoBounds, geoCentroid, geoContains } from "d3-geo";
import type { Feature, FeatureCollection } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import usTopo from "us-atlas/states-10m.json";
import worldTopo from "world-atlas/countries-110m.json";
import nycRaw from "@/data/nyc-boroughs.json";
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
    out.set(String(f.id), anchorPoint(f));
  }
  return out;
}

/**
 * A point guaranteed to sit on the feature, for markers and labels.
 *
 * geoCentroid is a spherical average: for concave or multi-part shapes
 * (Hawaii, France, Indonesia...) it lands in open water. Try the centroid
 * first, then the centroid of each polygon part largest-first, then the
 * bounding-box centre - whichever is actually contained by the feature.
 */
export function anchorPoint(f: Feature): [number, number] {
  const centroid = geoCentroid(f);
  if (geoContains(f, centroid)) return centroid;
  const geometry = f.geometry;
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  const ranked = polygons
    .map((p) => ({ p, area: geoArea({ type: "Polygon", coordinates: p } as never) }))
    .sort((a, b) => b.area - a.area);
  for (const { p } of ranked) {
    const part = {
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates: p },
    } as Feature;
    const c = geoCentroid(part);
    if (geoContains(f, c)) return c;
  }
  const [[west, south], [east, north]] = geoBounds(f);
  const boxCentre: [number, number] = [(west + east) / 2, (south + north) / 2];
  if (geoContains(f, boxCentre)) return boxCentre;
  // Last resort for shapes with holes: scan the bounding box.
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const candidate: [number, number] = [
        west + ((east - west) * i) / steps,
        south + ((north - south) * j) / steps,
      ];
      if (geoContains(f, candidate)) return candidate;
    }
  }
  return centroid;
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

/** Natural Earth country features, for the world scope plate. */
export function worldFeatures(): FeatureCollection {
  if (!worldFc) {
    worldFc = feature(
      worldTopo as unknown as Topology<Record<string, GeometryCollection>>,
      (worldTopo as unknown as Topology<Record<string, GeometryCollection>>).objects.countries,
    ) as unknown as FeatureCollection;
  }
  return worldFc;
}

/** US state features, for the national scope plate. */
export function usFeatures(): FeatureCollection {
  if (!usFc) {
    usFc = feature(
      usTopo as unknown as Topology<Record<string, GeometryCollection>>,
      (usTopo as unknown as Topology<Record<string, GeometryCollection>>).objects.states,
    ) as unknown as FeatureCollection;
  }
  return usFc;
}

let nycFc: FeatureCollection | null = null;

const BORO_CODE: Record<number, string> = {
  1: "MN",
  2: "BX",
  3: "BK",
  4: "QN",
  5: "SI",
};

// A few source polygons are wound the wrong way for spherical GeoJSON, which
// makes d3-geo treat them as the whole planet minus a speck (world-sized bounds).
// Decide on the exterior ring only, then reverse every ring of that polygon so
// the holes keep their relation to it. A well-wound exterior with an odd hole
// must not be flipped.
function rewindPolygon(polygon: number[][][]): number[][][] {
  const exteriorArea = geoArea({ type: "Polygon", coordinates: [polygon[0]] } as never);
  if (exteriorArea <= 2 * Math.PI) return polygon;
  return polygon.map((ring) => [...ring].reverse()) as number[][][];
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
          geometry: {
            ...geometry,
            coordinates:
              geometry.type === "Polygon"
                ? [rewindPolygon(geometry.coordinates as unknown as number[][][])]
                : geometry.coordinates.map(rewindPolygon),
          },
        };
      }),
    } as unknown as FeatureCollection;
  }
  return nycFc;
}
