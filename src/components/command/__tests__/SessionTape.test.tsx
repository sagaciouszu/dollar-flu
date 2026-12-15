import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { SessionTape } from "@/components/command/SessionTape";
import { EMPTY_THREADS, type ThreadState } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { type OrderResolution, useSandbox } from "@/store/sandbox";

const arrival = (id: string, day: number, title = id): EventRecord => ({
  id,
  day,
  level: 2,
  title,
  body: "",
  severity: "info",
});

const order = (eventId: string, day: number, label: string): OrderResolution => ({
  kind: "order",
  key: `${eventId}-${day}`,
  directiveId: "surge-beds",
  day,
  level: 2,
  label,
  eventId,
  trustTarget: "government",
});

const threadState = (overrides: Partial<ThreadState>): ThreadState => ({
  ...EMPTY_THREADS,
  ...overrides,
});

const flag = {
  id: "flag-bed",
  label: "Bed surge",
  day: 1,
  expiresDay: null,
  sourceEventId: "arrival-1",
};

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.getState().engine.runTo(6);
  useSandbox.setState({
    day: 6,
    events: [],
    resolutions: [],
    threads: EMPTY_THREADS,
    dossierEvent: null,
    focusedEvent: null,
    arrivalQueue: [],
    playing: false,
  });
});

it("marks one pip per event, decision and echo, in day order", () => {
  useSandbox.setState({
    events: [arrival("arrival-3", 3, "Sweep filed"), arrival("arrival-1", 1, "Arrival")],
    resolutions: [order("arrival-1", 1, "Bed surge")],
    threads: threadState({
      flags: [flag],
      scheduled: [
        {
          id: "follow-bed",
          dueDay: 5,
          flagId: flag.id,
          title: "Ward relief",
          body: "The ward has beds again.",
          severity: "info",
          level: 2,
        },
      ],
    }),
  });
  render(<SessionTape />);
  const pips = screen.getAllByTestId("tape-pip");
  expect(pips.map((pip) => pip.getAttribute("data-kind"))).toEqual([
    "event",
    "decision",
    "event",
    "echo",
  ]);
  expect(pips.map((pip) => pip.getAttribute("data-day"))).toEqual(["1", "1", "3", "5"]);
  expect(pips.map((pip) => pip.querySelector("[data-shape]")?.getAttribute("data-shape"))).toEqual([
    "event",
    "decision",
    "event",
    "echo",
  ]);
});

it("arcs every echo back to the decision that opened it", () => {
  useSandbox.setState({
    events: [arrival("arrival-1", 1, "Arrival")],
    resolutions: [order("arrival-1", 1, "Bed surge")],
    threads: threadState({
      flags: [flag],
      scheduled: [
        {
          id: "follow-bed",
          dueDay: 5,
          flagId: flag.id,
          title: "Ward relief",
          body: "The ward has beds again.",
          severity: "info",
          level: 2,
        },
      ],
      closures: [
        { id: "closed-queens", title: "Queens surge", flagId: flag.id, day: 4, cause: "Curfew" },
      ],
    }),
  });
  render(<SessionTape />);
  const decision = screen
    .getAllByTestId("tape-pip")
    .find((pip) => pip.getAttribute("data-kind") === "decision");
  expect(decision).toBeDefined();
  const arcs = screen.getAllByTestId("tape-arc");
  expect(arcs).toHaveLength(2);
  for (const arc of arcs) {
    expect(arc.getAttribute("data-to")).toBe(decision?.getAttribute("data-pip"));
    expect(arc.getAttribute("data-to-day")).toBe("1");
  }
  expect(arcs.map((arc) => arc.getAttribute("data-from-day"))).toEqual(["4", "5"]);
  expect(arcs.find((arc) => arc.getAttribute("data-precluded") === "true")).toBeDefined();
});

it("opens a past mark's file and parks the read head on it", () => {
  useSandbox.setState({ events: [arrival("arrival-1", 1, "Arrival")] });
  render(<SessionTape />);
  fireEvent.click(screen.getAllByTestId("tape-pip")[0]);
  expect(useSandbox.getState().dossierEvent).toBe("arrival-1");
  expect(screen.getByTestId("tape-head").getAttribute("data-word")).toBe("READ");
  expect(screen.getAllByTestId("tape-pip")[0].getAttribute("aria-current")).toBe("true");
});

