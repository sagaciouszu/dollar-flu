import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { ARRIVAL_BEAT_MS, TransmissionBanner } from "@/components/command/TransmissionBanner";
import type { EventRecord } from "@/sim/types";
import { selectLastArrival, useSandbox } from "@/store/sandbox";

const arrival = (overrides: Partial<EventRecord> = {}): EventRecord => ({
  id: "arrival-1",
  day: 3,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "",
  severity: "danger",
  ...overrides,
});

const setArrival = (event: EventRecord): void => {
  useSandbox.setState({ events: [event], lastArrivalKey: event.id });
};

beforeEach(() => {
  useSandbox.setState({ lastArrivalKey: null, dossierEvent: null });
});

afterEach(() => {
  vi.useRealTimers();
});

it.each([
  ["info", "\u25cf", "INFO"],
  ["warning", "\u25b2", "WARNING"],
  ["danger", "\u25a0", "DANGER"],
  ["success", "\u25cf", "SUCCESS"],
] as const)("stamps a %s arrival with its glyph and word", (severity, glyph, word) => {
  setArrival(arrival({ severity }));
  render(<TransmissionBanner />);
  const beat = screen.getByLabelText("Incoming transmission");
  expect(beat).toHaveTextContent("INCOMING");
  expect(beat).toHaveTextContent(word);
  expect(beat).toHaveTextContent(glyph);
  expect(beat).toHaveTextContent("ER overwhelmed");
});

it("does not linger: the beat clears itself", () => {
  vi.useFakeTimers();
  setArrival(arrival());
  render(<TransmissionBanner />);
  expect(screen.getByLabelText("Incoming transmission")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(ARRIVAL_BEAT_MS));
  expect(screen.queryByLabelText("Incoming transmission")).not.toBeInTheDocument();
  expect(selectLastArrival(useSandbox.getState())).toBeNull();
});

it("holds the beat while focus is inside it", () => {
  vi.useFakeTimers();
  setArrival(arrival());
  render(<TransmissionBanner />);
  const open = screen.getByRole("button", { name: /open/i });
  fireEvent.focus(open);
  act(() => vi.advanceTimersByTime(ARRIVAL_BEAT_MS * 2));
  expect(screen.getByLabelText("Incoming transmission")).toBeInTheDocument();
  fireEvent.blur(open);
  act(() => vi.advanceTimersByTime(ARRIVAL_BEAT_MS));
  expect(screen.queryByLabelText("Incoming transmission")).not.toBeInTheDocument();
});

it("restores focus to the next action when a focused beat is acknowledged", () => {
  setArrival(arrival());
  render(
    <>
      <TransmissionBanner />
      <button type="button" aria-label="Advance day">
        Advance
      </button>
    </>,
  );
  const ack = screen.getByRole("button", { name: /ack/i });
  act(() => ack.focus());
  fireEvent.click(ack);
  expect(screen.queryByLabelText("Incoming transmission")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Advance day" })).toHaveFocus();
});

it("makes the main landmark focusable when it is the fallback", () => {
  setArrival(arrival());
  render(
    <>
      <TransmissionBanner />
      <main id="main" />
    </>,
  );
  const ack = screen.getByRole("button", { name: /ack/i });
  act(() => ack.focus());
  fireEvent.click(ack);
  const main = document.getElementById("main");
  expect(main).toHaveAttribute("tabindex", "-1");
  expect(main).toHaveFocus();
});

it("opens the arrival and clears the beat", () => {
  setArrival(arrival());
  render(<TransmissionBanner />);
  fireEvent.click(screen.getByRole("button", { name: /open/i }));
  expect(useSandbox.getState().dossierEvent).toBe("arrival-1");
  expect(selectLastArrival(useSandbox.getState())).toBeNull();
});
