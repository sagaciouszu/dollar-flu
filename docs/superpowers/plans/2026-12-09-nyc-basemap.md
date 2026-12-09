# NYC Basemap v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the NYC view's surrounding land and water from high-detail Census TIGER geometry so it reads like a genuinely zoomed-in map, with the five boroughs still the focus.

**Architecture:** A one-off bun script fetches TIGER counties + hydrography for the frame envelope, normalizes d3-geo winding, simplifies rings through a shared-arc topology (so adjacent counties never gap), extracts county/state borders by edge cancellation, and writes a compact committed JSON. `MapPanel` renders it as land fill, water fill, border hairlines and sparse labels; the old `us-atlas` NYC context pipeline is deleted.

**Tech Stack:** TypeScript, bun (script), d3-geo, topojson-client (only for US/World views, not NYC), Vitest, React.

**Spec:** `docs/superpowers/specs/2026-12-09-nyc-basemap-design.md`

## Global Constraints

- Offline runtime. Only `scripts/build-nyc-basemap.ts` touches the network, and only when run manually.
- d3-geo winding: every committed polygon must satisfy `geoArea(feature) < 2 * Math.PI` per polygon.
- Frame at zoom 1: lon `-74.4681..-73.4872`, lat `40.4966..40.9149`; context envelope `{ minLon: -74.49, maxLon: -73.47, minLat: 40.48, maxLat: 40.94 }`.
- Tolerance budget at zoom 1 (1 px ≈ 0.00102° lon): 0.3 px within 0.15° of the borough bbox, linear to 0.8 px at the frame edge.
- Total committed vertices < 16,000 (land ≤ 7k, water ≤ 7k, borders ≤ 2k).
- The five borough counties (36005, 36047, 36061, 36081, 36085) are excluded from the basemap land layer; NYC OpenData borough shapes are the sole shoreline authority for the city.
- Dark Division palette only; non-scaling strokes for all borders; nothing below `text-xs` (labels use the `inverse` screen-constant scale).
- Keep the existing layer order after the basemap: choropleth, Division overlay, arcs, hotspots, milestones, POIs, region labels.

## Review Focus

- A polygon ring wound the wrong way (d3 paints the rest of the sphere) - the most likely catastrophic failure; pinned by the winding test in Task 5.
- Water missing over a tidal strait (Hudson, East River, Harlem River, Kill Van Kull) - pins the coverage test in Task 5 with mid-channel points.
- A gap between two simplified adjacent counties showing a water-colored sliver along a border - pinned by the shared-arc test in Task 2.
- The basemap envelope not covering the frame at 8× pan extremes - pinned by the bounds test in Task 5.
- A label landing in water or under a borough - checked visually in Task 7 and bounded by authored coordinates in Task 4.

---

### Task 1: Geometry library - winding and distance-aware tolerance

**Files:**

- Create: `scripts/basemap/geometry.ts`
- Test: `scripts/basemap/__tests__/geometry.test.ts`

**Interfaces:**

- Consumes: `geojson` types, `d3-geo` (`geoArea`, `geoBounds`).
- Produces:
  - `type Ring = [number, number][]`
  - `polygonsOf(geometry: GeoJSON.Geometry | null): Ring[][]`
  - `polygonsOfFeature(feature: Feature): Ring[][]`
  - `normalizeWinding(rings: Ring[]): Ring[]` - reverses all rings of a polygon when `geoArea` says it covers more than 2π.
  - `toleranceFor(point: [number, number]): number` - degrees, per Global Constraints.

- [ ] **Step 1: Write the failing test**

