import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.setState({ briefingOpen: false });
});

it("briefs how to play: the work, the pressures, the clock and what stays", () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  expect(screen.getByRole("heading", { name: /field briefing/i })).toBeInTheDocument();
  expect(screen.getByText(/read what the day sends/i)).toBeInTheDocument();
  expect(screen.getByText(/issue one, or hold/i)).toBeInTheDocument();
  expect(screen.getByText(/space advances the day while a decision is open/i)).toBeInTheDocument();
  expect(screen.getByText(/a surge adds beds/i)).toBeInTheDocument();
  expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument();
  expect(screen.getByText(/dark zone seals/i)).toBeInTheDocument();
  expect(screen.queryByText(/nothing moves until you do/i)).not.toBeInTheDocument();
});

it("closes from its footer action", async () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  await userEvent.click(screen.getByRole("button", { name: /close briefing/i }));
  expect(useSandbox.getState().briefingOpen).toBe(false);
});
