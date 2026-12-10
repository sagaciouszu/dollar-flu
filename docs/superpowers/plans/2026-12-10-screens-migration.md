# Dollar Flu: Screens Migration and Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate every screen onto the SHD kit, split the map monolith, add the archive overlay, prune the old UI layer, then integrate and balance the whole push.

**Architecture:** Each screen is migrated one at a time onto kit primitives with the app runnable after every task. Behaviour is preserved except where the design says otherwise (layout and visual grammar only). The final task merges all workstreams, calibrates placeholders, and runs the full gate.

**Tech Stack:** React 19, Base UI, Tailwind 4, Zustand, Recharts, Vitest 5, Bun at `~/.bun/bin`.

**Spec:** `docs/superpowers/specs/2026-12-10-shd-interface-kit-design.md` and `docs/superpowers/specs/2026-12-10-game-model-design.md`

## Global Constraints

- The app runs after every task: `~/.bun/bin/bun run dev` must render every level.
- Preserve behaviour: no engine, store or share-code change unless the task says so.
- Follow the `shd-interface` skill. No ReUI imports after Task 7.
- Keyboard shortcuts survive every migration: Space, Right arrow, 1-4, Escape chain.
- Deep links keep working: `?seed=`, `?region=`, `?level=`.
- Motion budget and reduced-motion rules apply to every migrated screen.
- Bun at `~/.bun/bin/bun`. Never port 3001. Push with `env -u GITHUB_TOKEN git push`.

## Review Focus

1. An old `?seed=DF1...` deep link still loads its run after the shell rewrite.
2. Keyboard playback works when focus is inside the new command bar or feed.
3. All three map levels render every layer after the MapPanel split, with the selected region pinned.
4. The layout stacks correctly below `lg` and at the 320px rail minimum.
5. No ReUI import remains and no dead wrapper survives at the end.

---

### Task 1: Command bar and keycap footer

**Files:**

- Modify: `src/App.tsx`
- Modify: `src/components/dashboard/Header.tsx`
- Modify: `src/components/dashboard/__tests__/RunControls.test.tsx` only if the header test path changes
- Create: `src/components/dashboard/__tests__/Header.test.tsx`

**Interfaces:**

- Consumes: `CommandBar`, `TabStrip`, `KeycapBar`, `StatusTag`, `BracketButton` from the kit.
- Produces: `Header` keeps its existing props (none) and store reads.

- [ ] **Step 1: Write the failing test**

```tsx
it("renders the command bar with the SHD authorship line", () => {
  render(<Header />);
  expect(screen.getByText(/SHD \/\/ ISAC/i)).toBeInTheDocument();
});

it("keeps a single filled transport action", () => {
  render(<Header />);
  const solid = document.querySelectorAll("[data-variant='solid']");
  expect(solid.length).toBeLessThanOrEqual(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard/__tests__/Header.test.tsx`
Expected: FAIL, the authorship line is missing.

- [ ] **Step 3: Implement**

Rebuild the header as `CommandBar`: left is the SHD mark, wordmark and `SHD // ISAC` line; centre is the timecode (`T+042`, date) and `LIVE` status; right is the transport (play/pause as the only solid button, step, speed) plus the seed and the controls action. Move About and Debug into an overflow menu. Replace the footer in `App.tsx` with `KeycapBar`, context-aware on selection and focus mode, with the build stamp trailing.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard src/lib/__tests__/playback.test.ts && ~/.bun/bin/bun run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/dashboard/Header.tsx src/components/dashboard/__tests__/Header.test.tsx
git commit -m "feat(ui): SHD command bar and keycap footer"
```

---

### Task 2: Transmission feed and dossier

**Files:**

- Modify: `src/components/dashboard/EventFeed.tsx`
- Modify: `src/components/dashboard/EventDossier.tsx`
- Modify: `src/components/dashboard/__tests__/EventFeed.test.tsx`
- Modify: `src/components/dashboard/__tests__/EventDossier.test.tsx`

**Interfaces:**

- Consumes: `TransmissionFeed`, `FeedFilter`, `Dossier`, `ActionRow`, `StatLine`.
- Preserves: the feed's existing props, filters and day gating; the dossier's directive and navigation behaviour.

- [ ] **Step 1: Write the failing test**

```tsx
it("renders the feed through the kit with text-tab filters", () => {
  render(<EventFeed />);
  expect(screen.getByRole("tab", { name: /all/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /alerts/i })).not.toBeInTheDocument();
});

