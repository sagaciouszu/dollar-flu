# SHD Terminal Chrome Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the dashboard as an ISAC/SHD terminal with a custom `shd/` chrome set, a single status manifest, a terminal region table, and a rebranded app shell - keeping Base UI behavior.

**Architecture:** New `src/components/shd/` primitives own every visible panel, header, badge, rule and HUD overlay. ReUI Frame/Badge are retired; the 12k-line DataGrid is replaced by a small terminal table. Base UI primitives (dialog, select, slider, tabs, dropdown, tooltip) keep their behavior. A single status manifest replaces the three duplicated severity encodings.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Base UI, Vitest, Biome.

**Spec:** `docs/superpowers/specs/2026-12-09-shd-terminal-chrome-design.md`

## Global Constraints

- Dark only; tokens `--primary #ff7f00`, `--info #47e6dc`, `--background #16181b` stay the base.
- Motion: hover `transition-colors`; reveals `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`; transform/opacity only; no `transition-all`; at most one entrance per view; respect reduced motion.
- Nothing below `text-xs`; gap-based spacing; semantic color tokens in React code.
- All 127 existing tests stay green; MapPanel rendering and its tests are untouched.
- No new dependencies.

## Review Focus

- A ReUI Frame prop silently dropped when swapping to `ShdPanel` (stacked/dense/padding) changing layout somewhere - pinned by the visual check and by keeping call-site classNames.
- Status colors drifting again between feed, map pins and legend - pinned by the manifest test.
- The region table losing sort/row-click behavior - pinned by a component test.
- HUD overlay intercepting pointer events - pinned by `pointer-events-none` in its test.
- Dialog focus retry logic broken by the overlay shell - covered by the existing dialog focus behavior; manual check.

---

### Task 1: SHD primitives

**Files:**

- Create: `src/components/shd/Panel.tsx`, `SectionHeader.tsx`, `StatusBadge.tsx`, `TickRule.tsx`, `HudOverlay.tsx`
- Test: `src/components/shd/__tests__/shd.test.tsx`
- Modify: `src/index.css` (add `.shd-*` classes)

**Interfaces:**

- Produces:
  - `Panel({ children, className, footer? }: { children: ReactNode; className?: string; footer?: ReactNode })` - corner-bracket surface.
  - `SectionHeader({ icon: LucideIcon, title, right?, glyph? }: { icon: LucideIcon; title: string; right?: ReactNode; glyph?: string })`
  - `StatusBadge({ status, children }: { status: StatusKind; children?: ReactNode })`
  - `TickRule({ className }: { className?: string })`
  - `HudOverlay()` - scanlines + vignette, `aria-hidden`, `pointer-events-none`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render } from "@testing-library/react";
import { Radar } from "lucide-react";
import { HudOverlay } from "../HudOverlay";
import { Panel } from "../Panel";
import { SectionHeader } from "../SectionHeader";
import { StatusBadge } from "../StatusBadge";

it("renders a bracketed panel with its header and body", () => {
  const { container, getByText } = render(
    <Panel>
      <SectionHeader icon={Radar} title="Outbreak Map" />
      <p>body</p>
    </Panel>,
  );
  getByText("Outbreak Map");
  getByText("body");
  expect(container.querySelectorAll(".shd-panel").length).toBe(1);
});

it("renders status badges per status", () => {
  const { getByText } = render(
    <>
      <StatusBadge status="nominal">SHD-01</StatusBadge>
      <StatusBadge status="critical">DARK ZONE</StatusBadge>
    </>,
  );
  expect(getByText("SHD-01").className).toMatch(/shd-status-nominal/);
  expect(getByText("DARK ZONE").className).toMatch(/shd-status-critical/);
});

