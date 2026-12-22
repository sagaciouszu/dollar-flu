import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import App from "@/App";
import { DayBeat } from "@/components/command/DayReport";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const ARRIVAL: EventRecord = {
  id: "arrival-1",
  day: 3,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "",
  severity: "danger",
};

const STEP = {
  day: 3,
  hour: 9,
  active: 120,
  activeDelta: 12,
  hospitalized: 8,
  hospitalizedDelta: 2,
  deaths: 1,
  deathsDelta: 1,
  newEvents: 1,
};

function setReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: matches && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    held: false,
    autoAdvance: true,
    lastStep: null,
    lastCallout: null,
    lastArrivalKey: null,
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, "matchMedia");
});

it("resolves exactly one day after an order and names the order in the beat", () => {
  const before = useSandbox.getState().day;
  act(() => {
    useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  });
  expect(useSandbox.getState().day).toBe(before + 1);
  expect(useSandbox.getState().lastStep?.cause).toEqual({
    kind: "order",
    label: "Shut the schools and universities",
  });
  render(<DayBeat />);
  expect(screen.getByText(new RegExp(`D${before + 1} \\d{2}:\\d{2}`))).toBeInTheDocument();
  expect(screen.getByText("ORDER")).toBeInTheDocument();
  expect(screen.getByText("Shut the schools and universities")).toBeInTheDocument();
});

it("resolves one day after a hold and says it was held", () => {
  act(() => {
    useSandbox.getState().holdEvent("e1");
  });
  expect(useSandbox.getState().day).toBe(1);
  expect(useSandbox.getState().lastStep?.cause).toEqual({ kind: "hold", label: "HELD" });
  render(<DayBeat />);
  expect(screen.getByText("HELD")).toBeInTheDocument();
});

it("counts a pending return only while it can still arrive", () => {
  useSandbox.setState({
    lastStep: STEP,
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "open",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "Open return",
          body: "",
          severity: "info",
          level: 2,
        },
        {
          id: "closed",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "Closed return",
          body: "",
          severity: "info",
          level: 2,
          requiresFlag: "not-in-force",
        },
      ],
    },
  });
  render(<DayBeat />);
  expect(screen.getByText("PENDING 1")).toBeInTheDocument();
});

it("does not step or open the beat while the clock is held", () => {
  act(() => {
    useSandbox.getState().hold();
  });
  act(() => {
    useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  });
  expect(useSandbox.getState().day).toBe(0);
  expect(useSandbox.getState().lastStep).toBeNull();
  render(<DayBeat />);
  expect(screen.queryByLabelText("Day resolution")).not.toBeInTheDocument();
});

it("resolves one decision once: a second order on the same event never steps again", () => {
  act(() => {
    useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  });
  const after = useSandbox.getState().day;
  act(() => {
    useSandbox.getState().issueDirective("mask-up", { eventId: "e1", level: 2 });
  });
  expect(useSandbox.getState().day).toBe(after);
});

it("announces the beat once, in order: arrival, callout, report", () => {
  useSandbox.setState({
    events: [...useSandbox.getState().events, ARRIVAL],
    lastArrivalKey: ARRIVAL.id,
    lastCallout: { day: 3, text: "Condition strained.", tone: "warning" },
    lastStep: STEP,
  });
  render(<DayBeat />);
  expect(screen.getAllByRole("status")).toHaveLength(1);
  const live = screen.getByRole("status");
  expect(live).toHaveTextContent(/ER overwhelmed/i);
  const callout = screen.getByText("Condition strained.");
  const report = screen.getByLabelText("Day resolution");
  expect(live.compareDocumentPosition(callout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(callout.compareDocumentPosition(report) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("sequences the beat with motion when motion is allowed", () => {
  setReducedMotion(false);
  useSandbox.setState({
    lastCallout: { day: 3, text: "Condition strained.", tone: "warning" },
    lastStep: STEP,
  });
  render(<DayBeat />);
  expect(document.querySelector(".beat-callout")).not.toBeNull();
  expect(document.querySelector(".beat-report")).not.toBeNull();
});

it("renders the beat as an instant update under reduced motion", () => {
  setReducedMotion(true);
  act(() => {
    useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  });
  useSandbox.setState({
    lastCallout: { day: 1, text: "Condition strained.", tone: "warning" },
  });
  render(<DayBeat />);
  expect(screen.getByLabelText("Day resolution")).toBeInTheDocument();
  expect(screen.getByText("Condition strained.")).toBeInTheDocument();
  expect(document.querySelector(".beat-callout")).toBeNull();
  expect(document.querySelector(".beat-report")).toBeNull();
  expect(document.querySelector("[class*='kit-anim']")).toBeNull();
});

it("drops the day sweep under reduced motion", () => {
  setReducedMotion(true);
  render(<App />);
  expect(document.querySelector(".day-sweep")).toBeNull();
});

it("keeps controls out of the live region", () => {
  useSandbox.setState({
    lastStep: STEP,
    lastCallout: { day: 3, text: "Condition strained.", tone: "warning" },
    events: [
      ...useSandbox.getState().events,
      {
        id: "a1",
        day: 3,
        level: 2,
        title: "A transmission",
        body: "Body.",
        severity: "warning",
      },
    ],
    lastArrivalKey: "a1",
  });
  render(<DayBeat />);
  const live = document.querySelector('[role="status"]');
  expect(live).not.toBeNull();
  expect(live?.querySelector("button")).toBeNull();
  expect(live?.textContent).toMatch(/a transmission/i);
  expect(live?.textContent).toMatch(/resolved/i);
});

it("restarts the day sweep on a new day", () => {
  setReducedMotion(false);
  render(<App />);
  const before = document.querySelector(".day-sweep");
  expect(before).not.toBeNull();
  act(() => useSandbox.getState().stepOnce());
  expect(document.querySelector(".day-sweep")).not.toBe(before);
});