```ts
import { geoArea } from "d3-geo";
import { normalizeWinding, toleranceFor } from "../geometry";

const square = (clockwise: boolean): Ring => {
  const ring: Ring = [
    [-74.0, 40.7],
    [-74.01, 40.7],
    [-74.01, 40.71],
    [-74.0, 40.71],
    [-74.0, 40.7],
  ];
  return clockwise ? ring : [...ring].reverse();
};

it("leaves a correctly wound polygon alone", () => {
  const rings = normalizeWinding([square(true)]);
  expect(rings).toEqual([square(true)]);
  expect(geoArea({ type: "Polygon", coordinates: rings } as never)).toBeLessThan(0.01);
});

it("flips a polygon that d3 would read as the rest of the sphere", () => {
  const rings = normalizeWinding([square(false)]);
  expect(geoArea({ type: "Polygon", coordinates: rings } as never)).toBeLessThan(0.01);
});

it("scales tolerance from the city centre to the frame edge", () => {
  expect(toleranceFor([-73.98, 40.7])).toBeCloseTo(0.3 * 0.00102, 3);
  expect(toleranceFor([-74.468, 40.49])).toBeGreaterThan(toleranceFor([-73.98, 40.7]));
  expect(toleranceFor([-74.468, 40.49])).toBeLessThanOrEqual(0.8 * 0.00102 + 1e-9);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: FAIL - cannot resolve `../geometry`.

- [ ] **Step 3: Implement `scripts/basemap/geometry.ts`**

Borough bbox for distance: lon `-74.2548..-73.7005`, lat `40.4966..40.9149`. Distance in degrees from a point to that bbox, normalized by half the frame diagonal (~0.7°), clamped 0..1; tolerance = (0.3 + 0.5 * t) * 0.00102. `normalizeWinding` uses the `geoArea`-of-the-polygon check per polygon ring set, not a planar shoelace (floating-point cancellation makes shoelace signs unreliable at these scales).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/basemap/geometry.ts scripts/basemap/__tests__/geometry.test.ts
git commit -m "feat(basemap): d3-correct winding and a distance-aware detail budget"
```

---

### Task 2: Shared-arc simplification and border extraction

**Files:**

- Modify: `scripts/basemap/geometry.ts`
- Test: `scripts/basemap/__tests__/geometry.test.ts`

**Interfaces:**

- Consumes: Task 1's `Ring`, `polygonsOfFeature`, `toleranceFor`.
- Produces:
  - `simplifyRing(ring: Ring, tolerance: number): Ring` - Douglas-Peucker, keeps first/last, always returns at least 2 points.
  - `interface SharedArc { rings: [number, number]; points: Ring }`
  - `simplifySharedRings(rings: Ring[]): { rings: Ring[]; shared: SharedArc[] }` - input rings are all county exterior rings in one flat list; output rings have the same length/order. Shared runs are simplified once and reused by both rings (reversed when a ring traverses them backwards).
  - `bordersFromArcs(shared: SharedArc[], ringState: string[]): { state: Ring[]; county: Ring[] }` - arcs between rings of different states go to `state`, the rest to `county`.

Algorithm for the shared runs: key each undirected edge by its sorted endpoint pair; an edge occurring exactly twice is shared. Split each ring into maximal runs of shared edges and maximal runs of unique edges. Canonicalize a shared run by choosing the lexicographically smaller of its forward/reverse vertex sequence, dedupe by that string, simplify once, and rebuild every ring from the simplified runs (reversing where needed).

- [ ] **Step 1: Write the failing test**

```ts
it("keeps adjacent rings glued after simplification", () => {
  // Two squares sharing a noisy edge: [ -74.0, 40.7 ] .. [ -74.0, 40.71 ] with
  // zigzag detail that Douglas-Peucker at a coarse tolerance would drop.
  const left: Ring = [
    [-74.01, 40.7],
    [-74.0, 40.7],
    [-74.001, 40.705],
    [-74.0, 40.71],
    [-74.01, 40.71],
    [-74.01, 40.7],
  ];
  const right: Ring = [
    [-74.0, 40.7],
    [-73.99, 40.7],
    [-73.99, 40.71],
    [-74.0, 40.71],
    [-74.001, 40.705],
    [-74.0, 40.7],
  ];
  const { rings } = simplifySharedRings([left, right]);
  const sharedLeft = rings[0].filter((p) => p[0] === -74.0 || p[0] === -74.001);
  const sharedRight = rings[1].filter((p) => p[0] === -74.0 || p[0] === -74.001);
  expect(sharedLeft).toEqual([...sharedRight].reverse());
});

it("classifies shared arcs into state and county borders", () => {
  const a: Ring = [
    [-74.0, 40.7],
    [-73.99, 40.7],
    [-73.99, 40.71],
    [-74.0, 40.71],
    [-74.0, 40.7],
  ];
  const b: Ring = [
    [-73.99, 40.7],
    [-73.98, 40.7],
    [-73.98, 40.71],
    [-73.99, 40.71],
    [-73.99, 40.7],
  ];
  const { shared } = simplifySharedRings([a, b]);
  const same = bordersFromArcs(shared, ["36", "36"]);
  const cross = bordersFromArcs(shared, ["34", "36"]);
  expect(same.county.length).toBe(1);
  expect(same.state.length).toBe(0);
  expect(cross.state.length).toBe(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: FAIL - `simplifySharedRings` is not exported.

- [ ] **Step 3: Implement the functions in `scripts/basemap/geometry.ts`**

Douglas-Peucker perpendicular distance in degrees. For each shared run, store `{ rings: [a, b], points }` where `points` starts in ring `a`'s direction. Rebuild rings by walking the original edges again and substituting each run's simplified points (skipping the first point of every run after the first).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/basemap/geometry.ts scripts/basemap/__tests__/geometry.test.ts
git commit -m "feat(basemap): shared-arc simplification keeps neighbours glued, borders from cancelled edges"
```

