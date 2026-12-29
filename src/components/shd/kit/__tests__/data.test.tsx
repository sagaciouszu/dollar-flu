import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { ArchiveEntry, Chapter } from "@/sim/model/archive";
import { ArchiveCard } from "../ArchiveCard";
import { ArchiveGraph, GRAPH_ENTRY_LIMIT } from "../ArchiveGraph";
import { ArchiveIndex } from "../ArchiveIndex";
import { DataList } from "../DataList";

type Row = { id: string; name: string; active: number };

const ROWS: Row[] = [
  { id: "a", name: "Kings", active: 10 },
  { id: "b", name: "Queens", active: 4 },
  { id: "c", name: "Bronx", active: 7 },
];

const COLUMNS = [
  { id: "name", label: "Region", render: (r: Row) => r.name },
  { id: "active", label: "Active", align: "right" as const, render: (r: Row) => r.active },
];

function entry(overrides: Partial<ArchiveEntry> = {}): ArchiveEntry {
  return {
    id: "BNK-ANL-001",
    chapter: "01-bank-notes",
    title: "The bills",
    body: "Contaminated currency carried the virus through Manhattan retail.",
    register: "isac",
    provenance: "canon",
    sources: ["docs/research/pandemic-measures/00-green-poison.md section 1"],
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["index-cluster"] },
    related: ["BNK-DOC-002"],
    ...overrides,
  };
}

const CHAPTERS: Chapter[] = [
  { id: "01-bank-notes", order: 1, title: "Bank Notes", summary: "Black Friday." },
  { id: "02-seal", order: 2, title: "The Seal", summary: "The perimeter closes." },
];

it("renders a dense selectable row list", () => {
  render(
    <DataList
      rows={[{ id: "a", name: "Kings", active: 10 }]}
      rowKey={(r) => r.id}
      selectedKey="a"
      columns={COLUMNS}
    />,
  );
  expect(screen.getByText("Kings")).toBeInTheDocument();
  expect(screen.getByRole("row", { name: /kings/i })).toHaveAttribute("data-selected");
});

it("exposes selection as data-selected only on the selected row, with no aria-selected on the plain tr", () => {
  render(<DataList rows={ROWS} rowKey={(r) => r.id} selectedKey="b" columns={COLUMNS} />);
  const selected = screen.getByRole("row", { name: /queens/i });
  expect(selected).toHaveAttribute("data-selected");
  expect(selected).not.toHaveAttribute("aria-selected");
  const other = screen.getByRole("row", { name: /kings/i });
  expect(other).not.toHaveAttribute("data-selected");
  expect(other).not.toHaveAttribute("aria-selected");
});

it("leaves a tabbable row after a filter removes the focused row", async () => {
  const { rerender } = render(<DataList rows={ROWS} rowKey={(r) => r.id} columns={COLUMNS} />);
  screen.getByRole("row", { name: /queens/i }).focus();
  rerender(<DataList rows={[ROWS[0], ROWS[2]]} rowKey={(r) => r.id} columns={COLUMNS} />);
  const tabbable = screen.getAllByRole("row").filter((el) => el.getAttribute("tabindex") === "0");
  expect(tabbable).toHaveLength(1);
  expect(tabbable[0]).toHaveAccessibleName(/kings/i);
});

it("falls back to the selected row when a filter removes the focused row", () => {
  const { rerender } = render(<DataList rows={ROWS} rowKey={(r) => r.id} columns={COLUMNS} />);
  screen.getByRole("row", { name: /queens/i }).focus();
  rerender(
    <DataList rows={[ROWS[0], ROWS[2]]} rowKey={(r) => r.id} selectedKey="c" columns={COLUMNS} />,
  );
  expect(screen.getByRole("row", { name: /bronx/i })).toHaveAttribute("tabindex", "0");
  expect(screen.getByRole("row", { name: /kings/i })).toHaveAttribute("tabindex", "-1");
});

