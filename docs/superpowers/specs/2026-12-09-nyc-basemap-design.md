# NYC basemap v2 - design

Date: 2026-12-09
Status: proposed

## Intent

The NYC view should read like a genuinely zoomed-in map. Today the surrounding
land comes from `us-atlas` counties-10m: only 17 counties intersect the frame
and they total 326 vertices, so the merged coastline is a 130-point blob. The
boroughs themselves are detailed (7,149 vertices from NYC OpenData), which makes
the mismatch obvious. On top of that, county polygons include water, so the
Hudson and East River are painted as land unless a water layer covers them.

Goal: rebuild the surrounding land from real, high-detail data with a deliberate
detail budget, draw water honestly, show only the borders and labels a map at
this scale would show, and keep the boroughs as the focus.

## Goals

- Accurate land/water separation around the five boroughs: the budget is tuned
  at zoom 1 and degrades gracefully at 8x (vectors scale; the backdrop softens
  rather than breaks).
- A visible, distinct border hierarchy outside NYC (county hairlines, state lines).
- A few tasteful place labels outside NYC.
- Small committed data file, deterministic build script, tested invariants.
- The borough choropleth, hotspots, milestones, Division overlay and POIs keep
  their current look and priority.

## Non-goals / anti-goals

- Do not change the World or United States views.
- Do not redraw the borough geometry (it is the focus and is already detailed).
- Do not turn the backdrop into a competing layer: no saturated colors, no
  road networks, no building footprints.
- No runtime network requests: data is preprocessed and committed.

## Constraints

- Offline runtime; the build script may use the network once, manually.
- d3-geo spherical winding: exterior rings must be clockwise or polygons are
  interpreted as the rest of the sphere (this project has been bitten before).
- Frame at zoom 1: lon -74.468..-73.487, lat 40.4966..40.9149 (960x540 viewBox,
  projection fitted to the boroughs). Pan clamping never reveals more.
- Only NY and NJ are inside the frame (CT starts above the top edge).

## Approaches considered

1. **Polish the coarse atlas** - keep 10m counties, drop the radial fade, add
   state borders and labels. Cheap, but the coastline stays kilometre-wrong at
   city zoom; the core complaint survives.
2. **Real basemap from Census TIGER** (chosen) - fetch high-detail county and
   hydro geometry for the frame, simplify with a distance-aware budget, dissolve
   borders by edge cancellation, commit compact JSON.
3. **Water-first abstraction** - no county lines, just land silhouette, state
   border and labels with a softer coastline treatment. Visually calm but
   deliberately less accurate.

Why 2: the instruction is "as if it were a zoomed in map"; 1 and 3 keep the
low-resolution coastline that has caused every previous attempt to be rejected.

## Data build

Script: `scripts/build-nyc-basemap.ts` (bun, run manually; not part of the app
bundle). Output: `src/data/nyc-basemap.json`, committed.

Sources (WGS84 GeoJSON via TIGERweb REST):

- Counties: `TIGERweb/tigerWMS_Current/MapServer/82` (17 features in frame,
  63,307 vertices).
- Areal hydrography: `TIGERweb/Hydro/MapServer/1` (2,160 features, ~161k
  vertices; H2030 lake/pond, H3010 stream/river, H2040 reservoir, H2051
  bay/estuary, H3020 canal, H2053 ocean). Verified to cover the Hudson, Upper
  Bay, East River, Kill Van Kull and Arthur Kill at mid-channel.
- Ocean/waterbody gaps: USGS NHD `nhd/MapServer/9` and `/12` (paginated). Used
  as an additional water union so open ocean stays water even where TIGER's
  layer is thin.

Processing steps:

1. Query each source with the context envelope; assert no `error` in the
   response and non-empty features.
2. Normalize winding per polygon: compare `geoArea` as-is versus all rings
   reversed; keep the smaller (a correct local polygon is < 2 pi steradians).
