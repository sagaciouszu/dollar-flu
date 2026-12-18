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

it("rounds a step's deltas to whole people", () => {
  useSandbox.setState({
    lastStep: {
      day: 1,
      hour: 0,
      active: 12.000000000000002,
      activeDelta: 2.0000000000000018,
      hospitalized: 3,
      hospitalizedDelta: 1.0000000000000002,
      deaths: 1,
      deathsDelta: 0.30000000000000004,
      newEvents: 0,
    },
  });
  render(<WireStrip />);
  const line = screen.getByText(/ACTIVE \(NET\)/);
  expect(line.textContent).toContain("+2");
  expect(line.textContent).not.toMatch(/\d\.\d{4,}/);
});

it("shows a zero tally on day 0 instead of nothing", () => {
  // A run opens on its briefing beat, so clear the day to read the zero line.
  useSandbox.setState({ events: [] });
  render(<WireStrip />);
  expect(screen.getByText(/BEATS\s*0/)).toBeInTheDocument();
});
