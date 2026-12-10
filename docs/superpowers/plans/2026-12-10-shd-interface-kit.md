# Dollar Flu: SHD Interface Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a custom SHD component kit on Base UI primitives, with a gallery route, that every screen can migrate onto without changing data behaviour.

**Architecture:** New `src/components/shd/kit/` owns every primitive, styled from semantic tokens only. Components wrap Base UI parts, style state through data attributes, and expose small typed APIs. A `?kit` route renders the gallery. No ReUI imports.

**Tech Stack:** React 19, Base UI (`@base-ui/react`), Tailwind 4, Vitest 5 + Testing Library, Bun at `~/.bun/bin`.

**Spec:** `docs/superpowers/specs/2026-12-10-shd-interface-kit-design.md`

## Global Constraints

- Custom on Base UI. No ReUI imports anywhere in the kit.
- Follow the `shd-interface` skill for every component: one surface, one active thing, one accent, edge anchoring, keycaps, 12px floor, diegetic authorship.
- Style state through Base UI data attributes (`data-open`, `data-highlighted`, `data-disabled`, `data-starting-style`). Never JS-driven class names.
- Raw hex only in `src/index.css`. Components use semantic tokens.
- Motion: transform and opacity only, 200ms easing `cubic-bezier(0.22, 1, 0.36, 1)`, one entrance per view, always reduced-motion guarded.
- Every data region ships empty, loading and error states.
- Kit components are presentational: no store imports, no engine imports.
- Bun at `~/.bun/bin/bun`. Never port 3001.

## Review Focus

1. Keyboard-only use: every interactive part reachable with Tab, operable with Enter/Space/arrows, and visibly focused.
2. Icon-only controls have an accessible name.
3. A feed with 200 entries stays smooth, with no stagger and no layout thrash.
4. `prefers-reduced-motion` removes every kit animation.
5. Long labels and large numbers do not overflow the 320px rail width.

---

### Task 1: Tokens, type recipes and the gallery route

**Files:**

- Modify: `src/index.css` (component tokens, type recipes)
- Create: `src/components/shd/kit/index.ts`
- Create: `src/components/shd/kit/KitGallery.tsx`
- Create: `src/components/shd/kit/__tests__/gallery.test.tsx`
- Modify: `src/App.tsx` (`?kit` route)
- Modify: `src/lib/url.ts` or add `isKitRoute` helper in the kit

**Interfaces:**

- Produces: `isKitRoute(search: string): boolean`
- Produces: `KitGallery(): JSX.Element` with one section per primitive.
- Produces CSS recipes `.hud-meta`, `.hud-value`, `.hud-title` used everywhere, plus `.shd-rule`, `.shd-bracket`, `.shd-fill-active`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { isKitRoute, KitGallery } from "@/components/shd/kit";

it("detects the kit route", () => {
  expect(isKitRoute("?kit")).toBe(true);
  expect(isKitRoute("?kit=1")).toBe(true);
  expect(isKitRoute("?level=2")).toBe(false);
});

it("renders the gallery", () => {
  render(<KitGallery />);
  expect(screen.getByRole("heading", { name: /kit gallery/i })).toBeInTheDocument();
});

