import { render, screen, waitFor } from "@testing-library/react";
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

it("steps the day from the primary control", async () => {
  render(<CommandBar />);
  const before = screen.getByTestId("clock-day").textContent;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(screen.getByTestId("clock-day").textContent).not.toBe(before);
});

it("holds autoplay when the primary control advances the day", async () => {
  useSandbox.getState().start(PRESETS.canon);
  // Auto-pause is covered in the store tests; off here, only the step control
  // itself can stop the clock.
  useSandbox.setState({ playing: true, autoPause: false });
  render(<CommandBar />);
  const before = useSandbox.getState().day;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(useSandbox.getState().playing).toBe(false);
  expect(useSandbox.getState().day).toBe(before + 1);
  useSandbox.setState({ autoPause: true });
});

it("shows the date, day and speed controls", () => {
  render(<CommandBar />);
  expect(screen.getByTestId("clock-day")).toHaveTextContent(/DAY/i);
  expect(screen.getByRole("group", { name: /speed/i })).toBeInTheDocument();
});

it("holds the speed controls until autoplay is on", async () => {
  useSandbox.getState().advanceDays(8);
  render(<CommandBar />);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: /play autoplay/i }));
  expect(useSandbox.getState().playing).toBe(true);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeEnabled();
});

it("opens the archive and keeps the run menu wired", async () => {
  render(<CommandBar />);
  await userEvent.click(screen.getByRole("button", { name: /^archive$/i }));
  expect(useSandbox.getState().archiveOpen).toBe(true);
  const trigger = screen.getByRole("button", { name: /run menu/i });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: /about the model/i })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: /debug log/i })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: /compare scenarios/i })).toBeInTheDocument();
});

it("reopens the verdict from the run menu after the run ends", async () => {
  useSandbox.setState({ runEnd: "horizon", verdictOpen: false });
  render(<CommandBar />);
  const trigger = screen.getByRole("button", { name: /run menu/i });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(screen.getByRole("menuitem", { name: /run verdict/i }));
  await waitFor(() => expect(useSandbox.getState().verdictOpen).toBe(true));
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
        precluded: [],
        closures: [],
        promises: [],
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