3. Exclude the five borough counties (36005, 36047, 36061, 36081, 36085) from
   the land layer: the NYC OpenData borough shapes are the sole shoreline
   authority for the city, drawn on top, so TIGER land cannot fringe them.
4. Simplify with Douglas-Peucker, tolerance in degrees derived from a pixel
   budget at zoom 1 (1 px ~ 0.00102 deg lon): 0.3 px within 0.15 deg of the city
   bbox, rising linearly to 0.8 px at the frame edge. Then one Chaikin pass for
   the land, two for water. This is a zoom-1 budget: at 8x the error scales with
   the vectors (2.4-6.4 px), which is acceptable for a dim backdrop.
5. Build a shared-edge topology before simplifying: split every county ring into
   maximal runs of shared edges (24,214 shared edges on raw vertices) and unique
   runs; simplify each shared arc exactly once and reuse it from both counties
   (reversed as needed), so neighbouring fills never gap and border lines stay
   glued to the simplified coastline.
6. Drop water polygons whose projected area is under 0.6 px^2 (tiny ponds).
7. Borders come from the same arc topology: shared arcs between counties of
   different states become state borders; other shared arcs become county
   borders. Each edge is stored once.
8. Labels are authored by hand (state and county names placed on the land):
   `{ text, lon, lat, kind }`.

Output shape:

```json
{
  "land": { "type": "FeatureCollection", "features": [] },
  "water": { "type": "Feature", "geometry": { "type": "MultiPolygon" } },
  "countyBorders": { "type": "Feature", "geometry": { "type": "MultiLineString" } },
  "stateBorders": { "type": "Feature", "geometry": { "type": "MultiLineString" } },
  "labels": [{ "text": "NEW JERSEY", "lon": -74.08, "lat": 40.7, "kind": "state" }]
}
```

Budget: total vertices under 40,000 in the committed file (land <= 4k, water
<= 34k, borders <= 3k). The script prints counts and fails if over budget. The
budget is a zoom-1 artifact: it keeps the backdrop readable at 8x without
inflating the file.

## Rendering

`src/data/geo.ts` stops building the NYC context from `us-atlas` and reads the
committed basemap. The old `nycContextFeatures`, `nycContextLand`,
`nycContextCounties` and their smoothing constants are removed.

Layer order inside the zoom transform (MapPanel, level 2 only):

1. graticule (unchanged)
2. land fill (one path per county feature, same fill, no stroke)
3. water fill (single merged path)
4. county borders (hairline, faint)
5. state borders (hairline, stronger)
6. outside labels (uppercase, tracking-widest, dim)
7. borough choropleth + reticle
8. Division overlay, travel arcs, hotspots, milestones, POI layer, region labels
   (unchanged order)

CSS (`src/index.css`): keep `.basemap-fill`, rework it to the muted land tone;
replace `.basemap-counties` and `.basemap-outline` with `.basemap-water`,
`.basemap-county-border`, `.basemap-state-border`, `.basemap-label`. No radial
fade mask: the border hierarchy itself provides the depth cue.

Detail balance: land and water at 0.4-1.2 px, borders always screen-constant
(non-scaling strokes), labels screen-constant via `inverse`.

## Testing

- `src/data/__tests__/` (or the map test folder): data invariants over the
  committed JSON:
  - every polygon has `geoArea` < 2 pi (winding is d3-correct);
  - water contains Hudson mid-channel, East River mid-channel, Upper Bay;
  - land contains Jersey City, Yonkers, Hempstead;
  - bounds cover the frame at zoom 1;
  - vertex budget.
- Unit tests for the build script's pure helpers (winding normalization,
  distance-aware tolerance, edge cancellation). The script is not imported by
  the app.
- Existing MapPanel tests must stay green.
- Visual check by the main agent at 1x and 8x on all three levels.

## Open items (my calls unless corrected)

- Outside labels: state names plus at most two county names, dim and sparse.
- County borders kept but very faint; state borders clearly stronger.
- Land tone stays in the current dark family; water is the map field
  background, so the map reads as "land plate on void" like the rest of the app.