it("keeps the HUD overlay out of the pointer path", () => {
  const { container } = render(<HudOverlay />);
  const overlay = container.firstElementChild as HTMLElement;
  expect(overlay.getAttribute("aria-hidden")).toBe("true");
  expect(overlay.className).toMatch(/pointer-events-none/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test src/components/shd/__tests__/shd.test.tsx`
Expected: FAIL - modules not found.

- [ ] **Step 3: Implement the five components and the CSS**

`Panel` renders `<section className="shd-panel relative border border-border/60 bg-card/40">` with four absolutely positioned corner spans (`.shd-corner` + `-tl -tr -bl -br`). `SectionHeader` renders a glyph (`▸` by default) + icon + uppercase title + right slot inside a `.shd-header` row with a `TickRule`. `StatusBadge` maps `StatusKind` to `shd-status-<kind>` classes. `TickRule` renders `<div className="shd-tick-rule" aria-hidden="true" />`. `HudOverlay` renders `<div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 shd-hud"><div className="shd-scanlines" /><div className="shd-vignette" /></div>`.

CSS: `.shd-panel` background gradient, `.shd-corner` 6px L-brackets in `--primary` at 0.7, `.shd-header` flex row, `.shd-tick-rule` repeating-linear-gradient ticks, `.shd-status-*` colors per status (`nominal` info, `alert` warning, `critical` destructive, `standby` muted), `.shd-scanlines` repeating-linear-gradient 3px at 0.035 alpha, `.shd-vignette` radial-gradient inset shadow. All static, no animation.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun run test src/components/shd/__tests__/shd.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/shd src/index.css
git commit -m "feat(shd): terminal chrome primitives - panel, header, status badge, tick rule, HUD overlay"
```

---

### Task 2: One status manifest

**Files:**

- Create: `src/lib/status.ts`
- Test: `src/lib/__tests__/status.test.ts`
- Modify: `src/components/dashboard/EventFeed.tsx`, `src/components/map/markers.tsx`, `src/components/map/MapLegend.tsx`, `src/components/sandbox/DebugDialog.tsx`, `src/components/dashboard/KpiRow.tsx`, `src/components/dashboard/RegionReadout.tsx`

**Interfaces:**

- Produces:
  - `type StatusKind = "nominal" | "alert" | "critical" | "standby"`
  - `STATUS: Record<StatusKind, { label: string; glyph: string; color: string; badge: string }>`
  - `statusOfSeverity(severity: EventSeverity): StatusKind`
  - `statusOfLoad(load: number): StatusKind` (>1 critical, >=0.8 alert, else nominal)

- [ ] **Step 1: Write the failing test**

```ts
import { STATUS, statusOfLoad, statusOfSeverity } from "@/lib/status";

it("maps severities to one status language", () => {
  expect(statusOfSeverity("danger")).toBe("critical");
  expect(statusOfSeverity("warning")).toBe("alert");
  expect(statusOfSeverity("info")).toBe("nominal");
  expect(statusOfSeverity("success")).toBe("nominal");
});

it("grades hospital load", () => {
  expect(statusOfLoad(1.2)).toBe("critical");
  expect(statusOfLoad(0.85)).toBe("alert");
  expect(statusOfLoad(0.2)).toBe("nominal");
});

it("gives every status a label, glyph and color", () => {
  for (const entry of Object.values(STATUS)) {
    expect(entry.label.length).toBeGreaterThan(0);
    expect(entry.glyph.length).toBeGreaterThan(0);
    expect(entry.color).toMatch(/^var\(--/);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test src/lib/__tests__/status.test.ts`
Expected: FAIL - cannot resolve `@/lib/status`.

- [ ] **Step 3: Implement the manifest and migrate consumers**

`STATUS = { nominal: { label: "Nominal", glyph: "●", color: "var(--info)", badge: "info-light" }, alert: { label: "Alert", glyph: "▲", color: "var(--warning)", badge: "warning-light" }, critical: { label: "Critical", glyph: "■", color: "var(--destructive)", badge: "destructive-light" }, standby: { label: "Standby", glyph: "○", color: "var(--muted-foreground)", badge: "outline" } }`.

EventFeed uses `statusOfSeverity` instead of `SEVERITY_META`; map pins use `STATUS[...].color` for fill and keep their shapes; MapLegend reads the same colors; DebugDialog maps its levels through the same icons; KpiRow and RegionReadout badges use `StatusBadge`.

- [ ] **Step 4: Run test to verify it passes, plus the full suite**

Run: `bun run test`
Expected: PASS, no regressions.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(ui): one status manifest drives feed, map pins, legend, debug and KPI badges"
```

---

### Task 3: SHD panels replace ReUI Frame

**Files:**

- Modify: `src/App.tsx`, `src/components/dashboard/{KpiRow,RegionReadout,EventDossier,EventFeed,EpidemicCurve,Timeline,SectionHeading}.tsx`, `src/components/map/MapPanel.tsx`
- Delete: `src/components/reui/frame.tsx`, `src/components/reui/badge.tsx` (when the last consumer is gone)

**Interfaces:**

- Consumes: Task 1's `Panel`, `SectionHeader`, `StatusBadge`; Task 2's `STATUS`.

- [ ] **Step 1: Swap each Frame root for `Panel`** keeping the call site's layout classNames (`min-h-0 flex-1`, `p-0`, absolute positioning on the dossier). `FrameHeader` becomes `SectionHeader`; `FramePanel` becomes the panel body (`flex min-h-0 flex-1 flex-col gap-3 p-3`).
- [ ] **Step 2: Replace remaining ReUI Badge uses with `StatusBadge`** (or plain spans for non-status chips).
- [ ] **Step 3: Run the full suite and the build**

Run: `bun run typecheck && bun run test && bun run build`
Expected: green; MapPanel tests still pass.

- [ ] **Step 4: Visual check at 780 px and 390 px** (screenshot, no overflow), then commit.

```bash
git add -A
git commit -m "feat(ui): SHD panel chrome replaces ReUI Frame and Badge across every surface"
```

---

### Task 4: Terminal region table replaces the DataGrid

**Files:**

- Create: `src/components/shd/RegionTable.tsx`
- Test: `src/components/shd/__tests__/RegionTable.test.tsx`
- Modify: `src/components/dashboard/RegionReadout.tsx`
- Delete: `src/components/reui/data-grid/`

**Interfaces:**

- Produces: `RegionTable({ rows, selected, onSelect, limit }: { rows: RegionRow[]; selected: PatchId | null; onSelect: (id: PatchId) => void; limit?: number })` - four columns (Region, Active, Rt, Load), sortable by clicking a header, row click selects, `selected` row highlighted.

- [ ] **Step 1: Write the failing test**

```tsx
import { render } from "@testing-library/react";
import { RegionTable } from "../RegionTable";
const rows = [
  {
    id: "US-NY-NYC-MN",
    name: "Manhattan",
    population: 1,
    active: 10,
    rt: 1.2,
    hospitalized: 1,
    capacity: 2,
    hospitalLoad: 0.5,
    deaths: 0,
    immunePct: 0,
  },
  {
    id: "US-NY-NYC-BK",
    name: "Brooklyn",
    population: 1,
    active: 50,
    rt: 0.9,
    hospitalized: 1,
    capacity: 2,
    hospitalLoad: 0.5,
    deaths: 0,
    immunePct: 0,
  },
] as never;
it("lists rows and sorts by active", () => {
  const { getByText, getAllByRole } = render(
    <RegionTable rows={rows} selected={null} onSelect={() => {}} />,
  );
  getByText("Manhattan");
  (getAllByRole("columnheader")[1] as HTMLElement).click();
  const cells = getAllByRole("cell").map((c) => c.textContent);
  expect(cells[0]).toBe("Brooklyn");
});
it("selects a row", () => {
  let picked = "";
  const { getByText } = render(
    <RegionTable
      rows={rows}
      selected={null}
      onSelect={(id) => {
        picked = id;
      }}
    />,
  );
  getByText("Brooklyn")
    .closest("tr")
    ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(picked).toBe("US-NY-NYC-BK");
});
```

- [ ] **Step 2: Run to verify it fails** - module not found.
- [ ] **Step 3: Implement `RegionTable`** as a native `<table>` with `aria-sort` on the active header, numeric columns right-aligned in `font-data`, row `aria-selected`, and terminal styling via `shd-*` classes.
- [ ] **Step 4: Wire into RegionReadout** (replace the DataGrid block, keep the `h-36` scroll area), delete the data-grid folder, run `bun run test`.
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(shd): a 90-line terminal region table replaces the 12k-line ReUI data grid"
```

---

### Task 5: Terminal overlay shell for sandbox dialogs

**Files:**

- Create: `src/components/shd/TerminalDialog.tsx`
- Modify: `src/components/sandbox/{ControlsDialog,AboutDialog,DebugDialog,ScenarioPanel}.tsx`, `src/components/ui/dialog.tsx` (chrome classes only)

**Interfaces:**

- Produces: `TerminalDialog({ open, onOpenChange, title, children, className? }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode; className?: string })` - wraps Dialog/DialogContent with the SHD header grammar (glyph + title + tick rule + close) and clipped corners.

- [ ] **Step 1: Build `TerminalDialog` on the existing `Dialog`** so the focus-retry logic in `dialog.tsx` is preserved untouched.
- [ ] **Step 2: Convert Controls/About/Debug/Save-scenario** to `TerminalDialog`.
- [ ] **Step 3: Verify** focus enters each dialog on open, Escape closes it, and the nested save dialog still stacks. Run the full suite.
- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(shd): terminal overlay shell for controls, about, debug and save dialogs"
```

---

### Task 6: Rebrand and HUD overlay mount

**Files:**

- Modify: `src/config/app.ts`, `src/components/dashboard/Header.tsx`, `src/App.tsx`, `src/index.css`

**Interfaces:**

- Consumes: Task 1's `HudOverlay`; the SHD mark.

- [ ] **Step 1: Rebrand** `appConfig` tagline to `SHD // Outbreak Simulation`; move the `ShdMark` SVG into `src/components/shd/ShdMark.tsx` and use it in the Header and About.
- [ ] **Step 2: Mount `<HudOverlay />` once in App.tsx** above the layout but below dialogs (`z-30`), and restyle the Header as a terminal command bar (glyph prefix, tick rule, mono seed/status).
- [ ] **Step 3: Run the full gates** `bun run typecheck && bun run test && bun run check && bun run build`.
- [ ] **Step 4: Screenshot at 780 px and 390 px**, fix tone/spacing, commit.

```bash
git add -A
git commit -m "feat(shd): rebrand to the SHD terminal and mount the HUD overlay"
```
