import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { InterruptSettings } from "@/components/sandbox/ControlsDialog";
import { loadInterruptBudget, saveInterruptBudget } from "@/lib/settings";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  window.localStorage.clear();
});
it("persists an interruption toggle", async () => {
  render(<InterruptSettings />);
  const money = screen.getByRole("group", { name: /money/i });
  await userEvent.click(within(money).getByRole("button", { name: "On" }));
  expect(loadInterruptBudget().money).toBe(true);
});

it("reads the saved budget into the rows", () => {
  saveInterruptBudget({ ...DEFAULT_INTERRUPT_BUDGET, travel: true });
  render(<InterruptSettings />);
  const travel = screen.getByRole("group", { name: /travel/i });
  expect(within(travel).getByRole("button", { name: "On" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("locks collapse on with the reason", () => {
  render(<InterruptSettings />);
  expect(
    screen.getByText("Always interrupts. A collapse cannot wait in the queue."),
  ).toBeInTheDocument();
  const collapse = screen.getByRole("group", { name: /collapse/i });
  expect(within(collapse).getByRole("button", { name: "On" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(within(collapse).getByRole("button", { name: "Off" })).toBeDisabled();
});

it("toggles auto-pause from the settings", async () => {
  render(<InterruptSettings />);
  const autoPause = screen.getByRole("group", { name: /auto-pause/i });
  await userEvent.click(within(autoPause).getByRole("button", { name: "Off" }));
  expect(useSandbox.getState().autoPause).toBe(false);
});