it("activates a nested button on Space instead of selecting the row", async () => {
  const onRowSelect = vi.fn();
  const onButtonClick = vi.fn();
  const columns = [
    {
      id: "name",
      label: "Region",
      render: (r: Row) => r.name,
    },
    {
      id: "act",
      label: "Act",
      render: () => (
        <button type="button" onClick={onButtonClick}>
          Engage
        </button>
      ),
    },
  ];
  render(<DataList rows={ROWS} rowKey={(r) => r.id} columns={columns} onSelect={onRowSelect} />);
  const button = screen.getAllByRole("button", { name: /engage/i })[0] as HTMLElement;
  button.focus();
  await userEvent.keyboard(" ");
  expect(onButtonClick).toHaveBeenCalledTimes(1);
  expect(onRowSelect).not.toHaveBeenCalled();
});

it("renders a semantic table with a header row and right-aligned numerals", () => {
  const { container } = render(<DataList rows={ROWS} rowKey={(r) => r.id} columns={COLUMNS} />);
  expect(container.querySelector("table")).toBeInTheDocument();
  expect(container.querySelector("thead")).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: /region/i })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: /active/i })).toBeInTheDocument();
  // Sticky header: the thead cell carries a sticky class.
  expect(container.querySelector("thead th")?.className).toContain("sticky");
});

it("reports click selection", async () => {
  const onSelect = vi.fn();
  render(<DataList rows={ROWS} rowKey={(r) => r.id} columns={COLUMNS} onSelect={onSelect} />);
  await userEvent.click(screen.getByRole("row", { name: /bronx/i }));
  expect(onSelect).toHaveBeenCalledWith(ROWS[2]);
});

it("moves selection and focus with arrow keys", async () => {
  const onSelect = vi.fn();
  render(
    <DataList
      rows={ROWS}
      rowKey={(r) => r.id}
      selectedKey="a"
      columns={COLUMNS}
      onSelect={onSelect}
    />,
  );
  const first = screen.getByRole("row", { name: /kings/i });
  first.focus();
  await userEvent.keyboard("{ArrowDown}");
  expect(onSelect).toHaveBeenCalledWith(ROWS[1]);
  expect(screen.getByRole("row", { name: /queens/i })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowUp}");
  expect(onSelect).toHaveBeenLastCalledWith(ROWS[1]);
});

it("shows sort state and toggles it from the header", async () => {
  const onSortChange = vi.fn();
  render(
    <DataList
      rows={ROWS}
      rowKey={(r) => r.id}
      columns={COLUMNS}
      sort={{ id: "active", dir: "asc" }}
      onSortChange={onSortChange}
    />,
  );
  const activeHeader = screen.getByRole("columnheader", { name: /active/i });
  expect(activeHeader).toHaveAttribute("aria-sort", "ascending");
  await userEvent.click(screen.getByRole("button", { name: /active/i }));
  expect(onSortChange).toHaveBeenCalledWith({ id: "active", dir: "desc" });
  await userEvent.click(screen.getByRole("button", { name: /region/i }));
  expect(onSortChange).toHaveBeenLastCalledWith({ id: "name", dir: "asc" });
});

it("renders an empty state for no rows", () => {
  render(<DataList rows={[]} rowKey={(r: Row) => r.id} columns={COLUMNS} />);
  expect(screen.getByText(/no rows/i)).toBeInTheDocument();
});

it("lists only activated related entries and opens them", async () => {
  const onOpen = vi.fn();
  const { rerender } = render(
    <ArchiveCard
      entry={entry({ related: ["BNK-DOC-002", "BNK-ANL-003"] })}
      activated={new Set(["BNK-DOC-002"])}
      onOpen={onOpen}
    />,
  );
  await userEvent.click(screen.getByText("BNK-DOC-002"));
  expect(onOpen).toHaveBeenCalledWith("BNK-DOC-002");
  expect(screen.queryByText("BNK-ANL-003")).not.toBeInTheDocument();
  rerender(<ArchiveCard entry={entry({ related: ["BNK-DOC-002"] })} activated={new Set()} />);
  expect(screen.queryByText("BNK-DOC-002")).not.toBeInTheDocument();
});

