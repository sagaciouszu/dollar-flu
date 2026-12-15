import { render, screen } from "@testing-library/react";
import { CommandShell, type CommandShellProps } from "@/components/command/CommandShell";
import { useSandbox } from "@/store/sandbox";

const slots: CommandShellProps = {
  bar: <div>bar</div>,
  forecast: <div>forecast</div>,
  dossier: <div>dossier</div>,
  map: <div>map</div>,
  status: <div>status</div>,
  operations: <div>operations</div>,
  keys: <div>keys</div>,
};

it("keeps every zone mounted when not focused", () => {
  render(<CommandShell {...slots} />);
  expect(screen.getByText("dossier")).toBeInTheDocument();
  expect(screen.getByText("map")).toBeInTheDocument();
  expect(screen.getByText("status")).toBeInTheDocument();
  expect(screen.getByText("operations")).toBeInTheDocument();
});

it("never renders the day report itself, even when a step report exists", () => {
  useSandbox.getState().stepPrimary();
  render(<CommandShell {...slots} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
});

const decisionSlots: CommandShellProps = {
  ...slots,
  decision: <div>decision</div>,
};

const zone = (name: string): Element | null => document.querySelector(`[data-zone="${name}"]`);

const follows = (first: Element | null, second: Element | null): boolean =>
  first !== null &&
  second !== null &&
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

it("keeps the primary surface before the browsing rail in DOM order", () => {
  // Ruled decision-first: the rail is drawn to the left at board width but is
  // reached last, because the event or map is the work and the rail browses.
  render(<CommandShell {...decisionSlots} />);
  expect(follows(zone("decision"), zone("context"))).toBe(true);
  expect(follows(zone("context"), zone("dossier"))).toBe(true);
});

it("keeps the map as the hero when no dossier is open", () => {
  render(<CommandShell {...slots} />);
  expect(screen.queryByText("decision")).not.toBeInTheDocument();
  const main = document.querySelector("main#main");
  expect(main?.className).toContain(
    "board:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)]",
  );
});

it("gives the open event the centre-left and the map and status the context column", () => {
  render(<CommandShell {...decisionSlots} />);
  const decision = zone("decision");
  const context = zone("context");
  expect(context).toContainElement(screen.getByText("map"));
  expect(context).toContainElement(screen.getByText("status"));
  expect(follows(decision, context)).toBe(true);
  expect(document.querySelector("main#main")?.className).toContain(
    "board:grid-cols-[minmax(240px,300px)_minmax(0,1fr)_minmax(220px,280px)]",
  );
});

it("orders the decision, the scope and then the left column that holds the tape", () => {
  render(<CommandShell {...decisionSlots} />);
  expect(follows(zone("decision"), zone("context"))).toBe(true);
  expect(follows(zone("context"), zone("dossier"))).toBe(true);
  expect(zone("context")).toContainElement(screen.getByText("map"));
  expect(zone("dossier")).toContainElement(screen.getByText("dossier"));
});

const WIDTH_CLASSES = [
  { width: 320, board: false },
  { width: 600, board: false },
  { width: 1008, board: true },
  { width: 1280, board: true },
] as const;

it.each(WIDTH_CLASSES)("keeps the decision page above the map at $width", ({ board }) => {
  render(<CommandShell {...decisionSlots} />);
  const main = document.querySelector("main#main");
  const decision = zone("decision");
  const context = zone("context");
  if (board) {
    expect(main?.className).toContain("board:grid-cols-[");
    expect(decision?.className).toContain("board:col-start-2");
    expect(context?.className).toContain("board:col-start-3");
    expect(zone("dossier")?.className).toContain("board:row-start-1");
  } else {
    // Mobile-first: one column, decision page first; the scope returns in the
    // board's context column only, where it does not cost the decision height.
    expect(main?.className).toContain("grid-cols-1");
    expect(follows(decision, zone("dossier"))).toBe(true);
    expect(context?.className).toContain("hidden");
  }
});

it.each(WIDTH_CLASSES)("keeps the map as the hero without an event at $width", ({ board }) => {
  render(<CommandShell {...slots} />);
  const main = document.querySelector("main#main");
  if (board) {
    expect(main?.className).toContain(
      "board:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)]",
    );
  } else {
    expect(main?.className).toContain("grid-cols-1");
    expect(main?.className).toContain("grid-rows-[minmax(240px,55%)_minmax(0,1fr)]");
  }
});

it("gives the map the whole middle area when focused", () => {
  render(<CommandShell {...slots} focused />);
  expect(screen.getByText("map")).toBeInTheDocument();
  expect(screen.queryByText("dossier")).not.toBeInTheDocument();
  expect(screen.queryByText("status")).not.toBeInTheDocument();
  expect(screen.queryByText("operations")).not.toBeInTheDocument();
  // The bar, forecast and keycap footer stay: focus only clears the board.
  expect(screen.getByText("bar")).toBeInTheDocument();
  expect(screen.getByText("forecast")).toBeInTheDocument();
  expect(screen.getByText("keys")).toBeInTheDocument();
});
it("keeps the map an edge instrument with the status under it while deciding", () => {
  render(<CommandShell {...decisionSlots} />);
  const context = zone("context");
  const map = screen.getByText("map").parentElement;
  const status = screen.getByText("status");
  expect(map).not.toBeNull();
  expect(map?.className).toContain("board:h-[42%]");
  expect(context).toContainElement(map as HTMLElement);
  expect(context).toContainElement(status);
  expect(
    (map as HTMLElement).compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("never gives the map the hero while a file is open", () => {
  render(<CommandShell {...decisionSlots} focused />);
  expect(screen.getByText("decision")).toBeInTheDocument();
  expect(screen.getByText("dossier")).toBeInTheDocument();
  expect(screen.getByText("operations")).toBeInTheDocument();
});