it("keeps the dossier stack in order", () => {
  render(<EventDossier />);
  const heading = screen.getByRole("heading", { level: 2 });
  expect(heading).toHaveTextContent(/./);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard/__tests__/EventFeed.test.tsx`
Expected: FAIL, the filters are still buttons.

- [ ] **Step 3: Implement**

Swap the feed body for `TransmissionFeed` and the filter row for `FeedFilter`, keeping the store selectors and day gating exactly. Rebuild the dossier as `Dossier`: breadcrumb title, meta, body and lore, stat lines, one `ActionRow` of directives, related transmissions, and the pager. Remove badges in favour of `StatusTag` only where a real state exists.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard src/lib/__tests__/feed.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard
git commit -m "feat(ui): migrate feed and dossier to the SHD kit"
```

---

### Task 3: Controls dialog and compare panel

**Files:**

- Modify: `src/components/sandbox/ControlTabs.tsx`
- Modify: `src/components/sandbox/SettingRow.tsx` (re-export the kit row)
- Modify: `src/components/sandbox/ResponsePanel.tsx`
- Modify: `src/components/sandbox/OutbreakPanel.tsx`
- Modify: `src/components/sandbox/ComparePanel.tsx`
- Modify: `src/components/sandbox/ControlsDialog.tsx`
- Modify: `src/components/dashboard/Timeline.tsx`

**Interfaces:**

- Consumes: `TerminalDialog`, `SettingRow`, `ChoiceControl`, `TickSlider`, `SegmentedBool`, `StatLine`, `SegmentedMeter`.
- Preserves: every control's store action and value.

- [ ] **Step 1: Write the failing test**

```tsx
it("renders controls as settings rows", async () => {
  render(<ControlsDialog />);
  await userEvent.click(screen.getByRole("button", { name: /controls/i }));
  expect(screen.getAllByRole("dialog").length).toBe(1);
  expect(screen.getByText(/adherence decay/i)).toBeInTheDocument();
});

it("keeps the compare verdict line", () => {
  render(<ComparePanel />);
  expect(screen.getByText(/scenario/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/sandbox`
Expected: FAIL, the dialog is still the old terminal shim.

- [ ] **Step 3: Implement**

Use `TerminalDialog` for the controls shell. Convert each panel into settings rows with kit controls, keeping `CommitSlider` semantics (commit on drag end). Compare becomes a two-column diff with a centre arrow rail and one orange verdict line; keep the worker call and the request-id guard untouched. Restyle the timeline ticks and the "viewing past" strip.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/sandbox src/components/dashboard/__tests__/RunControls.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/sandbox src/components/dashboard/Timeline.tsx
git commit -m "feat(ui): settings-row controls and compare diff"
```

---

### Task 4: Split MapPanel (pure refactor)

**Files:**

- Modify: `src/components/map/MapPanel.tsx`
- Create: `src/components/map/useMapData.ts`
- Create: `src/components/map/MapLayers.tsx`
- Create: `src/components/map/MapChrome.tsx`
- Modify: `src/components/map/__tests__/MapPanel.test.tsx`

**Interfaces:**

- `MapPanel` props stay byte-identical.
- `useMapData(props)` returns `{ epiFor, capacityPer100k, links, roadFlow, milestones, viewNodeIds, projection, labelLayout }`.
- `MapLayers` renders the SVG layers only.
- `MapChrome` renders tabs, zoom, legend, tooltip and focus toggle.

- [ ] **Step 1: Write the failing test**

```ts
it("keeps MapPanel under 150 lines", async () => {
  const source = await Bun.file("src/components/map/MapPanel.tsx").text();
  expect(source.split("\n").length).toBeLessThan(150);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/map/__tests__/MapPanel.test.tsx`
Expected: FAIL, the file is 820 lines.

- [ ] **Step 3: Implement**

Move the derivations into `useMapData`, the SVG into `MapLayers`, and the chrome into `MapChrome` with no behaviour change. Keep every existing data attribute, label rule and handler. Update imports only.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/map && ~/.bun/bin/bun run typecheck`
Expected: PASS with the existing map tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add src/components/map
git commit -m "refactor(map): split MapPanel into data, layers and chrome"
```

---

### Task 5: Map chrome on the kit

**Files:**

- Modify: `src/components/map/MapChrome.tsx`
- Modify: `src/components/map/MapLegend.tsx`
- Modify: `src/components/map/__tests__/MapLegend.test.tsx`

**Interfaces:**

- Consumes: `MapInstrument`, `TabStrip`, `Keycap`, `StatusTag`.

- [ ] **Step 1: Write the failing test**

```ts
it("collapses the legend to one summary line by default", () => {
  render(<MapLegend {...props} />);
  expect(screen.getByText(/encodings/i)).toBeInTheDocument();
  expect(screen.queryByText(/prevalence/i)).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/map/__tests__/MapLegend.test.tsx`
Expected: FAIL, the legend is still the boxed panel.

- [ ] **Step 3: Implement**

Wrap the legend in `MapInstrument` with a summary line and keep the layer toggles inside. Move level tabs to `TabStrip`. Convert the hover tooltip to an instrument readout anchored to the field, not a bordered popover. Keep the reticle, NEW tags and zone annotations.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/map`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/map
git commit -m "feat(map): SHD instrument chrome and legend"
```

---

### Task 6: KPI, region readout and the archive overlay

**Files:**

- Modify: `src/components/dashboard/KpiRow.tsx`
- Modify: `src/components/dashboard/RegionReadout.tsx`
- Create: `src/components/dashboard/ArchiveOverlay.tsx`
- Modify: `src/store/sandbox.ts` (`archiveOpen`, `archiveEntry`, open and close actions)
- Modify: `src/App.tsx` (render the overlay)
- Create: `src/components/dashboard/__tests__/ArchiveOverlay.test.tsx`

**Interfaces:**

- Consumes: `StatLine`, `SegmentedMeter`, `DataList`, `ArchiveIndex`, `ArchiveCard`, `TerminalDialog`.
- Store adds `archiveOpen: boolean`, `archiveEntry: string | null`, `openArchive(id?: string)`, `closeArchive()`.

- [ ] **Step 1: Write the failing test**

```tsx
it("opens an archive entry from the overlay", () => {
  render(<ArchiveOverlay />);
  expect(screen.getByText(/archive/i)).toBeInTheDocument();
});

it("does not leak archive state into share codes", () => {
  const code = encodeShareCode({
    v: 1,
    name: "x",
    createdAt: "2026-12-10",
    config: PRESETS.extrapolated,
  });
  expect(decodeShareCode(code).config).not.toHaveProperty("archiveOpen");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard/__tests__/ArchiveOverlay.test.tsx`
Expected: FAIL, the overlay does not exist.

- [ ] **Step 3: Implement**

Add the archive state to the store and a command-bar action. The overlay is a `TerminalDialog` with `ArchiveIndex` left and `ArchiveCard` right, opened from an event's archive link or the command bar. Convert KPI stats to `StatLine` plus `SegmentedMeter` with no badge strip, and the region inspector to the dossier grammar over `DataList`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/dashboard src/store`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store/sandbox.ts src/components/dashboard src/App.tsx
git commit -m "feat(ui): archive overlay and kit-based situation readouts"
```

---

### Task 7: Prune the old UI layer

**Files:**

- Delete: `src/components/reui/badge.tsx` after the last consumer
- Delete unused wrappers: `src/components/ui/card.tsx`, `checkbox.tsx`, `collapsible.tsx`, `popover.tsx`, `separator.tsx`, `spinner.tsx`, `skeleton.tsx` only if unused
- Modify: `src/components/ui/button.tsx`, `tabs.tsx`, `dialog.tsx` (either keep as thin Base UI wrappers or delete if replaced)
- Modify: `src/components/shd/*` (fold survivors into the kit)

**Interfaces:**

- Produces: zero imports from `@/components/reui/*` and no dead file in `src/components/ui/`.

- [ ] **Step 1: Write the failing test**

```ts
it("has no ReUI imports left", async () => {
  const glob = new Bun.Glob("src/**/*.{ts,tsx}");
  const files = await Array.fromAsync(glob.scan());
  const hits = [];
  for (const file of files)
    if ((await Bun.file(file).text()).includes("@/components/reui")) hits.push(file);
  expect(hits).toEqual([]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/__tests__/prune.test.ts`
Expected: FAIL, ReUI imports remain.

- [ ] **Step 3: Implement**

Replace each remaining ReUI badge with `StatusTag` or plain text. Delete wrappers with no importers, keep the Base UI wrappers still used, and move surviving SHD components into the kit. Update imports.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run && ~/.bun/bin/bun run typecheck && ~/.bun/bin/bun run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components
git commit -m "refactor(ui): retire ReUI and dead wrappers"
```

---

### Task 8: Integration, balance and the final gate

**Files:**

- Merge: every workstream branch
- Modify: `src/sim/model/balance.ts` and any calibrated constant
- Modify: `README.md` (mechanics, screens, controls)
- Create: `docs/research/balance-2026-12-10.md` (calibration record)

**Interfaces:**

- Consumes: all three plans.

**REQUIRED: load the `game-balance` skill before calibrating.**

- [ ] **Step 1: Merge the workstreams**

Merge engine, content and kit branches in that order into an integration branch. Resolve conflicts by the owning spec. Run `~/.bun/bin/bun run test` after each merge and stop on red.

- [ ] **Step 2: Run the balance pass**

Use the game-balance skill on the balance table: for each placeholder, state the target (research value or range), the current value, the change, and the evidence. Record every change in `docs/research/balance-2026-12-10.md`. Do not tune more than one feedback loop at a time.

- [ ] **Step 3: Run the full gate**

Run: `~/.bun/bin/bun run typecheck && ~/.bun/bin/bun run check && ~/.bun/bin/bun run test && ~/.bun/bin/bun run build`
Expected: all four pass. Paste the real output in the report.

- [ ] **Step 3b: Verify the deep link and the keyboard live**

Run: `~/.bun/bin/bun run dev`, then open `?seed=<a saved code>&region=US-NY-NYC-MN&level=2`. Expected: the run loads, the region is selected and the level is NYC. Press Space, Right arrow, 1-4 and Escape. Expected: playback, stepping, speed and the escape chain all respond. Manual because jsdom cannot prove the browser wiring.

- [ ] **Step 4: Update the README and the specs' status**

README: the expanded mechanics, the archive, the SHD interface, and the controls. Specs: change Status from draft to implemented where true.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: the big push - expanded mechanics, lore archive, SHD interface"
```