it("keeps a note on the entry across a remount", async () => {
  localStorage.removeItem("dollar-flu:archive-notes");
  const archived = entry();
  const { unmount } = render(<ArchiveCard entry={archived} />);
  await userEvent.type(screen.getByLabelText(/your note/i), "Check the bills.");
  unmount();
  render(<ArchiveCard entry={archived} />);
  expect(screen.getByLabelText(/your note/i)).toHaveValue("Check the bills.");
});

it("renders an archive card with title, body and subject", () => {
  render(<ArchiveCard entry={entry()} />);
  expect(screen.getByRole("heading", { name: "The bills" })).toBeInTheDocument();
  expect(screen.getByText(/contaminated currency/i)).toBeInTheDocument();
  expect(screen.getAllByText(/green-poison/).length).toBeGreaterThan(0);
  expect(screen.getByText(/BNK-ANL-001/)).toBeInTheDocument();
});

it("stamps the in-world source, never the provenance", () => {
  const { rerender } = render(
    <ArchiveCard entry={entry({ register: "isac", provenance: "canon" })} />,
  );
  expect(screen.getByText("City Emergency ISAC")).toBeInTheDocument();
  rerender(<ArchiveCard entry={entry({ register: "analyst", provenance: "research" })} />);
  expect(screen.getByText("City Emergency Analyst")).toBeInTheDocument();
  rerender(<ArchiveCard entry={entry({ register: "human", provenance: "wiki" })} />);
  expect(screen.getByText("FIELD DOCUMENT")).toBeInTheDocument();
  rerender(<ArchiveCard entry={entry({ register: "human", provenance: "inference" })} />);
  expect(screen.queryByText(/wiki/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/inference/i)).not.toBeInTheDocument();
});

it("groups archive entries by chapter", () => {
  render(
    <ArchiveIndex
      entries={[entry()]}
      chapters={[{ id: "01-bank-notes", order: 1, title: "The dollar", summary: "" }]}
      onSelect={() => {}}
    />,
  );
  expect(screen.getByText("The dollar")).toBeInTheDocument();
});

it("orders chapters by order, not insertion, and selects on click", async () => {
  const onSelect = vi.fn();
  const seal = entry({ id: "SEL-ANL-001", chapter: "02-seal", title: "Perimeter status" });
  const bank = entry({ id: "BNK-ANL-001", title: "Cluster pattern confirmed" });
  const { container } = render(
    <ArchiveIndex
      entries={[seal, bank]}
      chapters={[...CHAPTERS].reverse()}
      selectedId="BNK-ANL-001"
      onSelect={onSelect}
    />,
  );
  const text = container.textContent ?? "";
  expect(text.indexOf("Bank Notes")).toBeLessThan(text.indexOf("The Seal"));
  // Detail shows the selected entry.
  expect(screen.getByRole("heading", { name: "Cluster pattern confirmed" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /perimeter status/i }));
  expect(onSelect).toHaveBeenCalledWith("SEL-ANL-001");
});

it("marks the selected archive entry", () => {
  render(
    <ArchiveIndex
      entries={[entry()]}
      chapters={CHAPTERS}
      selectedId="BNK-ANL-001"
      onSelect={() => {}}
    />,
  );
  const button = screen.getByRole("button", { name: /the bills/i });
  expect(button).toHaveAttribute("data-selected");
});

it("falls back to the first entry in chapter order for the detail", () => {
  const seal = entry({ id: "SEL-ANL-001", chapter: "02-seal", title: "Perimeter status" });
  const bank = entry({ id: "BNK-ANL-001", title: "Cluster pattern confirmed" });
  render(<ArchiveIndex entries={[seal, bank]} chapters={CHAPTERS} onSelect={() => {}} />);
  expect(screen.getByRole("heading", { name: "Cluster pattern confirmed" })).toBeInTheDocument();
});

