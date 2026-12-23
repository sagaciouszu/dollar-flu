# Adopted concepts: the queue stack and the wire - implementation plan

> **For agentic workers:** execute the batches in order and tick the ledger as they land.
> Each batch keeps the full gate green before its commit.

**Goal:** Build the two Design Lab concepts the owner adopted on 2026-12-23 as variant A:
the queue becomes the filtered stack (ALL / ALERTS / ORDERS / RETURNS, the map's patch
toggle stacked on it, decision files first) and the wire keeps its tally-and-rows block
while naming each row's kind beside its SHD mark.

**Architecture:** The queue and the wire already exist as the concept A base
(`src/components/period/QueueColumn.tsx`, `WireStrip.tsx`); the call keeps both bases and
adds only what the reference images show and the base lacks. The queue gains two filters
(ORDERS, the map patch) over the same `op-queue` stack and sorts order-carrying files
first. The wire gains a row kind: `dayTally` labels each row (incoming, order, promise,
return) and the strip draws the matching SHD mark, with promise rows for promises opened
that day. No new dependencies; the mark set is local SVG paths on the same 24px grid as
the Tabler icons.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright, Biome, bunx.

**Spec:** session brief, 2026-12-23, with the owner's reference images
`queue-a-the-stack.png` and `wire-a-tally-and-rows.png`, and the lab prototypes in the
design worktree (`DeskConcepts.tsx` QueueA, `FieldConcepts.tsx` WireA). Where a board and
an image disagree, the image wins.

## What the call decides

- **Queue = the stack (A).** Keep the existing stack and its text tabs. The lab verdict:
  "Keep as the queue's base. The filter row is the cheapest triage that exists." The image
  shows the row as ALL / ALERTS / ORDERS / RETURNS and the wins line names the patch
  toggle: both land here. The lab's B variant argued decisions should sort first, and the
  owner's earlier call already took that one-line change ("keep the tabs, sort decision
  files first").
- **Wire = tally and rows (A).** Keep one block: counts, the last step's deltas, then a row
  per beat, order, promise or return, scrolling sideways instead of wrapping. The image
  adds the row's kind (word + mark) to each line, which the current rows do not carry.

## Differences from the lab boards, noted

- The lab fixtures suffix rows with a patch or day ("· BK", "· D037"). The game rows are
  real records and the patch is already on the file and map; the suffix is not carried.
- The lab queue panel wires full tab semantics (`aria-controls`, arrow keys); the shipped
  queue has always used plain tab buttons, so the patch toggle joins that same row without
  adding a second keyboard model.
- The wire image's marks are decorative in the design system ("a mark replaces a word only
  after the word is learned elsewhere"), so every row keeps its kind word in text.

## Global Constraints

- SHD look and game voice preserved; ReUI design rules from AGENTS.md.
- No new dependencies; marks are inline SVG paths.
- `bunx` for every command (bun is not on PATH).
- Gate per batch: `bunx vitest run`, `bunx playwright test` (desktop + phone projects),
  `bunx tsc -b`, `bunx biome check .`, `bunx vite build`, bundle budget
  (`bunx run scripts/check-bundle-size.ts` after the build).
- One conventional commit per batch on master.

## Review Focus

- The patch toggle when the map's patch has no file in the active tab: the button shows
  `00`, the list shows the empty line, and the tab is not dead.
- The patch selection changes while the toggle is on: the list follows the new patch.
- A return's patch makes it reachable from the patch toggle, and a precluded return keeps
  its current face.
- ORDERS counts only slips that carry actions - never returns.
- Decisions-first is stable: two order files keep their original order.
- Wire promise rows only for promises opened that day; carried promises do not repeat.
- Wire marks stay decorative: the kind word is in the text.

---

### Task 1: The queue stack

**Files:**

- Modify: `src/components/period/QueueColumn.tsx`
- Test: `src/components/period/__tests__/QueueColumn.test.tsx` (new)

**Interfaces:**

- `Row` gains `orders: boolean` (the slip carries actions) and its `patch` is the
  event's or the return's patch id.
- `QueueFilter = "ALL" | "ALERTS" | "ORDERS" | "RETURNS"`.

- [ ] **Step 1: Write the failing tests** (fixtures: `useSandbox.getState().start(PRESETS.canon)`,
      then `setState` with hand-built `EventRecord`s, `resolutions: []`, `day: 2`, `level: 2`,
      `selectedPatch: null`, `dossierEvent: null`)

```tsx
it("filters the queue to the files that carry orders", ...)
  // one info file, one file with actions ["surge-beds"]
  // ORDERS tab shows only the order file, ALL still counts both
it("sorts the decision files above the reads, keeping the tabs", ...)
  // read-1, read-2, order-1 -> titles [order-1, read-1, read-2]; ALL tab reads 03
it("narrows the queue to the patch the map has selected, and back", ...)
  // selectedPatch MN; one MN file, one BK file; toggle "Only files from MN"
  // hides BK; second click brings it back
it("stacks the patch filter on the text tab and counts within it", ...)
  // MN order, BK order, MN note: patch button 02 on ALL, 01 on ORDERS;
  // toggled on ORDERS shows the MN order only
```

