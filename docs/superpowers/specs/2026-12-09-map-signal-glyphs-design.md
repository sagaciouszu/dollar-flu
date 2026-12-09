# Map signal glyphs and legend panel (B-lite + C) - design

Date: 2026-12-09
Status: proposed

## Intent

The hotspot "orange dots" carry an encoding (radius = hospital load, ring
colour = growing) that nobody can read at a glance, and the legend hides that
explanation behind a disclosure with a misaligned ramp. Make every map mark
mean something legible, and rebuild the legend as an aligned terminal panel
that can toggle layers.

## Goals

- One SHD target glyph for hotspots: outer ring arc = hospital pressure,
  core = active cases (size), triangle = growing, mono value label only at
  zoom >= 2 and capped to the busiest regions.
- The same glyph component in the map and the legend (one source of truth).
- A two-column legend panel (signal / encoding) with one row per drawn layer
  and a real toggle per layer (hide/show), replacing hover-only highlight.
- The prevalence ramp aligned with fixed swatch widths and tick labels.

## Non-goals

- No new map layers, no data-grid or panel changes.
- No change to the POI/event shape language beyond reusing it in the panel.
- The label is a value, not a name: region names stay as they are.

## Design

- `markers.tsx` gains `HotspotGlyph({ active, pressure, growing, selected,
  inverse, label? })` rendered in screen-constant units: a ring of radius
  `(4 + min(8, pressure * 8)) * inverse` with `strokeDasharray` proportional to
  `min(1, pressure)` so the arc reads as a gauge, coloured by
  `statusOfLoad(pressure)`; a core circle sized by `sqrt(active)` clamped,
  filled primary (or white when selected); a small triangle above the ring when
  growing; optional mono label to the right.
- `HotspotLayer` renders the glyph; `MapPanel` passes `detail` (zoom k) and a
  label cap, and computes which regions get labels from the same active-sorted
  order it already uses.
- `MapLegend` becomes `SIGNAL / ENCODING` grid rows: ramp, hotspot anatomy
  (mini glyph + "ring beds · core active · ▲ growing"), travel routes, events,
  POIs, Division zones. Each row is a button that toggles the layer; toggling
  calls `onToggle(kind, hidden)` and `MapPanel` keeps a `Set<string>` of hidden
  layers which dim (opacity 20) the matching groups. The disclosure stays, the
  ramp row is always visible.
- CSS: `.map-legend` panel classes; ramp swatches fixed at 40 px.

## Testing

- Update `MapLegend.test.tsx` for the new structure and toggle callback.
- A `HotspotGlyph` render test (arc present when pressure > 0, triangle when
  growing, label only when passed).
- Existing MapPanel tests stay green.
- Visual check at 1x and 8x on the NYC view.
