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
  queue: <div>queue</div>,
  log: <div>log</div>,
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
    "board:grid-cols-[minmax(280px,340px)_minmax(0,1fr)_minmax(260px,320px)]",
  );
});

it("puts the queue and one log under the decision page", () => {
  render(<CommandShell {...decisionSlots} />);
  const decision = zone("decision");
  expect(follows(decision, zone("queue"))).toBe(true);
  expect(follows(decision, zone("log"))).toBe(true);
  expect(follows(zone("queue"), zone("log"))).toBe(true);
});

it("keeps the scope band between the decision page and the tray", () => {
  render(<CommandShell {...decisionSlots} />);
  expect(follows(zone("decision"), zone("context"))).toBe(true);
  expect(follows(zone("context"), zone("queue"))).toBe(true);
  expect(zone("context")).toContainElement(screen.getByText("map"));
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
    expect(zone("dossier")?.className).toContain("board:row-span-3");
  } else {
    // Mobile-first: one column, decision page first, the board breakpoint
    // classes above only take over at 1008px.
    expect(main?.className).toContain("grid-cols-1");
    expect(decision?.className).toContain("order-1");
    expect(context?.className).toContain("order-2");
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
