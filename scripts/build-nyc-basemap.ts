/**
 * Builds the committed NYC basemap from Census TIGER geometry.
 *
 * Run manually with `bun run scripts/build-nyc-basemap.ts`; the app never
 * touches the network. The output is `src/data/nyc-basemap.json`: surrounding
 * land, tidal water, county/state borders and a few place labels, all
 * simplified to a zoom-1 detail budget that stays readable at 8x.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { geoArea } from "d3-geo";
import type { Feature, FeatureCollection, MultiLineString, MultiPolygon } from "geojson";
import {
  type Box,
  bordersFromArcs,
  clipRingToBox,
  countVertices,
  dropTinyPolygons,
  MIN_WATER_AREA_DEG2,
  normalizeWinding,
  polygonsOfFeature,
  type Ring,
  ringAreaDeg2,
  simplifyRing,
  simplifySharedRings,
  VERTEX_BUDGET,
} from "./basemap/geometry";

const ENVELOPE: Box = { minLon: -74.49, maxLon: -73.47, minLat: 40.48, maxLat: 40.94 };
/** Manhattan only for the road grid: the app draws the streets under the Division overlay. */
const MANHATTAN: Box = { minLon: -74.02, maxLon: -73.93, minLat: 40.7, maxLat: 40.82 };

/** The city itself comes from NYC OpenData borough shapes, drawn on top. */
/** Borough polygon parts under ~2 px^2 at zoom 1 are speckle, not map. */
const MIN_BOROUGH_AREA_DEG2 = 2e-6;

const BOROUGH_COUNTIES = new Set([
  "Bronx County",
  "Kings County",
  "New York County",
  "Queens County",
  "Richmond County",
]);

const TIGERWEB = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb";
const NHD = "https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer";

/** Census counties (land and water together) - the base land plate. */
const COUNTIES_URL = `${TIGERWEB}/tigerWMS_Current/MapServer/82`;
/** TIGER areal hydrography: rivers, bays, ocean. */
const HYDRO_URL = `${TIGERWEB}/Hydro/MapServer/1`;
/** TIGER local roads: the Manhattan street grid, drawn as faint hairlines. */
const ROADS_URL = `${TIGERWEB}/Transportation/MapServer/7`;
/** USGS NHD area and waterbody, filling gaps in the TIGER water union. */
const NHD_AREA_URL = `${NHD}/9`;
const NHD_BODY_URL = `${NHD}/12`;
/** NYC OpenData borough boundaries: the shoreline authority for the city. */
const BOROUGHS_URL = "https://data.cityofnewyork.us/resource/gthc-hcne.geojson?$limit=10";

interface GeoJsonResponse {
  type: string;
  features?: Feature[];
  exceededTransferLimit?: boolean;
  error?: { message: string };
}

/** Raw responses are cached so iterating on the pipeline does not refetch. */
const CACHE_DIR = new URL("../node_modules/.cache/nyc-basemap/", import.meta.url);

/** Fetches any GeoJSON endpoint through the same cache. */
async function fetchGeoJson(url: string): Promise<Feature[]> {
  const cacheFile = new URL(`${url.replace(/[^a-z0-9]+/gi, "-")}.json`, CACHE_DIR);
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, "utf8")) as Feature[];
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = (await response.json()) as GeoJsonResponse;
  if (body.error) throw new Error(`${url}: ${body.error.message}`);
  const features = body.features ?? [];
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(features));
  return features;
}

async function query(url: string, offset = 0, envelope: Box = ENVELOPE): Promise<Feature[]> {
  const cacheFile = new URL(`${url.replace(/[^a-z0-9]+/gi, "-")}-${offset}.json`, CACHE_DIR);
  if (existsSync(cacheFile)) {
    return JSON.parse(readFileSync(cacheFile, "utf8")) as Feature[];
  }
  const params = new URLSearchParams({
    where: "1=1",
    geometry: `${envelope.minLon},${envelope.minLat},${envelope.maxLon},${envelope.maxLat}`,
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "*",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
    resultOffset: String(offset),
  });
  const response = await fetch(`${url}/query?${params}`);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = (await response.json()) as GeoJsonResponse;
  if (body.error) throw new Error(`${url}: ${body.error.message}`);
  const features = body.features ?? [];
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(features));
  if (body.exceededTransferLimit) features.push(...(await query(url, offset + features.length)));
  return features;
}

