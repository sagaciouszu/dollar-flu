import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { CommandBar } from "@/components/command/CommandBar";
import { INTERRUPT_BUDGET_KEY } from "@/lib/settings";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.setState({
    playing: false,
    day: 0,
    speed: 4,
    level: 2,
    archiveOpen: false,
    runEnd: null,
    verdictOpen: false,
  });
});

it("keeps the advance in the hour gate and offers rewind when the run ends", () => {
  useSandbox.getState().start(PRESETS.canon);
  render(<CommandBar />);
  // The gate owns advancing now; the bar's primary control is the rewind.
  expect(screen.queryByRole("button", { name: /advance day/i })).not.toBeInTheDocument();
  act(() => useSandbox.setState({ runEnd: "horizon" }));
  expect(screen.getByRole("button", { name: /rewind the run/i })).toHaveTextContent(/REWIND/);
  useSandbox.setState({ runEnd: null });
});

it("shows the day and the speed control", () => {
  render(<CommandBar />);
  expect(screen.getByTestId("clock-day")).toHaveTextContent(/^D\d+$/);
  expect(screen.getByRole("button", { name: /speed \d/i })).toBeInTheDocument();
});

it("holds the speed controls until autoplay is on", async () => {
  useSandbox.getState().advanceDays(8);
  render(<CommandBar />);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: /play autoplay/i }));
  expect(useSandbox.getState().playing).toBe(true);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeEnabled();
});

it("leaves the map level to the map chrome", () => {
  render(<CommandBar />);
  expect(screen.queryByRole("tab", { name: "US" })).not.toBeInTheDocument();
});

it("shows the condition chip below lg", () => {
  const { config } = useSandbox.getState();
  useSandbox.setState({
    config: { ...config, trustGovernment: 0.6, trustPublicHealth: 0.6 },
  });
  render(<CommandBar />);
  const chip = screen.getByTestId("condition-chip");
  expect(chip).toHaveTextContent(/STABLE/);
  expect(chip).toHaveAccessibleName(/condition/i);
});
it("jumps to the next horizon when nothing is queued nearby", async () => {
  const silenced = Object.fromEntries(
    Object.keys(DEFAULT_INTERRUPT_BUDGET).map((category) => [category, false]),
  );
  window.localStorage.setItem(INTERRUPT_BUDGET_KEY, JSON.stringify(silenced));
  try {
    useSandbox.getState().start(PRESETS.canon);
    useSandbox.setState({
      threads: {
        flags: [],
        scheduled: [
          {
            id: "t1",
            dueDay: 3,
            flagId: "f1",
            title: "Follow-up",
            body: "Body",
            severity: "info",
            level: 2,
          },
        ],
        delivered: [],
        closures: [],
        promises: [],
        returns: [],
      },
    });
    render(<CommandBar />);
    await userEvent.click(screen.getByRole("button", { name: /jump to next horizon in 3 days/i }));
    expect(useSandbox.getState().day).toBe(3);
  } finally {
    window.localStorage.removeItem(INTERRUPT_BUDGET_KEY);
  }
});

it("does not offer a jump while an arrival is queued", () => {
  useSandbox.getState().start(PRESETS.canon);
  const arrival = useSandbox.getState().events[0];
  useSandbox.setState({ arrivalQueue: [arrival] });
  render(<CommandBar />);
  expect(screen.queryByRole("button", { name: /jump to next horizon/i })).toBeNull();
  useSandbox.setState({ arrivalQueue: [] });
});