---

### Task 3: Scene assembly - water filter, budget

**Files:**

- Modify: `scripts/basemap/geometry.ts`
- Test: `scripts/basemap/__tests__/geometry.test.ts`

**Interfaces:**

- Consumes: Tasks 1-2.
- Produces:
  - `countVertices(geometry: GeoJSON.Geometry | null): number`
  - `dropTinyPolygons(polygons: Ring[][], minAreaDeg2: number): Ring[][]` - planar shoelace area of the exterior ring, holes ignored for the decision.
  - `const MIN_WATER_AREA_DEG2 = 6e-7` (≈0.6 px² at zoom 1: one px is ~1.04e-6 deg²).
  - `const VERTEX_BUDGET = 16_000`.

- [ ] **Step 1: Write the failing test**

```ts
it("counts vertices across polygon parts", () => {
  expect(
    countVertices({
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    }),
  ).toBe(4);
});

it("drops imperceptible water and keeps real water", () => {
  const pond: Ring[] = [
    [
      [-74.0, 40.7],
      [-74.0001, 40.7],
      [-74.0001, 40.7001],
      [-74.0, 40.7],
    ],
  ];
  const river: Ring[] = [
    [
      [-74.0, 40.7],
      [-73.99, 40.7],
      [-73.99, 40.71],
      [-74.0, 40.7],
    ],
  ];
  expect(dropTinyPolygons([pond, river], MIN_WATER_AREA_DEG2)).toEqual([river]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: FAIL - `countVertices` is not exported.

- [ ] **Step 3: Implement the functions**

- [ ] **Step 4: Run test to verify it passes**

Run: `bun run test scripts/basemap/__tests__/geometry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/basemap/geometry.ts scripts/basemap/__tests__/geometry.test.ts
git commit -m "feat(basemap): water area filter and vertex budget counter"
```

---

### Task 4: Fetch and build the committed basemap data

**Files:**

- Create: `scripts/build-nyc-basemap.ts`
- Create (generated): `src/data/nyc-basemap.json`

**Interfaces:**

- Consumes: everything from Task 1-3.
- Produces the committed JSON consumed by Tasks 5-6:

```json
{
  "land": { "type": "FeatureCollection", "features": [] },
  "water": { "type": "Feature", "geometry": { "type": "MultiPolygon" } },
  "countyBorders": { "type": "Feature", "geometry": { "type": "MultiLineString" } },
  "stateBorders": { "type": "Feature", "geometry": { "type": "MultiLineString" } },
  "labels": [{ "text": "NEW JERSEY", "lon": -74.3, "lat": 40.76, "kind": "state" }]
}
```

- [ ] **Step 1: Write the script**

Sources (envelope query, `outSR=4326&f=geojson`):

- Counties: `https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Current/MapServer/82/query`
- Areal hydrography: `https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Hydro/MapServer/1/query`
- NHD water (paginate with `resultOffset` until `exceededTransferLimit` is absent): `https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/9/query` and `/12/query`

Steps: fetch → throw on `error` or empty features → normalize winding per polygon → collect county exterior rings (excluding the five borough counties) → `simplifySharedRings` → `bordersFromArcs(shared, ringState)` → water = all TIGER + NHD polygons, normalized, `dropTinyPolygons`, simplified with the same budget (simplify each ring independently; water polygons do not tile, so shared arcs are not needed) → assemble the JSON → print per-layer vertex counts → fail if `countVertices` totals exceed `VERTEX_BUDGET` → write `src/data/nyc-basemap.json` with `JSON.stringify(scene)` (minified).
Labels starting set: `NEW JERSEY` (-74.30, 40.76, state), `NASSAU` (-73.55, 40.70, county), `WESTCHESTER` (-73.80, 40.90, county). Final positions tuned in Task 7.

- [ ] **Step 2: Run the script**

Run: `bun run scripts/build-nyc-basemap.ts`
Expected: prints vertex counts under budget and writes `src/data/nyc-basemap.json`.

- [ ] **Step 3: Sanity-check the output size**

Run: `ls -l src/data/nyc-basemap.json`
Expected: under 400 KB (target ~150-250 KB).

- [ ] **Step 4: Commit**

```bash
git add scripts/build-nyc-basemap.ts src/data/nyc-basemap.json
git commit -m "feat(basemap): build the NYC basemap from Census TIGER geometry"
```

---

### Task 5: Data invariants over the committed basemap

**Files:**

- Test: `src/components/map/__tests__/nyc-basemap.test.ts`

**Interfaces:**

- Consumes: `src/data/nyc-basemap.json`, `geoArea`/`geoContains`/`geoBounds`. The frame constant is defined locally in the test (`minLon: -74.4681, maxLon: -73.4872, minLat: 40.4966, maxLat: 40.9149`).

- [ ] **Step 1: Write the failing test**

```ts
it("winds every committed polygon for d3-geo", () => {
  for (const polygon of allPolygons(basemap)) {
    expect(geoArea({ type: "Polygon", coordinates: polygon } as never)).toBeLessThan(Math.PI);
  }
});

