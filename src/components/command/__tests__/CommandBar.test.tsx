import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { CommandBar } from "@/components/command/CommandBar";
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
  render(<CommandBar />);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: /play autoplay/i }));
  expect(useSandbox.getState().playing).toBe(true);
  expect(screen.getByRole("button", { name: /speed 4/i })).toBeEnabled();
});

it("opens the archive and keeps the run menu wired", async () => {
  render(<CommandBar />);
  await userEvent.click(screen.getByRole("button", { name: /^dossier$/i }));
  expect(useSandbox.getState().archiveOpen).toBe(true);
  const trigger = screen.getByRole("button", { name: /run menu/i });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: /about the model/i })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: /debug log/i })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: /compare runs/i })).toBeInTheDocument();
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