it("guards every kit animation with one reduced-motion rule", async () => {
  const css = await Bun.file("src/index.css").text();
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*kit-anim/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/gallery.test.tsx`
Expected: FAIL, cannot resolve `@/components/shd/kit`.

- [ ] **Step 3: Implement**

Add the tokens and recipes to `index.css` under the existing SHD chrome section. Create `index.ts` re-exporting the kit. `KitGallery` is a plain page with `<section>` blocks. In `App.tsx`, return `<KitGallery />` when `isKitRoute(window.location.search)` before rendering the shell.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/gallery.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/index.css src/components/shd/kit src/App.tsx
git commit -m "feat(ui): kit tokens, type recipes and gallery route"
```

---

### Task 2: Frame, SectionHeader and StatusTag

**Files:**

- Create: `src/components/shd/kit/Frame.tsx`
- Create: `src/components/shd/kit/SectionHeader.tsx`
- Create: `src/components/shd/kit/StatusTag.tsx`
- Create: `src/components/shd/kit/__tests__/frame.test.tsx`

**Interfaces:**

- `Frame({ title?: string; meta?: string; actions?: ReactNode; children: ReactNode; className?: string })`
- `SectionHeader({ icon?: ReactNode; title: string; meta?: string; actions?: ReactNode })`
- `StatusTag({ status: "nominal" | "alert" | "critical" | "standby"; children: ReactNode })`

- [ ] **Step 1: Write the failing test**

```tsx
it("renders a bracketed frame with a section header", () => {
  render(
    <Frame title="SITUATION" meta="WORLD">
      <SectionHeader title="Event log" meta="18" />
    </Frame>,
  );
  expect(screen.getByText("SITUATION")).toBeInTheDocument();
  expect(screen.getByText("Event log")).toBeInTheDocument();
  expect(screen.getByText("18")).toBeInTheDocument();
});

it("hides decorative header icons from assistive tech", () => {
  render(<SectionHeader icon={<svg data-testid="icon" />} title="Intel" />);
  expect(screen.getByTestId("icon")).toHaveAttribute("aria-hidden", "true");
});

it("renders status as glyph plus word", () => {
  render(<StatusTag status="alert">Over capacity</StatusTag>);
  expect(screen.getByText("Over capacity")).toBeInTheDocument();
  expect(screen.getByText("Over capacity").closest("[data-status]")).toHaveAttribute(
    "data-status",
    "alert",
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/frame.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

Frame is a single hairline border with four corner spans, a title row, and a body. SectionHeader is icon, uppercase title, tick rule, right meta. StatusTag maps status to the existing `.shd-status-*` colours and always renders a glyph before the word. Add all three to the gallery.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/frame.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit frame, section header and status tag"
```

---

### Task 3: Keycap, KeycapBar and BracketButton

**Files:**

- Create: `src/components/shd/kit/Keycap.tsx`
- Create: `src/components/shd/kit/BracketButton.tsx`
- Create: `src/components/shd/kit/__tests__/keys.test.tsx`

**Interfaces:**

- `Keycap({ children: string; label?: string })`
- `KeycapBar({ items: Array<{ key: string; label: string }>; trailing?: ReactNode })`
- `BracketButton({ variant?: "solid" | "ghost" | "bracket"; size?: "sm" | "md"; ...props }: React.ComponentProps<"button"> & { variant?: "solid" | "ghost" | "bracket"; size?: "sm" | "md" })`

- [ ] **Step 1: Write the failing test**

```tsx
it("renders every key with its label", () => {
  render(
    <KeycapBar
      items={[
        { key: "SPACE", label: "Play / pause" },
        { key: "ESC", label: "Clear" },
      ]}
    />,
  );
  expect(screen.getByText("SPACE")).toBeInTheDocument();
  expect(screen.getByText("Play / pause")).toBeInTheDocument();
});

it("keeps the solid variant as the only filled button", () => {
  render(<BracketButton variant="solid">Play</BracketButton>);
  expect(screen.getByRole("button", { name: "Play" })).toHaveClass("bg-primary");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/keys.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

Keycap is a bordered mono `<kbd>`. KeycapBar lays them out with a trailing slot. BracketButton wraps Base UI's `useRender` or a plain button with cva variants: `solid` is the single orange fill with dark text, `ghost` is text with an orange hover, `bracket` draws corner ticks with no fill.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/keys.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit keycaps and bracket buttons"
```

---

### Task 4: TabStrip and CommandBar

**Files:**

- Create: `src/components/shd/kit/TabStrip.tsx`
- Create: `src/components/shd/kit/CommandBar.tsx`
- Create: `src/components/shd/kit/__tests__/shell.test.tsx`

**Interfaces:**

- `TabStrip({ tabs: Array<{ id: string; label: string; icon?: ReactNode }>; value: string; onValueChange: (id: string) => void; trailing?: ReactNode })` wraps `@base-ui/react/tabs`.
- `CommandBar({ left: ReactNode; center?: ReactNode; right: ReactNode })`

- [ ] **Step 1: Write the failing test**

```tsx
it("marks exactly one tab selected", () => {
  render(
    <TabStrip
      tabs={[
        { id: "world", label: "World" },
        { id: "us", label: "US" },
      ]}
      value="world"
      onValueChange={() => {}}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  expect(tabs[1]).toHaveAttribute("aria-selected", "false");
});

it("moves with the keyboard", async () => {
  function Harness() {
    const [value, setValue] = useState("world");
    return (
      <TabStrip
        tabs={[
          { id: "world", label: "World" },
          { id: "us", label: "US" },
        ]}
        value={value}
        onValueChange={setValue}
      />
    );
  }
  render(<Harness />);
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "US" })).toHaveAttribute("aria-selected", "true");
});

it("lays out the command bar slots", () => {
  render(<CommandBar left={<span>L</span>} center={<span>C</span>} right={<span>R</span>} />);
  expect(screen.getByText("L")).toBeInTheDocument();
  expect(screen.getByText("R")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/shell.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

TabStrip keeps the Base UI anatomy (`Tabs.Root`, `Tabs.List`, `Tabs.Tab`, `Tabs.Indicator`, `Tabs.Panel`) and styles the active tab as a solid orange block with dark content. CommandBar is a CSS grid with the slots at the three edges and a bottom hairline.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/shell.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit tab strip and command bar"
```

---

### Task 5: TransmissionFeed and FeedFilter

**Files:**

- Create: `src/components/shd/kit/TransmissionFeed.tsx`
- Create: `src/components/shd/kit/FeedFilter.tsx`
- Create: `src/components/shd/kit/__tests__/feed.test.tsx`

**Interfaces:**

- `FeedFilter({ counts: { all: number; alerts: number; info: number }; value: "all" | "alerts" | "info"; onChange: (v) => void })`
- `TransmissionFeed({ entries: Array<{ key: string; day: number; severity: EventSeverity; title: string; body: string; level: Level; kind: "event" | "directive" }>; onOpen?: (key: string) => void; emptyAction?: ReactNode })`

- [ ] **Step 1: Write the failing test**

```tsx
it("renders filters as text tabs with counts", () => {
  render(<FeedFilter counts={{ all: 18, alerts: 5, info: 13 }} value="all" onChange={() => {}} />);
  expect(screen.getByRole("tab", { name: /all 18/i })).toHaveAttribute("data-active");
});

it("renders the feed with a day stamp and severity rail", () => {
  render(
    <TransmissionFeed
      entries={[
        {
          key: "a",
          day: 42,
          severity: "warning",
          title: "Hospital load rising",
          body: "Beds above 80%.",
          level: 2,
          kind: "event",
        },
      ]}
    />,
  );
  expect(screen.getByText("T042")).toBeInTheDocument();
  expect(screen.getByText("Hospital load rising")).toBeInTheDocument();
});

it("shows an empty state with an action", () => {
  render(<TransmissionFeed entries={[]} emptyAction={<button>Step a day</button>} />);
  expect(screen.getByRole("button", { name: "Step a day" })).toBeInTheDocument();
});

it("stays cheap with 200 entries and marks only the newest", () => {
  const entries = Array.from({ length: 200 }, (_, i) => ({
    key: `e${i}`,
    day: i,
    severity: "info" as const,
    title: `Entry ${i}`,
    body: "x",
    level: 0 as const,
    kind: "event" as const,
  }));
  render(<TransmissionFeed entries={entries} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(200);
  expect(document.querySelectorAll("[data-fresh]")).toHaveLength(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/feed.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

FeedFilter uses simple buttons with `role="tab"` semantics or Base UI Tabs. TransmissionFeed renders a `<ul>` of rows: mono stamp, severity glyph plus a 2px rail, uppercase title, muted body, thin separator. Newest entry gets a single 400ms flicker class guarded by reduced motion. No stagger.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/feed.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit transmission feed and filter tabs"
```

---

### Task 6: Dossier, StatLine, SegmentedMeter and ActionRow

**Files:**

- Create: `src/components/shd/kit/Dossier.tsx`
- Create: `src/components/shd/kit/StatLine.tsx`
- Create: `src/components/shd/kit/SegmentedMeter.tsx`
- Create: `src/components/shd/kit/ActionRow.tsx`
- Create: `src/components/shd/kit/__tests__/dossier.test.tsx`

**Interfaces:**

- `Dossier({ title: string; meta?: string; attribution?: string; level?: string; actions?: ReactNode; children: ReactNode })`
- Produces: `type Tone = "default" | "danger" | "success" | "warning"`
- `StatLine({ label: string; value: string; unit?: string; meter?: number; tone?: Tone })`
- `SegmentedMeter({ value: number; segments?: number; tone?: Tone })`
- `ActionRow({ actions: Array<{ id: string; label: string; disabled?: boolean; onSelect: () => void }> })`

- [ ] **Step 1: Write the failing test**

```tsx
it("uses the dossier stack", () => {
  render(
    <Dossier title="BANK RUN" meta="NYC / MANHATTAN / T031" attribution="ISAC" level="LEVEL 2">
      <p>body</p>
    </Dossier>,
  );
  expect(screen.getByRole("heading", { name: "BANK RUN" })).toBeInTheDocument();
  expect(screen.getByText("NYC / MANHATTAN / T031")).toBeInTheDocument();
});

it("wraps a long title instead of overflowing", () => {
  render(
    <Dossier title={"BANK RUN ".repeat(20)}>
      <p>x</p>
    </Dossier>,
  );
  expect(screen.getByRole("heading").className).toContain("break-words");
});

it("renders meters as segments", () => {
  const { container } = render(<SegmentedMeter value={0.6} segments={10} />);
  expect(container.querySelectorAll("[data-segment]")).toHaveLength(10);
});

it("disables unavailable actions", () => {
  render(
    <ActionRow
      actions={[{ id: "a", label: "Bank holiday", disabled: true, onSelect: () => {} }]}
    />,
  );
  expect(screen.getByRole("button", { name: "Bank holiday" })).toBeDisabled();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/dossier.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

Dossier stacks title, meta line, attribution, an orange text action row, and the level block. StatLine is a label/value pair with tabular numerals and an optional meter. SegmentedMeter renders N spans and fills `round(value * N)`. ActionRow is a list of text buttons, orange, with a disabled style that only dims.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/dossier.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit dossier, stat lines, meters and action rows"
```

---

### Task 7: SettingRow, ChoiceControl, TickSlider and SegmentedBool

**Files:**

- Create: `src/components/shd/kit/SettingRow.tsx`
- Create: `src/components/shd/kit/ChoiceControl.tsx`
- Create: `src/components/shd/kit/TickSlider.tsx`
- Create: `src/components/shd/kit/SegmentedBool.tsx`
- Create: `src/components/shd/kit/__tests__/controls.test.tsx`

**Interfaces:**

- `SettingRow({ label: string; hint?: string; disabled?: boolean; children: ReactNode })`
- `ChoiceControl({ value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void })` wraps `@base-ui/react/select`.
- `TickSlider({ value: number; min: number; max: number; step: number; format?: (v: number) => string; onCommit: (v: number) => void })` wraps `@base-ui/react/slider` and commits on drag end.
- `SegmentedBool({ value: boolean; onChange: (v: boolean) => void; labels?: [string, string] })`

- [ ] **Step 1: Write the failing test**

```tsx
it("renders a settings row with label left and control right", () => {
  render(
    <SettingRow label="Trust">
      <span>0.5</span>
    </SettingRow>,
  );
  expect(screen.getByText("Trust")).toBeInTheDocument();
  expect(screen.getByText("0.5")).toBeInTheDocument();
});

it("segments a boolean into two words", () => {
  render(<SegmentedBool value={true} onChange={() => {}} labels={["On", "Off"]} />);
  expect(screen.getByRole("button", { name: "On" })).toHaveAttribute("data-active");
});

it("commits a slider only at the end", async () => {
  const onCommit = vi.fn();
  render(<TickSlider value={14} min={6} max={30} step={1} onCommit={onCommit} />);
  expect(onCommit).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/controls.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

SettingRow is a flex row with a hairline border-bottom and a dimmed state. ChoiceControl wraps Base UI Select with chevrons on either side of the value. TickSlider wraps Base UI Slider and calls `onCommit` on `onValueCommitted`. SegmentedBool renders two text buttons, the active one white.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/controls.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit settings rows and controls"
```

---

### Task 8: DataList, ArchiveCard and ArchiveIndex

**Files:**

- Create: `src/components/shd/kit/DataList.tsx`
- Create: `src/components/shd/kit/ArchiveCard.tsx`
- Create: `src/components/shd/kit/ArchiveIndex.tsx`
- Create: `src/components/shd/kit/__tests__/data.test.tsx`

**Interfaces:**

- `DataList<T>({ rows: T[]; columns: Array<{ id: string; label: string; align?: "left" | "right"; render: (row: T) => ReactNode }>; rowKey: (row: T) => string; selectedKey?: string | null; onSelect?: (row: T) => void; sort?: { id: string; dir: "asc" | "desc" }; onSortChange?: (s) => void })`
- `ArchiveCard({ entry: ArchiveEntry })`
- `ArchiveIndex({ entries: ArchiveEntry[]; chapters: Chapter[]; selectedId?: string; onSelect: (id: string) => void })`

- [ ] **Step 1: Write the failing test**

```tsx
it("renders a dense selectable row list", () => {
  render(
    <DataList
      rows={[{ id: "a", name: "Kings", active: 10 }]}
      rowKey={(r) => r.id}
      selectedKey="a"
      columns={[
        { id: "name", label: "Region", render: (r) => r.name },
        { id: "active", label: "Active", align: "right", render: (r) => r.active },
      ]}
    />,
  );
  expect(screen.getByText("Kings")).toBeInTheDocument();
  expect(screen.getByRole("row", { name: /kings/i })).toHaveAttribute("data-selected");
});

it("groups archive entries by chapter", () => {
  render(
    <ArchiveIndex
      entries={[
        {
          id: "GP-01-01",
          chapter: "01-bank-notes",
          title: "The bills",
          body: "x",
          provenance: "canon",
        },
      ]}
      chapters={[{ id: "01-bank-notes", order: 1, title: "The dollar", summary: "" }]}
      onSelect={() => {}}
    />,
  );
  expect(screen.getByText("The dollar")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/data.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

DataList renders a semantic table with sticky header, keyboard row navigation, an orange left bracket on the selected row, and no pill badges. ArchiveCard renders title, provenance tag, body and subject links. ArchiveIndex is a two-column list and detail with chapters on the left.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/data.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit data list and archive components"
```

---

### Task 9: GraphFrame and MapInstrument

**Files:**

- Create: `src/components/shd/kit/GraphFrame.tsx`
- Create: `src/components/shd/kit/MapInstrument.tsx`
- Create: `src/components/shd/kit/__tests__/instruments.test.tsx`

**Interfaces:**

- `GraphFrame({ title: string; meta?: string; actions?: ReactNode; children: ReactNode })`
- `MapInstrument({ title: string; summary?: string; defaultOpen?: boolean; children: ReactNode })`

- [ ] **Step 1: Write the failing test**

```tsx
it("frames a chart with a title and meta", () => {
  render(
    <GraphFrame title="EPIDEMIC CURVE" meta="DAY 042">
      <div data-testid="plot" />
    </GraphFrame>,
  );
  expect(screen.getByText("EPIDEMIC CURVE")).toBeInTheDocument();
  expect(screen.getByTestId("plot")).toBeInTheDocument();
});

it("collapses the map instrument to one line by default", () => {
  render(
    <MapInstrument title="LEGEND" summary="4 encodings">
      <span>rows</span>
    </MapInstrument>,
  );
  expect(screen.getByText("4 encodings")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/instruments.test.tsx`
Expected: FAIL, the components do not exist.

- [ ] **Step 3: Implement**

GraphFrame draws the hard frame with corner brackets, a title row, actions and a plot slot. MapInstrument is a collapsible over-map readout: one summary line when closed, children when open, no filled card.

- [ ] **Step 4: Run test to verify it passes**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/instruments.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit graph frame and map instrument"
```

---

### Task 10: TerminalDialog and the gallery acceptance pass

**Files:**

- Create: `src/components/shd/kit/TerminalDialog.tsx`
- Modify: `src/components/shd/kit/KitGallery.tsx` (every primitive)
- Create: `src/components/shd/kit/__tests__/dialog.test.tsx`

**Interfaces:**

- `TerminalDialog({ open: boolean; onOpenChange: (open: boolean) => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode })` wraps `@base-ui/react/dialog`.

- [ ] **Step 1: Write the failing test**

```tsx
it("opens with a terminal header and closes on escape", async () => {
  const onOpenChange = vi.fn();
  render(
    <TerminalDialog open onOpenChange={onOpenChange} title="SANDWICH CONTROLS">
      <p>body</p>
    </TerminalDialog>,
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit/__tests__/dialog.test.tsx`
Expected: FAIL, the component does not exist.

- [ ] **Step 3: Implement**

TerminalDialog keeps the Base UI anatomy (Root, Portal, Backdrop, Popup, Title, Description, Close), styles a square popup with a prompt header and tick rule, and no rounded corners. Add every primitive from Tasks 2-10 to the gallery with a short caption, then run the `shd-interface` review checklist over the gallery and fix every hit.

- [ ] **Step 4: Run tests to verify they pass**

Run: `~/.bun/bin/bunx vitest run src/components/shd/kit && ~/.bun/bin/bun run typecheck && ~/.bun/bin/bun run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/shd/kit
git commit -m "feat(ui): kit terminal dialog and gallery acceptance pass"
```
