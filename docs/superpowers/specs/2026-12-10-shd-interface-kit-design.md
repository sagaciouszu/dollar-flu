# Dollar Flu SHD Interface Kit: Design

Status: implemented
Date: 2026-12-10

## Intent

The Division's interface is an instrument, not a dashboard. Dollar Flu already has real SHD chrome (frames, corner brackets, HUD film, Borda) over a SaaS shell: a three-card operations grid, badge soup, rounded shadcn controls and default Recharts. This document defines a custom component kit built on Base UI primitives that follows the Division's design grammar, so screens are assembled from instruments instead of restyled cards.

The bar for this push: every screen should read as software the SHD made for its own agents, not a web dashboard wearing Division colours.

Why now: the game-model expansion adds measures, resources, chapters and event types. The interface must render them generically, and the kit is data-shape agnostic, so it can be built in parallel with the engine.

## Goals

- One kit on Base UI. No ReUI component dependency after migration.
- The design contract is written, testable and reviewable.
- Every screen migrates to the kit while the app stays runnable.
- Generic renderers: measures, events, archive entries, resources.
- Keyboard-complete, reduced-motion safe, 12px text floor.

## Non-goals

- New map geometry or data.
- A mobile-first redesign. The current stacking behaviour stays.
- Boot sequences, typewriter text, CRT glitch kitsch (excluded by earlier specs).
- Storybook. A dev gallery route is enough for review.

## Approaches considered

1. **Restyle existing components in place.** Rejected: it keeps the card structure that makes the shell read as SaaS.
2. **New kit, then screen-by-screen migration (chosen).** The app runs at every step; the kit is reviewable in a gallery before it touches the product.
3. **Big-bang shell rewrite.** Rejected: no running app during the work, and no way to compare old and new.

## The design contract

Sourced from `division-ui.md` and the merged screenshot notes; enforced by the `shd-interface` skill.

1. **One surface.** No cards over the world. Text, hairlines and keycaps separate. Panels only for true modals.
2. **One active thing.** Selection is an orange fill (tabs, action bars) or an orange ring (markers), never both competing.
3. **One accent.** Orange means you, active, selected, actionable. Red is hostile or danger. Yellow is caution or reward. Teal is ally or info. Green is healing or success. Everything else is warm white at opacity tiers.
4. **Edge anchoring.** Top is navigation, left is legend or dossier, right is status, bottom is keys. The centre stays empty.
5. **Keycaps always.** Every action has a visible key hint; the mouse is never the only path.
6. **Progressive density.** Labels appear by zoom and relevance; unlabelled markers are shapes only.
7. **Instrument, not toy.** Motion is mechanical: wipes, fades, bracket moves, pulses. No bounce.
8. **Text floor.** 12px meta, 14px body. Never smaller.
9. **Diegetic authorship.** Every screen reads as SHD software issued to an agent. The interface names its system and operator (`SHD // ISAC`), uses sector and clearance codes where a product would use page titles, gives machine voice to mono text and human labels to Borda, and keeps the classified-document grammar: case headers, stamps, redaction bars, coordinates. No generic app chrome survives.

## The kit

Located at `src/components/shd/kit/`, exported from `src/components/shd/kit/index.ts`. Base UI supplies behaviour; SHD supplies the look.

| Component                        | Under the hood   | Replaces                                |
| -------------------------------- | ---------------- | --------------------------------------- |
| `SHDShell`                       | CSS grid         | `App.tsx` layout                        |
| `CommandBar`                     | plain header     | `Header.tsx`                            |
| `Frame`, `FrameHeader`           | plain section    | `shd/frame.tsx`                         |
| `SectionHeader`                  | plain heading    | `SectionHeader` + `SectionHeading`      |
| `StatusTag`                      | plain span       | `StatusBadge` + ReUI `Badge`            |
| `Keycap`, `KeycapBar`            | plain kbd        | footer strip                            |
| `TabStrip`                       | Base UI Tabs     | `ui/tabs` in map header                 |
| `SettingRow`                     | plain row        | `sandbox/SettingRow`                    |
| `ChoiceControl`                  | Base UI Select   | `< v >` select rows                     |
| `TickSlider`                     | Base UI Slider   | `CommitSlider`                          |
| `SegmentedBool`                  | plain buttons    | Yes/No rows                             |
| `TerminalDialog`                 | Base UI Dialog   | `shd/TerminalDialog`                    |
| `Dossier`                        | composition      | `EventDossier` + `RegionReadout` header |
| `StatLine`, `SegmentedMeter`     | plain            | KPI stats                               |
| `TransmissionFeed`, `FeedFilter` | plain            | `EventFeed`                             |
| `DataList`                       | plain            | `RegionTable`                           |
| `GraphFrame`                     | Recharts wrapper | `ui/chart` styling                      |
| `MapInstrument`                  | plain            | `MapLegend` + map tooltip               |
| `ActionRow`                      | plain            | dossier action buttons                  |
| `BracketButton`                  | Base UI Button   | `ui/button` variants                    |