/** Clips every ring of every polygon to the context envelope. */
function clipPolygons(polygons: Ring[][]): Ring[][] {
  return polygons
    .map((polygon) =>
      polygon.map((ring) => clipRingToBox(ring, ENVELOPE)).filter((ring) => ring.length >= 4),
    )
    .filter((polygon) => polygon.length > 0);
}

/** Drops water holes (islands) too small to see at this scale. */
function trimHoles(polygon: Ring[]): Ring[] {
  return [
    polygon[0],
    ...polygon.slice(1).filter((hole) => ringAreaDeg2(hole) >= MIN_WATER_AREA_DEG2),
  ];
}

/** Five decimals is about a metre - far below the detail budget - and halves the file. */
function cleanRing(ring: Ring): Ring {
  const out: Ring = [];
  for (const [x, y] of ring) {
    const p: [number, number] = [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
}

async function main(): Promise<void> {
  const [counties, hydro, nhdArea, nhdBody, streets] = await Promise.all([
    query(COUNTIES_URL),
    query(HYDRO_URL),
    query(NHD_AREA_URL),
    query(NHD_BODY_URL),
    query(ROADS_URL, 0, MANHATTAN),
  ]);

  // Land: every county except the boroughs, normalized and simplified with
  // shared arcs so neighbouring fills never gap. State per exterior ring is
  // kept for border classification.
  const landPolygons: Ring[][] = [];
  const landState: string[] = [];
  for (const county of counties) {
    if (BOROUGH_COUNTIES.has(String(county.properties?.NAME ?? ""))) continue;
    const state = String(county.properties?.STATE ?? "");
    for (const polygon of clipPolygons(polygonsOfFeature(county))) {
      landPolygons.push(normalizeWinding(polygon));
      landState.push(state);
    }
  }
  const exteriors = landPolygons.map((polygon) => polygon[0]);
  const { rings: simplifiedExteriors, shared } = simplifySharedRings(exteriors);
  const { state: stateBorderRings, county: countyBorderRings } = bordersFromArcs(shared, landState);

  const land: FeatureCollection = {
    type: "FeatureCollection",
    features: simplifiedExteriors.map((ring, index) => ({
      type: "Feature",
      properties: { state: landState[index] },
      geometry: { type: "Polygon", coordinates: [cleanRing(ring)] },
    })),
  };

  // Water: the union of every source, normalized, tiny ponds dropped, then
  // simplified with shared arcs so adjacent water pieces stay glued.
  const waterPolygons: Ring[][] = [];
  for (const feature of [...hydro, ...nhdArea, ...nhdBody]) {
    for (const polygon of clipPolygons(polygonsOfFeature(feature))) {
      waterPolygons.push(normalizeWinding(trimHoles(polygon)));
    }
  }
  const keptWater = dropTinyPolygons(waterPolygons, MIN_WATER_AREA_DEG2);
  console.log(
    "water polygons:",
    waterPolygons.length,
    "kept:",
    keptWater.length,
    "raw verts:",
    waterPolygons.reduce((n, polygon) => n + polygon.reduce((m, ring) => m + ring.length, 0), 0),
  );
  const waterRings = keptWater.flat();
  const { rings: simplifiedWaterRings } = simplifySharedRings(waterRings);
  const simplifiedWater: Ring[][] = [];
  let cursor = 0;
  for (const polygon of keptWater) {
    simplifiedWater.push(simplifiedWaterRings.slice(cursor, cursor + polygon.length));
    cursor += polygon.length;
  }
  const water: Feature<MultiPolygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "MultiPolygon",
      coordinates: simplifiedWater
        .map((polygon) => polygon.map(cleanRing))
        .map((polygon) => normalizeWinding(polygon))
        .filter(
          (polygon) =>
            polygon[0].length >= 4 &&
            geoArea({ type: "Polygon", coordinates: polygon } as never) <= Math.PI,
        ),
    },
  };

  // Roads: one hairline network, Douglas-Peucker at ~20 m and deduplicated
  // points, so the grid reads as texture instead of a megabyte hairball.
  const roadLines: Ring[] = [];
  for (const feature of streets) {
    const geometry = feature.geometry;
    if (!geometry) continue;
    const lines =
      geometry.type === "LineString"
        ? [geometry.coordinates]
        : geometry.type === "MultiLineString"
          ? geometry.coordinates
          : [];
    for (const raw of lines) {
      const simplified = cleanRing(simplifyRing(raw as Ring, 4e-4));
      if (simplified.length >= 2) roadLines.push(simplified);
    }
  }
  const roads: Feature<MultiLineString> = {
    type: "Feature",
    properties: {},
    geometry: { type: "MultiLineString", coordinates: roadLines },
  };

  const line = (rings: Ring[]): MultiLineString => ({
    type: "MultiLineString",
    coordinates: rings.map(cleanRing).filter((ring) => ring.length >= 2),
  });
  const countyBorders: Feature<MultiLineString> = {
    type: "Feature",
    properties: {},
    geometry: line(countyBorderRings),
  };
  const stateBorders: Feature<MultiLineString> = {
    type: "Feature",
    properties: {},
    geometry: line(stateBorderRings),
  };

  // Boroughs: the same detail treatment as the surrounding basemap, at the
  // focus layer's own scale. No corner-cutting smoothing - Douglas-Peucker at
  // the shared-arc budget keeps the shoreline honest.
  const boroughs = await fetchGeoJson(BOROUGHS_URL);
  const boroughRings: Ring[] = [];
  const boroughCounts: number[][] = [];
  for (const feature of boroughs) {
    const counts: number[] = [];
    for (const polygon of polygonsOfFeature(feature)) {
      if (ringAreaDeg2(polygon[0]) < MIN_BOROUGH_AREA_DEG2) continue;
      const normalized = normalizeWinding(polygon);
      counts.push(normalized.length);
      boroughRings.push(...normalized);
    }
    boroughCounts.push(counts);
  }
  const { rings: simplifiedBoroughRings } = simplifySharedRings(boroughRings);
  let boroughCursor = 0;
  const boroughFeatures = boroughs.map((feature, index) => {
    const polygons = boroughCounts[index].map((count) => {
      const rings = simplifiedBoroughRings.slice(boroughCursor, boroughCursor + count);
      boroughCursor += count;
      return rings;
    });
    return {
      type: "Feature",
      id: index + 1,
      properties: {
        BoroCode: Number(feature.properties?.borocode),
        BoroName: String(feature.properties?.boroname),
      },
      geometry: { type: "MultiPolygon", coordinates: polygons },
    };
  });
  const boroughVertices = simplifiedBoroughRings.reduce((n, ring) => n + ring.length, 0);
  console.log("borough vertices:", boroughVertices);
  writeFileSync(
    new URL("../src/data/nyc-boroughs.json", import.meta.url),
    JSON.stringify({ type: "FeatureCollection", features: boroughFeatures }),
  );

  const labels = [
    { text: "NEW JERSEY", lon: -74.3, lat: 40.76, kind: "state" },
    { text: "NASSAU", lon: -73.55, lat: 40.7, kind: "county" },
    { text: "WESTCHESTER", lon: -73.72, lat: 40.9, kind: "county" },
  ];

  const counts = {
    land: land.features.reduce((n, feature) => n + countVertices(feature.geometry), 0),
    water: countVertices(water.geometry),
    countyBorders: countVertices(countyBorders.geometry),
    stateBorders: countVertices(stateBorders.geometry),
    roads: countVertices(roads.geometry),
  };
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  console.log("vertices:", counts, "total:", total, "budget:", VERTEX_BUDGET);
  if (total > VERTEX_BUDGET) throw new Error(`basemap over budget: ${total} > ${VERTEX_BUDGET}`);

  writeFileSync(
    new URL("../src/data/nyc-basemap.json", import.meta.url),
    JSON.stringify({ land, water, countyBorders, stateBorders, roads, labels }),
  );
  console.log("wrote src/data/nyc-basemap.json");
}

await main();
