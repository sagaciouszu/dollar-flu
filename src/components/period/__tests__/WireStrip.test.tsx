import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";
import { WireStrip } from "@/components/period/WireStrip";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => useSandbox.getState().start(PRESETS.canon));

it("shows the day's tally and its wire rows", () => {
  useSandbox.getState().advanceDays(1);
  render(<WireStrip />);
  expect(screen.getByLabelText("Day wire")).toBeInTheDocument();
  expect(screen.getByText(/BEATS/)).toBeInTheDocument();
});

it("shows a zero tally on day 0 instead of nothing", () => {
  // A run opens on its briefing beat, so clear the day to read the zero line.
  useSandbox.setState({ events: [] });
  render(<WireStrip />);
  expect(screen.getByText(/BEATS\s*0/)).toBeInTheDocument();
});