Tokens stay in `src/index.css`: the existing semantic palette, plus component tokens (`.shd-*` classes) and one type scale (`hud-meta`, `hud-value`, `hud-title` enforced everywhere instead of ad-hoc tracking classes).

## Screen grammar

- **App shell.** Command bar on top; map hero in the main column; right rail for dossier, region readout and KPI; keycap strip at the bottom; the operations deck sits under the map on wide screens only.
- **Map.** Full-bleed to its frame, near-black field, hairline regions, orange only for selection and waypoints. The legend is an instrument over the field, collapsed to one line by default. Selecting a region pins the dossier.
- **Dossier.** Title, meta line (chapter, level, patch), attribution, one orange action row, level block, body and lore, stats, related transmissions, directives.
- **Feed.** `T042` mono stamp, severity glyph and rail, uppercase title, muted body, thin separators. Filters are text tabs with counts (`ALL 18 / ALERTS 5 / INFO 13`), never buttons.
- **Controls.** Settings rows: label left, control right, hairline between. Numeric rows show `chevron 030 chevron` plus a tick track; booleans are segmented text; disabled rows dim by opacity only.
- **Compare.** Two-column diff with a centre arrow rail and one orange verdict line at the top.
- **Archive.** List plus detail: chapters down the left, entry on the right, subject cross-links.

## Motion

| Moment               | Motion                     | Duration  | Guard                   |
| -------------------- | -------------------------- | --------- | ----------------------- |
| View or dialog opens | clip-path wipe + opacity   | 200ms     | one per view            |
| Map level changes    | scanline sweep             | 600ms     | reduced-motion hides    |
| Selection moves      | bracket slide              | 100-150ms | transform only          |
| Selected marker      | ring pulse                 | 2s loop   | reduced-motion stops    |
| Feed entry arrives   | one flicker                | 400ms     | newest only             |
| Loading              | orange sweep, mono percent | loop      | skeleton content behind |

Easing is `cubic-bezier(0.22, 1, 0.36, 1)`. No `transition-all`, no bounce, no stagger on tables or lists of 20+.

## Charts

`GraphFrame` owns the chart grammar: hard frame with corner brackets, mono tick labels, no dashed cartesian grid, no gradient fill, one accent series at a time, a capacity reference line, event pins, and a CSV action. Recharts stays as the renderer; the styling is entirely ours.

## Map chrome

The map is the strongest part of the app. Keep its layers and label layout. Split `MapPanel` (820 lines) into `useMapData` (derivations), `MapLayers` (SVG layers), `MapChrome` (tabs, legend, zoom, tooltip, focus) before restyling. Convert the hover tooltip and legend box into `MapInstrument`.

## Migration order

0. Tokens, kit primitives and a `?kit` gallery route.
1. Command bar and keycap footer.
2. Transmission feed and dossier.
3. Controls dialog and compare panel.
4. Map chrome split and migration.
5. Prune the ReUI badge and the dead `ui/` wrappers once the last consumer is gone.

After each step: the app runs, typecheck, Biome, tests and build pass, and a screenshot is compared with the Division reference notes.

## Accessibility

Focus-visible rings through tokens; a keyboard path for every action; aria labels on icon-only controls; state never colour-alone (glyph or word too); reduced-motion honoured; 12px floor; contrast checked on the near-black field.

## Decisions made here

- Custom on Base UI, not ReUI.
- Semantic token names stay; component tokens are added.
- One heading primitive, one badge replacement, one chart wrapper.
- The gallery route is the review surface.
- Map chrome migrates last, after the shell.

## Left to the builder

- Exact component file names and export shape.
- Which existing `ui/` wrappers survive as thin Base UI wrappers.
- Gallery route styling.
- Per-component tests.
