import { render, screen } from "@testing-library/react";
import { CommandShell, type CommandShellProps } from "@/components/command/CommandShell";
import { useSandbox } from "@/store/sandbox";

const slots: CommandShellProps = {
  bar: <div>bar</div>,
  bay: <div>bay</div>,
  tray: <div>tray</div>,
  scope: <div>scope</div>,
  tape: <div>tape</div>,
  rail: <div>rail</div>,
  keys: <div>keys</div>,
};

const zone = (name: string): Element | null => document.querySelector(`[data-zone="${name}"]`);

const follows = (first: Element | null, second: Element | null): boolean =>
  first !== null &&
  second !== null &&
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

it("keeps every zone mounted when not focused", () => {
  render(<CommandShell {...slots} />);
  expect(screen.getByText("bay")).toBeInTheDocument();
  expect(screen.getByText("tray")).toBeInTheDocument();
  expect(screen.getByText("scope")).toBeInTheDocument();
  expect(screen.getByText("tape")).toBeInTheDocument();
  expect(screen.getByText("rail")).toBeInTheDocument();
  expect(screen.getByText("keys")).toBeInTheDocument();
});

it("never renders the day report itself, even when a step report exists", () => {
  useSandbox.getState().stepPrimary();
  render(<CommandShell {...slots} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
});

it("keeps the decision bay before the body and the browsing rail in DOM order", () => {
  // Ruled decision-first: the rail is drawn to the left at board width but is
  // reached last, because the page is the work and the rail browses.
  render(<CommandShell {...slots} />);
  expect(follows(zone("bay"), zone("centre"))).toBe(true);
  expect(follows(zone("centre"), zone("rail"))).toBe(true);
});

it("puts the tray, the scope and the tape in the body column", () => {
  render(<CommandShell {...slots} />);
  const centre = zone("centre");
  expect(centre).toContainElement(screen.getByText("tray"));
  expect(centre).toContainElement(screen.getByText("scope"));
  expect(centre).toContainElement(screen.getByText("tape"));
});

it("keeps one instrument rail as a landmark", () => {
  render(<CommandShell {...slots} />);
  expect(screen.getByRole("complementary", { name: /instrument rail/i })).toBeInTheDocument();
});

it("gives the map the whole middle area when focused", () => {
  render(<CommandShell {...slots} focused />);
  expect(screen.getByText("scope")).toBeInTheDocument();
  expect(screen.queryByText("bay")).not.toBeInTheDocument();
  expect(screen.queryByText("tray")).not.toBeInTheDocument();
  expect(screen.queryByText("rail")).not.toBeInTheDocument();
  expect(screen.getByText("keys")).toBeInTheDocument();
});
