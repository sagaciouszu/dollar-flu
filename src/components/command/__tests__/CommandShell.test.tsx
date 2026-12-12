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
