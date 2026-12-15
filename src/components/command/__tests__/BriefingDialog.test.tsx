import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.setState({ briefingOpen: false });
});

it("briefs the loop, the clock and the board as they now are", () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  expect(screen.getByRole("heading", { name: /field briefing/i })).toBeInTheDocument();
  expect(screen.getByText(/auto-advance, on by default/i)).toBeInTheDocument();
  expect(screen.getByText(/space holds the clock/i)).toBeInTheDocument();
  expect(screen.getByText(/a hold is not free/i)).toBeInTheDocument();
  expect(screen.getByText(/dark zone is the permanent cordon/i)).toBeInTheDocument();
  expect(screen.getByText(/adds beds and staff/i)).toBeInTheDocument();
  expect(screen.queryByText(/nothing moves until you do/i)).not.toBeInTheDocument();
});

it("closes from its footer action", async () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  await userEvent.click(screen.getByRole("button", { name: /close briefing/i }));
  expect(useSandbox.getState().briefingOpen).toBe(false);
});