it("answers queued for a future mark instead of opening it", () => {
  useSandbox.setState({ events: [arrival("arrival-9", 9, "Morgue intake")] });
  render(<SessionTape />);
  const pip = screen.getAllByTestId("tape-pip")[0];
  expect(pip.getAttribute("data-state")).toBe("future");
  expect(pip.getAttribute("aria-label")).toMatch(/queued, awaiting sweep/i);
  fireEvent.click(pip);
  expect(useSandbox.getState().dossierEvent).toBeNull();
  expect(screen.getByTestId("tape-readout")).toHaveTextContent(/queued.*awaiting sweep/i);
  expect(screen.getByTestId("tape-horizon")).toBeInTheDocument();
});

it("strikes a precluded echo", () => {
  useSandbox.setState({
    threads: threadState({
      flags: [flag],
      closures: [
        { id: "closed-queens", title: "Queens surge", flagId: flag.id, day: 4, cause: "Curfew" },
      ],
    }),
  });
  render(<SessionTape />);
  const struck = screen
    .getAllByTestId("tape-pip")
    .find((pip) => pip.getAttribute("data-precluded") === "true");
  expect(struck).toBeDefined();
  expect(struck?.querySelector("[data-strike]")).not.toBeNull();
  expect(struck?.getAttribute("aria-label")).toMatch(/precluded/i);
});

it("collapses to one line at 320: head, next, queue, horizon and open echoes", () => {
  render(<SessionTape />);
  const line = screen.getByTestId("tape-line");
  expect(line).toHaveClass("sm:hidden");
  expect(screen.getByTestId("tape-ruler")).toHaveClass("hidden");
  expect(within(line).getAllByRole("button")).toHaveLength(5);
  expect(line).toHaveTextContent(/head/i);
  expect(line).toHaveTextContent(/next/i);
  expect(line).toHaveTextContent(/queue/i);
  expect(line).toHaveTextContent(/horizon/i);
  expect(line).toHaveTextContent(/echo/i);
});

it("carries the arrival queue: pending count and the next transmission", () => {
  useSandbox.setState({
    arrivalQueue: [arrival("q1", 7, "Morgue intake"), arrival("q2", 8, "Elmhurst surge")],
  });
  render(<SessionTape />);
  const queue = screen.getByTestId("tape-queue");
  expect(queue).toHaveTextContent(/2 PENDING/i);
  expect(queue).toHaveTextContent("Morgue intake");
  expect(queue).toHaveTextContent("D7");
  fireEvent.click(within(queue).getByRole("button", { name: /open/i }));
  expect(useSandbox.getState().dossierEvent).toBe("q1");
  expect(useSandbox.getState().arrivalQueue.map((entry) => entry.id)).toEqual(["q2"]);
});

it("renders the day ledger at board width with the read head marked", () => {
  useSandbox.setState({ events: [arrival("arrival-1", 1, "Arrival")], dossierEvent: "arrival-1" });
  render(<SessionTape />);
  const ledger = screen.getByTestId("tape-ledger");
  expect(ledger).toHaveClass("hidden", "board:flex");
  const row = within(ledger).getByRole("button", { name: /D001/ });
  expect(row).toHaveAttribute("aria-current", "true");
});

it("moves along the tape with the arrow keys and opens on Enter", async () => {
  const user = userEvent.setup();
  useSandbox.setState({
    events: [arrival("arrival-1", 1), arrival("arrival-3", 3), arrival("arrival-4", 4)],
  });
  render(<SessionTape />);
  const pips = screen.getAllByTestId("tape-pip");
  pips[0].focus();
  fireEvent.keyDown(pips[0], { key: "ArrowRight" });
  expect(document.activeElement).toBe(pips[1]);
  fireEvent.keyDown(pips[1], { key: "End" });
  expect(document.activeElement).toBe(pips[2]);
  fireEvent.keyDown(pips[2], { key: "ArrowLeft" });
  expect(document.activeElement).toBe(pips[1]);
  await user.keyboard("{Enter}");
  expect(useSandbox.getState().dossierEvent).toBe("arrival-3");
});
