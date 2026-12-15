import { render, screen } from "@testing-library/react";
import { CommandShell, type CommandShellProps } from "@/components/command/CommandShell";
import { useSandbox } from "@/store/sandbox";

const slots: CommandShellProps = {
  bar: <div>bar</div>,
  ruler: <div>ruler</div>,
  tray: <div>tray</div>,
  gate: <div>gate</div>,
  file: <div>file</div>,
  orders: <div>orders</div>,
  scope: <div>scope</div>,
  instruments: <div>instruments</div>,
  tape: <div>tape</div>,
  keys: <div>keys</div>,
};

const zone = (name: string): Element | null => document.querySelector(`[data-zone="${name}"]`);

const follows = (first: Element | null, second: Element | null): boolean =>
  first !== null &&
  second !== null &&
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

it("keeps every zone mounted when not focused", () => {
  render(<CommandShell {...slots} />);
  for (const word of [
    "ruler",
    "tray",
    "gate",
    "file",
    "orders",
    "scope",
    "instruments",
    "tape",
    "keys",
  ]) {
    expect(screen.getByText(word)).toBeInTheDocument();
  }
});

it("never renders the day report itself, even when a step report exists", () => {
  useSandbox.getState().stepPrimary();
  render(<CommandShell {...slots} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
});

it("keeps the file before the order bank and the browsing rail in DOM order", () => {
  // Decision-first: the rail is drawn to the right at board width but reached
  // last, because the page is the work and the rail browses.
  render(<CommandShell {...slots} />);
  expect(follows(zone("file"), zone("orders"))).toBe(true);
  expect(follows(zone("orders"), zone("rail"))).toBe(true);
});

it("puts the tray beside the ruler in the year band", () => {
  render(<CommandShell {...slots} />);
  const band = zone("band");
  expect(band).toContainElement(screen.getByText("ruler"));
  expect(band).toContainElement(screen.getByText("tray"));
});

it("keeps one instrument rail as a landmark", () => {
  render(<CommandShell {...slots} />);
  expect(screen.getByRole("complementary", { name: /instrument rail/i })).toBeInTheDocument();
  expect(screen.getByRole("complementary", { name: /aging tray/i })).toBeInTheDocument();
});

it("gives the map the whole middle area when focused", () => {
  render(<CommandShell {...slots} focused />);
  expect(screen.getByText("scope")).toBeInTheDocument();
  expect(screen.queryByText("file")).not.toBeInTheDocument();
  expect(screen.queryByText("tray")).not.toBeInTheDocument();
  expect(screen.queryByText("rail")).not.toBeInTheDocument();
  expect(screen.getByText("keys")).toBeInTheDocument();
});