it("shows a sealed chapter with total count until an entry unlocks in it", () => {
  const bank = entry({ id: "BNK-ANL-001", title: "Cluster pattern confirmed" });
  const sealEntry = entry({ id: "SEL-ANL-001", chapter: "02-seal", title: "Perimeter status" });
  // Provide all entries so ArchiveIndex can compute total counts for sealed chapters
  const allEntries = [bank, sealEntry];
  render(
    <ArchiveIndex
      entries={[bank]}
      chapters={CHAPTERS}
      onSelect={() => {}}
      allEntries={allEntries}
    />,
  );
  expect(screen.getByRole("heading", { name: "Bank Notes (1)" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "CHAPTER 2 · SEALED (1)" })).toBeInTheDocument();
  expect(screen.getByText(/no entries/i)).toBeInTheDocument();
});

it("marks a selected orphan-chapter entry with the same cue as a known-chapter entry", () => {
  const orphan = entry({
    id: "RSP-ANL-901",
    chapter: "99-orphan" as ArchiveEntry["chapter"],
    title: "Orphan selected entry",
  });
  render(
    <ArchiveIndex
      entries={[orphan]}
      chapters={CHAPTERS}
      selectedId="RSP-ANL-901"
      onSelect={() => {}}
    />,
  );
  const button = screen.getByRole("button", { name: /orphan selected entry/i });
  expect(button).toHaveAttribute("data-selected");
  expect(button.className).toContain("font-medium");
  expect(button.className).toContain("text-foreground");
});

it("shows an unknown register raw and omits a missing one", () => {
  const { rerender } = render(
    <ArchiveCard entry={entry({ register: "mystery" } as unknown as Partial<ArchiveEntry>)} />,
  );
  expect(screen.getByText(/mystery/i)).toBeInTheDocument();
  rerender(
    <ArchiveCard entry={entry({ register: undefined } as unknown as Partial<ArchiveEntry>)} />,
  );
  expect(screen.queryByText(/mystery/i)).not.toBeInTheDocument();
});

it("sorts archive entries by category or chronology from the tab strip", async () => {
  const early = entry({ id: "BNK-ANL-001", title: "Cluster pattern", timelineOrder: 50 });
  const earlier = entry({ id: "BNK-ANL-002", title: "Money moves first", timelineOrder: 5 });
  const late = entry({
    id: "SEL-ANL-004",
    chapter: "02-seal",
    title: "Perimeter reopening",
    timelineOrder: 10,
  });
  const { container } = render(
    <ArchiveIndex entries={[late, early, earlier]} chapters={CHAPTERS} onSelect={() => {}} />,
  );
  const text = () => container.textContent ?? "";
  expect(text().indexOf("Cluster pattern")).toBeLessThan(text().indexOf("Perimeter reopening"));
  await userEvent.click(screen.getByRole("tab", { name: /chronology/i }));
  // Chapter-first chronology: a later chapter never files before an earlier
  // one, whatever its timelineOrder; inside a chapter the timeline orders.
  expect(text().indexOf("Money moves first")).toBeLessThan(text().indexOf("Cluster pattern"));
  expect(text().indexOf("Cluster pattern")).toBeLessThan(text().indexOf("Perimeter reopening"));
});

it("summarises the codex without naming a sealed chapter", () => {
  const early = entry({ id: "BNK-ANL-001", chapter: "01-bank-notes" });
  const late = entry({ id: "SEL-ANL-001", chapter: "02-seal" });
  render(<ArchiveIndex entries={[early, late]} chapters={CHAPTERS} onSelect={() => {}} />);
  // Counts only: a sealed chapter is never named in the summary.
  expect(screen.getByTestId("codex-line").textContent).toMatch(
    /^CODEX · 2 OF 2 CHAPTERS OPENED · 2 ENTRIES FILED$/,
  );
});

it("keeps the selected entry across a sort change", async () => {
  const early = entry({ id: "BNK-ANL-001", title: "Cluster pattern", timelineOrder: 50 });
  const late = entry({
    id: "SEL-ANL-004",
    chapter: "02-seal",
    title: "Perimeter reopening",
    timelineOrder: 10,
  });
  render(
    <ArchiveIndex
      entries={[late, early]}
      chapters={CHAPTERS}
      selectedId="SEL-ANL-004"
      onSelect={() => {}}
    />,
  );
  expect(screen.getByRole("heading", { name: "Perimeter reopening" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /chronology/i }));
  expect(screen.getByRole("heading", { name: "Perimeter reopening" })).toBeInTheDocument();
});

