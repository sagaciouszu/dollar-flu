import type { GeoContext, GeoPermissibleObjects } from "d3-geo";
import {
  type GeoProjection,
  geoAlbersUsa,
  geoGraticule10,
  geoMercator,
  geoNaturalEarth1,
  geoPath,
} from "d3-geo";
import type { FeatureCollection } from "geojson";

export interface ProjectedMap {
  (point: [number, number]): [number, number] | null;
  path: (object: GeoPermissibleObjects) => string;
  graticule: () => string;
  /** Path generator bound to a caller's own context, for canvas renderers. */
  contextPath: (context: GeoContext) => (object: GeoPermissibleObjects) => void;
}

function wrap(projection: GeoProjection): ProjectedMap {
  const pathGenerator = geoPath(projection);
  const project = ((point: [number, number]) =>
    (projection(point) as [number, number] | null) ?? null) as ProjectedMap;
  project.path = (object) => pathGenerator(object) ?? "";
  // The graticule covers the whole globe; cache it so a re-render never
  // re-projects thousands of segments.
  let graticulePath: string | null = null;
  project.contextPath = (context) => {
    const generator = geoPath(projection, context);
    return (object) => {
      generator(object);
    };
  };
  project.graticule = () => {
    if (graticulePath === null) graticulePath = pathGenerator(geoGraticule10()) ?? "";
    return graticulePath;
  };
  return project;
}

/** Clip to the frame: content outside it is never visible, at any zoom level. */
function clipToFrame(projection: GeoProjection, width: number, height: number): GeoProjection {
  // Composite projections (geoAlbersUsa) manage their own clipping and do not
  // expose clipExtent.
  if (typeof projection.clipExtent !== "function") return projection;
  return projection.clipExtent([
    [0, 0],
    [width, height],
  ]);
}

export function worldProjection(width: number, height: number): ProjectedMap {
  return wrap(
    clipToFrame(geoNaturalEarth1(), width, height).fitSize([width, height], { type: "Sphere" }),
  );
}

export function usProjection(
  width: number,
  height: number,
  states: FeatureCollection,
): ProjectedMap {
  return wrap(clipToFrame(geoAlbersUsa(), width, height).fitSize([width, height], states));
}

export function nycProjection(
  width: number,
  height: number,
  boroughs: FeatureCollection,
): ProjectedMap {
  return wrap(clipToFrame(geoMercator(), width, height).fitSize([width, height], boroughs));
}
