import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ComparePanel } from "@/components/sandbox/ComparePanel";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { OutbreakPanel } from "@/components/sandbox/OutbreakPanel";
import { AUTO_ADVANCE_KEY, TEXT_SCALE_KEY } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

// The compare panel constructs a real Worker on run; stub it so a test can
// drive message events (including a stale request id) deterministically.
class FakeWorker {
  static last: FakeWorker | null = null;
  listeners = new Map<string, Array<(event: never) => void>>();
  posted: unknown[] = [];

  constructor() {
    FakeWorker.last = this;
  }

  addEventListener(type: string, listener: (event: never) => void) {
    const existing = this.listeners.get(type) ?? [];
    existing.push(listener);
    this.listeners.set(type, existing);
  }

  postMessage(message: unknown) {
    this.posted.push(message);
  }

  terminate() {}

  emit(type: string, event: unknown) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event as never);
    }
  }
}

const originals = {
  updateConfig: useSandbox.getState().updateConfig,
  setParam: useSandbox.getState().setParam,
};

beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  FakeWorker.last = null;
});

afterEach(() => {
  vi.unstubAllGlobals();
  useSandbox.setState({
    updateConfig: originals.updateConfig,
    setParam: originals.setParam,
  });
});

it("renders controls as settings rows", async () => {
  const user = userEvent.setup();
  render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /settings/i }));
  expect(screen.getAllByRole("dialog").length).toBe(1);
  expect(screen.getByText(/adherence decay/i)).toBeInTheDocument();
});

it("groups display, sound and the interruption budget under their own headings", async () => {
  const user = userEvent.setup();
  render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /settings/i }));
  expect(screen.getByText("Display")).toBeInTheDocument();
  expect(screen.getByText("Sound")).toBeInTheDocument();
  expect(screen.getByText("Interruption budget")).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Sound cues" })).toBeInTheDocument();
});

it("states the restart warning once", async () => {
  const user = userEvent.setup();
  render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /settings/i }));
  expect(
    screen.getAllByText(
      /Changing the outbreak parameters, trust or adherence restarts the run from day 0\./,
    ),
  ).toHaveLength(1);
});

it("persists and applies the text scale from the display row", async () => {
  const user = userEvent.setup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-text-scale");
  render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /settings/i }));
  await user.click(screen.getByRole("button", { name: "125%" }));
  expect(document.documentElement.getAttribute("data-text-scale")).toBe("larger");
  expect(window.localStorage.getItem(TEXT_SCALE_KEY)).toBe("larger");
  document.documentElement.removeAttribute("data-text-scale");
});

it("keeps the compare verdict line", () => {
  render(<ComparePanel />);
  expect(screen.getByText(/scenario/i)).toBeInTheDocument();
});

it("commits an outbreak parameter only through the tick slider commit", async () => {
  const setParam = vi.fn();
  useSandbox.setState({ setParam });
  const user = userEvent.setup();
  render(<OutbreakPanel />);
  const slider = screen.getByRole("slider", { name: "R0" });
  const before = Number(slider.getAttribute("aria-valuenow"));
  slider.focus();
  await user.keyboard("{ArrowRight}");
  expect(setParam).toHaveBeenCalledTimes(1);
  expect(setParam.mock.calls[0]?.[0]).toBe("r0");
  expect(Number(setParam.mock.calls[0]?.[1])).toBeCloseTo(before + 0.1, 5);
});