it("draws water over the tidal straits and bays", () => {
  for (const point of [
    [-74.025, 40.72],
    [-73.942, 40.78],
    [-73.928, 40.84],
    [-74.11, 40.645],
    [-74.045, 40.64],
  ]) {
    expect(geoContains(basemap.water, point as [number, number])).toBe(true);
  }
});

it("keeps surrounding land on land", () => {
  for (const [name, point] of Object.entries({
    jerseyCity: [-74.04, 40.72],
    yonkers: [-73.9, 40.9],
    hempstead: [-73.62, 40.7],
    newark: [-74.17, 40.735],
  })) {
    expect(landContains(point as [number, number]), name).toBe(true);
  }
});

it("covers the whole frame and stays within budget", () => {
  const [[minLon, minLat], [maxLon, maxLat]] = geoBounds(basemap.water);
  expect(minLon).toBeLessThanOrEqual(-74.4681);
  expect(minLat).toBeLessThanOrEqual(40.4966);
  expect(maxLon).toBeGreaterThanOrEqual(-73.4872);
  expect(maxLat).toBeGreaterThanOrEqual(40.9149);
  expect(countVertices(basemap)).toBeLessThan(16_000);
});
```

`allPolygons` flattens land features plus water; `landContains` checks the land FeatureCollection.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test src/components/map/__tests__/nyc-basemap.test.ts`
Expected: FAIL - `src/data/nyc-basemap.json` has no default export shape yet or the assertion fails on winding.

- [ ] **Step 3: Fix the build data if any invariant fails**

