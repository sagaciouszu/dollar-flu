import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { BRIEFING_SEEN_KEY } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.setState({ briefingOpen: false });
  localStorage.removeItem(BRIEFING_SEEN_KEY);
});

it("briefs how to play: the work, the pressures, the clock and what stays", () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  expect(screen.getByRole("heading", { name: /field briefing/i })).toBeInTheDocument();
  expect(screen.getByText(/you read what the day sends/i)).toBeInTheDocument();
  expect(screen.getByText(/issue one, or hold/i)).toBeInTheDocument();
  expect(screen.getByText(/space moves the day on/i)).toBeInTheDocument();
  expect(screen.getByText(/a surge adds beds/i)).toBeInTheDocument();
  expect(screen.getByText(/can't be undone/i)).toBeInTheDocument();
  expect(screen.getByText(/dark zone seals/i)).toBeInTheDocument();
  expect(screen.queryByText(/nothing moves until you do/i)).not.toBeInTheDocument();
});

it("closes from its footer action", async () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  await userEvent.click(screen.getByRole("button", { name: /close briefing/i }));
  expect(useSandbox.getState().briefingOpen).toBe(false);
});

it("shows the whole wall on the first read", () => {
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  expect(screen.queryByRole("tablist")).toBeNull();
  for (const name of [
    /your post/i,
    /the work/i,
    /the three pressures/i,
    /the money/i,
    /your objectives/i,
    /the clock/i,
    /the shift ends/i,
    /what stays/i,
  ]) {
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  }
});

it("tabs a re-opened briefing, one section at a time", async () => {
  localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  useSandbox.setState({ briefingOpen: true });
  render(<BriefingDialog />);
  expect(screen.getByRole("tablist")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "POST" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByText(/you read what the day sends/i)).toBeInTheDocument();
  expect(screen.queryByText(/issue one, or hold/i)).toBeNull();
  await userEvent.click(screen.getByRole("tab", { name: "WORK" }));
  expect(screen.getByText(/issue one, or hold/i)).toBeInTheDocument();
  expect(screen.queryByText(/you read what the day sends/i)).toBeNull();
});