it("draws the archive as a graph with one edge per related pair", async () => {
  const onSelect = vi.fn();
  render(
    <ArchiveGraph
      entries={[
        entry({ id: "BNK-ANL-001", related: ["BNK-DOC-002"] }),
        entry({ id: "BNK-DOC-002", chapter: "02-seal", related: ["BNK-ANL-001"] }),
      ]}
      onSelect={onSelect}
    />,
  );
  expect(screen.getByRole("button", { name: /BNK-ANL-001/ })).toBeInTheDocument();
  // Both sides list the link; the graph draws it once.
  expect(document.querySelectorAll("line")).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: /BNK-DOC-002/ }));
  expect(onSelect).toHaveBeenCalledWith("BNK-DOC-002");
});

function setReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: matches && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

afterEach(() => {
  Reflect.deleteProperty(window, "matchMedia");
});

it("labels graph columns from the chapter registry, not the id slug", () => {
  render(
    <ArchiveGraph
      entries={[entry({ chapter: "01-bank-notes" })]}
      chapters={[{ id: "01-bank-notes", order: 1, title: "The dollar", summary: "" }]}
      onSelect={() => {}}
    />,
  );
  expect(screen.getByText("The dollar")).toBeInTheDocument();
  expect(screen.queryByText("bank notes")).not.toBeInTheDocument();
});

it("zooms with the controls, the wheel and a drag, and keeps node text at the floor", () => {
  render(
    <ArchiveGraph
      entries={[entry(), entry({ id: "BNK-DOC-002", chapter: "02-seal" })]}
      onSelect={() => {}}
    />,
  );
  const pane = screen.getByTestId("archive-graph-pane");
  const plane = screen.getByTestId("archive-graph-plane");
  const zoom = () => Number(plane.getAttribute("data-zoom"));
  expect(zoom()).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: /zoom in/i }));
  expect(zoom()).toBeGreaterThan(1);
  fireEvent.wheel(pane, { deltaY: -100 });
  const wheeled = zoom();
  expect(wheeled).toBeGreaterThan(1);
  fireEvent.pointerDown(pane, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerMove(pane, { clientX: 60, clientY: 40, pointerId: 1 });
  fireEvent.pointerUp(pane, { pointerId: 1 });
  expect(plane.getAttribute("data-pan")).not.toBe("0,0");
  fireEvent.click(screen.getByRole("button", { name: /fit graph/i }));
  expect(zoom()).toBe(1);
  for (const button of plane.querySelectorAll("button")) {
    expect(button.className).toContain("text-xs");
  }
});

it("skips the zoom transition under reduced motion", () => {
  setReducedMotion(true);
  render(<ArchiveGraph entries={[entry()]} onSelect={() => {}} />);
  expect(screen.getByTestId("archive-graph-plane").className).not.toContain("transition-transform");
});

it("gives the graph the full pane, with the detail as a bounded strip or an xl rail", async () => {
  render(<ArchiveIndex entries={[entry()]} chapters={CHAPTERS} onSelect={() => {}} />);
  await userEvent.click(screen.getByRole("tab", { name: /graph/i }));
  const layout = screen.getByTestId("archive-graph-layout");
  expect(layout.className).toContain("xl:grid-cols");
  expect(screen.getByTestId("archive-graph-detail").className).toContain("overflow-y-auto");
});

it("caps the graph at the entry limit and leaves the rest to search", () => {
  const many = Array.from({ length: GRAPH_ENTRY_LIMIT + 20 }, (_, index) =>
    entry({ id: `GP-99-${String(index).padStart(2, "0")}`, related: [] }),
  );
  render(<ArchiveGraph entries={many} onSelect={() => {}} />);
  expect(document.querySelectorAll("[data-entry-node]")).toHaveLength(GRAPH_ENTRY_LIMIT);
  expect(
    screen.getByText(new RegExp(`${GRAPH_ENTRY_LIMIT} of ${many.length} entries drawn`)),
  ).toBeInTheDocument();
});