Re-run `bun run scripts/build-nyc-basemap.ts` after correcting the pipeline (not the test) when a winding/coverage/bounds assertion fails.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun run test src/components/map/__tests__/nyc-basemap.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/map/__tests__/nyc-basemap.test.ts
git commit -m "test(basemap): winding, water coverage, land coverage, frame bounds and budget"
```

---

### Task 6: Render the basemap and delete the old NYC context pipeline

**Files:**

- Modify: `src/data/geo.ts` - delete `nycContextFeatures`, `nycContextLand`, `nycContextCounties`, `NYC_DETAIL_TOLERANCE`, `smoothFeature`, `ringInContext`, the context caches and the `usCountiesTopo` import; keep `NYC_CONTEXT_BOUNDS` exported.
- Modify: `src/components/map/MapPanel.tsx` - replace the level-2 basemap block (`basemapPath`, `countiesPath`, the `county-fade`/`county-mask` defs) with the new layers; project the basemap paths in `useMemo`.
- Modify: `src/index.css` - remove `.basemap-counties`; keep `.basemap-fill`; add `.basemap-water`, `.basemap-county-border`, `.basemap-state-border`, `.basemap-label`.

**Interfaces:**

- Consumes: `src/data/nyc-basemap.json`, `ProjectedMap` from Task 4.
- Produces: CSS class names above; no exported TypeScript API.

- [ ] **Step 1: Swap the data source**

In `MapPanel`, import the basemap JSON and memoize:

```ts
const basemap = useMemo(() => {
  if (level !== 2) return null;
  return {
    land: basemapData.land.features.map((f) => projection.path(f)),
    water: projection.path(basemapData.water),
    countyBorders: projection.path(basemapData.countyBorders),
    stateBorders: projection.path(basemapData.stateBorders),
    labels: basemapData.labels.flatMap((label) => {
      const point = projection([label.lon, label.lat]);
      return point ? [{ ...label, point }] : [];
    }),
  };
}, [level, projection]);
```

- [ ] **Step 2: Render the layers in order**

Inside the zoom transform, at level 2, before the choropleth:

```tsx
{basemap && (
  <g className="pointer-events-none">
    {basemap.land.map((d, i) => (
      <path key={i} d={d} className="basemap-fill" />
    ))}
    <path d={basemap.water} className="basemap-water" />
    <path d={basemap.countyBorders} className="basemap-county-border" />
    <path d={basemap.stateBorders} className="basemap-state-border" />
    {basemap.labels.map((label) => (
      <text key={label.text} x={label.point[0]} y={label.point[1]} textAnchor="middle" fontSize={9 * inverse} className={\`basemap-label basemap-label-\${label.kind} font-display uppercase tracking-widest\`}>
        {label.text}
      </text>
    ))}
  </g>
)}
```

Remove the old `<path d={basemapPath} .../>`, the county mask/gradient `defs`, and the `basemapPath`/`countiesPath` memos and imports.

- [ ] **Step 3: Style in `src/index.css`**

```css
.basemap-water {
  fill: var(--background);
  pointer-events: none;
}
.basemap-county-border {
  fill: none;
  stroke: rgb(244 255 255 / 0.07);
  stroke-width: 0.5;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.basemap-state-border {
  fill: none;
  stroke: rgb(244 255 255 / 0.16);
  stroke-width: 0.7;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.basemap-label {
  fill: #f4ffff;
  opacity: 0.3;
  pointer-events: none;
}
.basemap-label-state {
  opacity: 0.38;
}
```

Keep `.basemap-fill` at the current muted `#2b2d32` unless the visual pass in Task 7 finds it too strong.

- [ ] **Step 4: Run the gates**

Run: `bun run typecheck && bun run test && bunx biome check src`
Expected: all green, including the existing `MapPanel` tests that count `path.map-region`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(map): render the TIGER basemap in the NYC view and delete the 10m context pipeline"
```

---

### Task 7: Visual balance pass and labels

**Files:**

- Modify: `src/data/nyc-basemap.json` (labels only, via `scripts/build-nyc-basemap.ts` label list)
- Possibly modify: `src/index.css` (tones/opacities), `src/components/map/MapPanel.tsx` (label sizes)

**Interfaces:**

- Consumes: Task 6's render.
- Produces: final tones and label positions.

- [ ] **Step 1: Screenshot the NYC view at 1×** in the running app and compare against the brief: land readable as land, water readable as water, borders distinguishable but quiet, labels on land and away from borough labels.
- [ ] **Step 2: Screenshot at 8×** over Manhattan, over the Hudson, and over the frame edge. Check for blobby simplification, county seams, and label collisions.
- [ ] **Step 3: Adjust** label positions/sizes and the four tone values (land, water, county border, state border) until the backdrop is legible but clearly subordinate to the choropleth. Re-run the build script for label changes.
- [ ] **Step 4: Run the full gates**

Run: `bun run typecheck && bun run test && bun run check && bun run build`
Expected: all green (25+ test files).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "polish(map): balance the NYC basemap tones and labels against the borough layer"
```
