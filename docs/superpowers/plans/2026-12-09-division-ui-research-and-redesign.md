# Division UI Research and SHD Redesign Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the dashboard's visual language around a researched SHD/ISAC terminal aesthetic - balanced palette, informative legend, glyphs that actually encode data - without becoming an ASCII terminal.

**Architecture:** Three parallel research subagents produce a Division UI reference; that reference drives a token/theming pass, a map-signal rework (glyph scaling + legend), HUD chrome details, and a typography grammar pass. All interaction behavior stays on Base UI primitives.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Recharts, Base UI, Vitest, Biome.

**Spec:** `docs/superpowers/specs/2026-12-09-shd-terminal-chrome-design.md` plus the forthcoming `docs/superpowers/specs/2026-12-09-division-ui-reference.md` (Task 1 output - the plan is provisional until that lands).

## Global Constraints

- Dark only. The palette is the Division's amber/teal family; no green-on-black, no ASCII art, no glitch kitsch (partner: "I don't want it to be an ASCII terminal").
- Motion: `transition-colors` for hover; reveals `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`; transform/opacity only; one entrance per view at most; `prefers-reduced-motion` honoured.
- Nothing below `text-xs`; gap-based spacing; semantic colour tokens in React, classes not presentation attributes for SVG fills when tokens are involved.
- All 32 test files / 142 tests stay green; existing MapPanel behaviour is not regressed.
- No new dependencies unless the research justifies one; fonts only if the reference makes a clear case.

## Review Focus

- Palette change dropping any text below WCAG AA on its background (especially muted text over card and status colours over water).
- Hotspot glyphs overlapping or swallowing the borough labels at the dense NYC view when they grow.
- The legend overflowing the map at 390 px once it carries samples and a live summary.
- Token drift: `:root` and `.dark` are identical 40-line copies today; changing one and not the other would silently diverge.
- The HUD film becoming heavy enough to hurt map readability or contrast at 8x.

---

### Task 0: Division UI research (in flight)

**Files:**

- Create: `docs/superpowers/specs/2026-12-09-division-ui-reference.md`

**Interfaces:**

- Produces: the reference rules consumed by every later task (palette, type, motion, map/menu patterns, anti-patterns).

- [x] **Step 1: Dispatch three research subagents** - HUD/interface language, map/menu systems, diegetic-UI web techniques. (Running in the background.)
- [ ] **Step 2: Synthesize their findings** into the reference doc: rules we follow, palette, typography, motion, map and legend patterns, do's and don'ts, sources.
- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-09-division-ui-reference.md
git commit -m "docs: The Division UI reference distilled from research"
```

---

### Task 1: Palette and theming rebalance

**Files:**

- Modify: `src/index.css` (tokens)
- Test: visual pass + a token contrast check

**Interfaces:**

- Consumes: Task 0's palette rules.
- Produces: final token values; nothing else changes shape.

- [ ] **Step 1: Collapse the duplicated token block** - `:root` and `.dark` carry identical values; keep one authority and have `.dark` inherit (or delete the duplicate) so the palette has a single source of truth.
- [ ] **Step 2: Retune tokens per the reference** - background/card/popover depth, muted-foreground contrast, border alpha, chart series order, HUD accent. Keep `--primary` in the Division amber family.
- [ ] **Step 3: Verify contrast** for foreground, muted-foreground and every status colour against their backgrounds; adjust until AA for body text.
- [ ] **Step 4: Screenshot** the dashboard at 780 px and 390 px; compare against the reference rules.
- [ ] **Step 5: Commit**

```bash
git add src/index.css
git commit -m "feat(theme): SHD palette rebalanced from the Division UI reference"
```

---

### Task 2: Hotspot glyphs that grow + an informative legend

**Files:**

- Modify: `src/components/map/markers.tsx` (log-scale core - already in the working tree), `src/components/map/MapLegend.tsx`, `src/components/map/MapPanel.tsx`, `src/components/map/HotspotLayer.tsx`
- Test: `src/components/map/__tests__/markers.test.tsx` (growth test added), `src/components/map/__tests__/MapLegend.test.tsx`

**Interfaces:**

- Consumes: `HotspotGlyph`, `STATUS`.
- Produces: `MapLegend` gains `hotspots?: { count: number; growing: number; over: number }` and renders a live summary line; the expanded key shows samples across sizes and load levels.

- [x] **Step 1: Grow the glyph** - core radius on a log scale across four orders of magnitude (1 case is a speck, 10k fills the ring); test proves bigger active => bigger core.
- [ ] **Step 2: Live summary** - under the ramp, always visible: `12 HOTSPOTS · 3 GROWING · 2 OVER CAPACITY` (or `NO ACTIVE HOTSPOTS`).
- [ ] **Step 3: Informative key** - sample glyphs for size (1 / 100 / 10k), arc (low / high load with the colour thresholds spelled out), triangle (Rt > 1), travel, events, POIs, Division overlay.
- [ ] **Step 4: Run the tests and the map visually** at 1x and 2x zoom (labels appear at k >= 2).
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(map): log-scaled hotspot glyphs and a legend that explains and summarises the signals"
```

