import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";
import { WatchInstrument } from "@/components/period/WatchInstrument";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => useSandbox.getState().start(PRESETS.canon));

it("shows both goals only; condition and Rt live in the situation field", () => {
  render(<WatchInstrument />);
  expect(screen.getByLabelText("Watch instrument")).toBeInTheDocument();
  expect(screen.getByText(/public safety/i)).toBeInTheDocument();
  expect(screen.getByText(/stop the spread/i)).toBeInTheDocument();
  expect(screen.queryByText("Rt")).toBeNull();
  // One grade word per goal: the dock always says how each stands.
  expect(screen.getAllByText(/^(HELD|PRESSED|FAILING)$/)).toHaveLength(2);
});