it("shows both compare columns and one verdict after a worker result, ignoring stale replies", async () => {
  const user = userEvent.setup();
  render(<ComparePanel />);
  await user.click(screen.getByRole("button", { name: /run comparison/i }));
  const worker = FakeWorker.last;
  expect(worker).not.toBeNull();
  const posted = worker?.posted[0] as { requestId: number; aId: string; bId: string };
  expect(posted.aId).toBe("no-response");
  expect(posted.bId).toBe("aggressive");

  const result = {
    a: {
      peakHospitalized: 1000,
      deaths: 2000,
      attackRate: 0.4,
      daysToPeak: 100,
      contained: false,
      hospitalizedSeries: [0, 500, 1000],
    },
    b: {
      peakHospitalized: 400,
      deaths: 1000,
      attackRate: 0.3,
      daysToPeak: 120,
      contained: false,
      hospitalizedSeries: [0, 200, 400],
    },
    deltas: { deathsAverted: 1000, peakReduction: 600, attackRateDelta: -0.1 },
  };

  // A reply for a superseded request must not overwrite the panel.
  act(() => {
    worker?.emit("message", { data: { requestId: posted.requestId + 99, result } });
  });
  expect(screen.queryByText(/fewer deaths/i)).toBeNull();

  act(() => {
    worker?.emit("message", { data: { requestId: posted.requestId, result } });
  });
  // One orange verdict line naming the winning scenario and the margin.
  expect(screen.getByText(/scenario b \/\/ 50% fewer deaths/i)).toBeInTheDocument();
  // Both columns carry their summary numbers; the centre rail carries deltas.
  expect(screen.getAllByText(/1K/).length).toBeGreaterThanOrEqual(1);
  expect(screen.getByText(/2K/)).toBeInTheDocument();
  expect(screen.getByText(/−600/)).toBeInTheDocument();
});

it("keeps compare column headings naming the run that produced the shown result after a selector change", async () => {
  const user = userEvent.setup();
  render(<ComparePanel />);
  await user.click(screen.getByRole("button", { name: /run comparison/i }));
  const worker = FakeWorker.last;
  const posted = worker?.posted[0] as { requestId: number; aId: string; bId: string };
  expect(posted.aId).toBe("no-response");
  expect(posted.bId).toBe("aggressive");

  const result = {
    a: {
      peakHospitalized: 1000,
      deaths: 2000,
      attackRate: 0.4,
      daysToPeak: 100,
      contained: false,
      hospitalizedSeries: [0, 500, 1000],
    },
    b: {
      peakHospitalized: 400,
      deaths: 1000,
      attackRate: 0.3,
      daysToPeak: 120,
      contained: false,
      hospitalizedSeries: [0, 200, 400],
    },
    deltas: { deathsAverted: 1000, peakReduction: 600, attackRateDelta: -0.1 },
  };
  act(() => {
    worker?.emit("message", { data: { requestId: posted.requestId, result } });
  });
  expect(screen.getByText(/A · No response/)).toBeInTheDocument();
  expect(screen.getByText(/B · Aggressive response/)).toBeInTheDocument();

  // Changing Run A after the run must not relabel the displayed result:
  // the heading still names the preset that produced the shown numbers.
  await user.click(screen.getByRole("combobox", { name: "Run A" }));
  await user.click(await screen.findByRole("option", { name: "Mild rehearsal" }));

  expect(screen.getByRole("combobox", { name: "Run A" })).toHaveTextContent("Mild rehearsal");
  expect(screen.getByText(/A · No response/)).toBeInTheDocument();
  expect(screen.queryByText(/A · Mild rehearsal/)).toBeNull();
});

it("toggles auto-advance and persists it", async () => {
  useSandbox.setState({ autoAdvance: true });
  const user = userEvent.setup();
  render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /settings/i }));
  const group = screen.getByRole("group", { name: "Auto-advance" });
  await user.click(within(group).getByRole("button", { name: /off/i }));
  expect(useSandbox.getState().autoAdvance).toBe(false);
  expect(window.localStorage.getItem(AUTO_ADVANCE_KEY)).toBe("0");
  useSandbox.setState({ autoAdvance: true });
  window.localStorage.removeItem(AUTO_ADVANCE_KEY);
});

it("returns focus to the controls trigger when the dialog closes", async () => {
  render(<ControlsDialog />);
  const trigger = screen.getByRole("button", { name: "Sandbox settings" });
  await userEvent.click(trigger);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});