- [ ] **Step 2: Run the tests and watch them fail** - `bunx vitest run src/components/period/__tests__/QueueColumn.test.tsx`
- [ ] **Step 3: Implement in `QueueColumn.tsx`**
  - `slipRows`: `orders: (slip.event.actions?.length ?? 0) > 0`.
  - `returnRows`: `patch: entry.patch ?? null`, `orders: false`.
  - `counts.ORDERS = slipRows.filter((row) => row.orders).length`.
  - Rows: `decisionsFirst(tabbed)` where `decisionsFirst` is a stable copy sort on
    `Number(b.orders) - Number(a.orders)`; the tab picks all / alerts / orders / returns.
  - `patchOnly` state; when `selectedPatch !== null` render a toggle button after the
    tablist in `.op-qfilter` with `aria-pressed`, label `Only files from ${patchCode(selectedPatch)}`,
    text `${pad2(patchCount)}`, where `patchCount` counts the tabbed rows of that patch.
  - Filtering: `patchOnly && selectedPatch !== null` narrows the tabbed rows to the patch.
- [ ] **Step 4: Run the tests green** then the full gate (below).
- [ ] **Step 5: Commit** `feat(period): the queue stacks its filter row over the patch`

Gate evidence for this batch: unit counts, Playwright 33-ish passed, tsc clean, biome
clean, build + bundle line.

---

### Task 2: The wire names its rows

**Files:**

- Modify: `src/lib/day-tally.ts`
- Create: `src/components/shd/marks.tsx`
- Modify: `src/components/period/WireStrip.tsx`
- Test: `src/lib/__tests__/day-tally.test.ts`, `src/components/period/__tests__/WireStrip.test.tsx`

**Interfaces:**

- `DayTallyRow` becomes `{ stamp: string; kind: WireKind; text: string; tone: string }`
  with `type WireKind = "incoming" | "order" | "promise" | "return"`.
- `SHDMark({ name, size?, className? })` in `src/components/shd/marks.tsx`, with
  `MarkName = "file" | "order" | "promise" | "return" | "wire"` (the five paths the wire
  needs, on the design worktree's grid: 24 viewBox, stroke 2, square caps).

- [ ] **Step 1: Write the failing tests**
```ts
// day-tally.test.ts updates:
expect(t.wire.map((row) => [row.kind, row.text])).toEqual([
  ["incoming", "INCOMING · A"],
  ["order", "ORDER HELD · HOLD"],
]);
it("labels each wire row with its kind", ...)
it("names a promise opened that day, not one carried", ...)
// promises: [{ id: "p", title: "PACT", openedDay: 3 }, { id: "q", title: "OLD", openedDay: 2 }]
// dayTally(3).wire contains "PROMISE OPENED · PACT", not "OLD"
// WireStrip.test.tsx:
it("marks each wire row by its kind", ...)
  // container.querySelectorAll("[data-mark]") -> one per row; kind words in text
it("lets the keyboard reach the wire when it scrolls sideways", ...)
  // getByLabelText("Day wire") has tabIndex 0
```

- [ ] **Step 2: Run and watch them fail**
- [ ] **Step 3: Implement**
  - `day-tally.ts`: event rows `INCOMING · ${title}` kind incoming; order rows
    `${kind === "hold" ? "ORDER HELD" : "ORDER ISSUED"} · ${label}` kind order; return rows
    `RETURN DUE · ${title}` kind return; promise rows from
    `threads.promises.filter((p) => p.openedDay === day)` -> `PROMISE OPENED · ${p.title}`
    kind promise, appended after the returns.
  - `marks.tsx`: the MARKS map subset + `SHDMark` (aria-hidden, focusable false,
    stroke currentColor, square caps/miter joins).
  - `WireStrip.tsx`: `ROW_MARK: Record<WireKind, MarkName>`; render `<SHDMark name={ROW_MARK[row.kind]} .../>`
    between stamp and text; `tabIndex={0}` on the scrollable section with the usual
    biome-ignore for the a11y rule the prototype also carried.
- [ ] **Step 4: Run the tests green** then the full gate.
- [ ] **Step 5: Commit** `feat(period): the wire names each row's kind beside its mark`

---

### Task 3: Record the twelve concept calls

**Files:**

- Create: `docs/research/design-concept-calls.md`
- Update: `/home/sredshaw/.local/share/opencode/files/memory/projects/dollar-flu/design-iteration.md`

- [ ] **Step 1:** Write the adopted set as a table: the three calls of 23 Dec (queue = the
      stack, wire = tally and rows, archive = margin notes) and the nine earlier
      (watch-floor shell, map lens board, verdict scorecard, briefing tabs, Dark Zone inset,
      SHD chart, phone thumb sheet, file margin single column, ledger timeline), each with
      the variant and its status in this checkout (built / landed elsewhere / kept).
- [ ] **Step 2:** Append the same calls to the memory file's concept list.
- [ ] **Step 3: Commit** `docs: record the twelve design concept calls`

---

## Ledger

| Batch | Scope                                                     | Status                                                                                                                                    |
| ----- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Queue stack: ORDERS, patch toggle, decisions first        | done - 4584d87. Gate: vitest 1036 passed, Playwright 33 passed, tsc clean, biome clean (infos only), bundle 1940.6 kB raw / 620.3 kB gzip |
| 2     | Wire: row kinds, SHD marks, promise rows, keyboard scroll | done - d4e9f82. Gate: vitest 1036 passed, Playwright 33 passed, tsc clean, biome clean (infos only), bundle 1942.0 kB raw / 620.7 kB gzip |
| 3     | The twelve calls recorded                                 | done in the commit that adds this line                                                                                                    |