---

### Task 3: Map HUD chrome details

**Files:**

- Modify: `src/components/map/MapPanel.tsx`, `src/components/map/SelectionReticle.tsx`, `src/index.css`

**Interfaces:**

- Produces: corner ticks on the map frame, a mono status readout (`NYC // 5 REGIONS // x{zoom}`), a restrained scan treatment on level change.

- [ ] **Step 1: Frame corners and edge ticks** around the map field, screen-constant.
- [ ] **Step 2: Zoom/level readout** in a corner, mono caps, updated from the zoom hook.
- [ ] **Step 3: Restrained motion** - one scan sweep on level change (not looping), reduced-motion safe.
- [ ] **Step 4: Screenshot at 1x and 8x; commit.**

```bash
git add -A
git commit -m "feat(map): SHD frame corners, status readout and a single scan sweep"
```

---

### Task 4: Typography and label grammar

**Files:**

- Modify: `src/components/dashboard/{KpiRow,Header,EventFeed,SectionHeading}.tsx`, `src/components/shd/StatusBadge.tsx`, `src/index.css`

**Interfaces:**

- Produces: one grammar - `META` (mono, caps, tracking-widest, muted), `VALUE` (mono, tabular), `TITLE` (display, caps), `TAG` (bracketed status). Bracket values in headline readouts, a pulsing glyph on LIVE only.

- [ ] **Step 1: Define the four text recipes** as Tailwind component classes in `index.css`.
- [ ] **Step 2: Apply to KPI, header, feed and badge**; bracket headline numbers (`[ 10.5K ]`) without breaking the stability fixes.
- [ ] **Step 3: Pulse the LIVE glyph** (motion-reduce: none).
- [ ] **Step 4: Run gates and commit.**

```bash
git add -A
git commit -m "feat(ui): one SHD text grammar across readouts, header and feed"
```

---

### Task 5: Final visual pass and gates

- [ ] **Step 1: Screenshot** the dashboard at 780 px and 390 px, the map at 1x/8x, and the sandbox dialog.
- [ ] **Step 2: Fix tone/spacing/contrast issues** against the reference doc.
- [ ] **Step 3: Run everything**

Run: `bun run typecheck && bun run test && bun run check && bun run build`
Expected: all green.

- [ ] **Step 4: Commit** the polish pass.

---

## Backlog (not part of this plan; recorded so nothing is lost)

- **GitHub-ticket filing from the debug log** for breaking errors (requested earlier, not built).
- From the SHD brainstorm doc: command line, ISAC advisory strip, boot sequence, classification stamps, telemetry footer, typewriter dossier, bracket buttons.
- Local project folder rename to `dollar-flu` (deferred; the session path).
- GitHub Pages deploy: blocked on `gh auth refresh -h github.com -s workflow`.
