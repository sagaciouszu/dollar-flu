import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { YearRuler } from "@/components/command/YearRuler";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { type Resolution, type SandboxState, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const event = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "e1",
  day: 1,
  hour: 4,
  level: 2,
  title: "Index cluster",
  body: "",
  severity: "info",
  ...over,
});

const order = (eventId: string, day: number): Resolution => ({
  kind: "order" as const,
  key: `order-${eventId}`,
  directiveId: "surge-beds",
  day,
  level: 2 as const,
  label: "Surge the wards",
  eventId,
  trustTarget: "government" as const,
});

const reset = (over: Partial<SandboxState> = {}) => {
  useSandbox.getState().start(PRESETS.canon);
  useWatch.setState({
    hour: 0,
    span: 45,
    windowStart: null,
    view: { kind: "file" },
    reportDay: null,
    walkLines: [],
  });
  useSandbox.setState({
    events: [],
    resolutions: [],
    threads: EMPTY_THREADS,
    dossierEvent: null,
    focusedEvent: null,
    day: 0,
    level: 2,
    playing: false,
    ...over,
  });
};

const pipOf = (kind: string): HTMLElement => {
  const found = screen.getAllByTestId("ruler-pip").find((pip) => pip.dataset.kind === kind);
  if (!found) throw new Error(`no ${kind} pip`);
  return found;
};

beforeEach(() => reset());

it("jumps to an act's start from the act word", async () => {
  reset({
    events: [event({ id: "a0", day: 2, act: 0 }), event({ id: "a1", day: 5, act: 1 })],
    day: 3,
  });
  render(<YearRuler />);
  const acts = screen.getAllByTestId("ruler-act");
  expect(acts).toHaveLength(2);
  expect(acts[0]).toHaveAttribute("title", expect.stringContaining("JUMP TO"));
  await userEvent.click(acts[0]);
  expect(useSandbox.getState().day).toBe(0);
  expect(screen.getByTestId("ruler-readout")).toHaveTextContent(/ACT 1/);
});

it("jumps to an act's start from the overview band", async () => {
  reset({
    events: [event({ id: "a0", day: 2, act: 0 }), event({ id: "a1", day: 5, act: 1 })],
    day: 3,
  });
  render(<YearRuler />);
  const bands = screen.getAllByTestId("overview-act");
  expect(bands).toHaveLength(2);
  await userEvent.click(bands[0]);
  expect(useSandbox.getState().day).toBe(0);
});

it("opens the file at an event pip's hour", async () => {
  reset({ events: [event({ day: 0 })], day: 3 });
  render(<YearRuler />);
  const pip = pipOf("event");
  expect(pip).toHaveAttribute("aria-label", expect.stringContaining("Index cluster"));
  await userEvent.click(pip);
  expect(useSandbox.getState().dossierEvent).toBe("e1");
  expect(screen.getByTestId("ruler-readout")).toHaveTextContent(/FILE/);
});

it("shows the decision behind an echo when its pip is clicked", async () => {
  reset({
    events: [event({ id: "source", day: 1 })],
    resolutions: [order("source", 1)],
    threads: {
      ...EMPTY_THREADS,
      flags: [
        { id: "flag", label: "Ward relief", day: 1, expiresDay: null, sourceEventId: "source" },
      ],
      scheduled: [
        {
          id: "echo-a",
          dueDay: 2,
          flagId: "flag",
          title: "The ward writes back",
          body: "",
          severity: "info",
          level: 2,
        },
      ],
    },
    day: 3,
  });
  render(<YearRuler />);
  const echo = pipOf("echo");
  expect(echo).toHaveAttribute("aria-label", expect.stringContaining("ECHO"));
  await userEvent.click(echo);
  expect(useSandbox.getState().dossierEvent).toBe("source");
  expect(screen.getByTestId("ruler-readout")).toHaveTextContent(/ECHO/);
});

it("opens a slip's file from its response-window mark", async () => {
  reset({ events: [event({ deadlineDays: 3 })], day: 3 });
  render(<YearRuler />);
  const marks = screen.getAllByTestId("ruler-window");
  expect(marks.length).toBeGreaterThan(0);
  expect(marks[0]).toHaveAttribute("aria-label", expect.stringContaining("Response window"));
  await userEvent.click(marks[0]);
  expect(useSandbox.getState().dossierEvent).toBe("e1");
});

it("opens the decision that made a promise from its diamond", async () => {
  reset({
    events: [event({ id: "source", day: 1 })],
    threads: {
      ...EMPTY_THREADS,
      flags: [
        { id: "flag", label: "Ward relief", day: 1, expiresDay: null, sourceEventId: "source" },
      ],
      scheduled: [
        {
          id: "p1",
          dueDay: 5,
          flagId: "flag",
          title: "SEALED FUTURE TITLE",
          body: "",
          severity: "info",
          level: 2,
        },
      ],
    },
    day: 2,
  });
  render(<YearRuler />);
  const diamond = screen.getByTestId("overview-promise");
  expect(diamond).toHaveAttribute("title", expect.stringContaining("PROMISE DUE"));
  await userEvent.click(diamond);
  expect(useSandbox.getState().dossierEvent).toBe("source");
  expect(screen.getByTestId("ruler-readout")).toHaveTextContent(/PROMISE DUE/);
});

it("keeps a future promise opaque while still explaining its mark", () => {
  reset({
    events: [event({ id: "source", day: 1 })],
    threads: {
      ...EMPTY_THREADS,
      flags: [
        { id: "flag", label: "Ward relief", day: 1, expiresDay: null, sourceEventId: "source" },
      ],
      scheduled: [
        {
          id: "p1",
          dueDay: 5,
          flagId: "flag",
          title: "SEALED FUTURE TITLE",
          body: "SEALED FUTURE BODY",
          severity: "info",
          level: 2,
        },
      ],
    },
    day: 2,
  });
  render(<YearRuler />);
  expect(screen.getByTestId("overview-promise")).toHaveAttribute(
    "title",
    expect.stringContaining("OPENS THE DECISION"),
  );
  expect(screen.queryByText("SEALED FUTURE TITLE")).toBeNull();
  const labels = [...document.querySelectorAll("[title], [aria-label]")]
    .map((el) => `${el.getAttribute("title") ?? ""} ${el.getAttribute("aria-label") ?? ""}`)
    .join(" ");
  expect(labels).not.toContain("SEALED FUTURE");
});

it("explains the curve, the threads and the scheduled marks in the key", () => {
  reset({ events: [event()], day: 3 });
  render(<YearRuler />);
  expect(screen.getByText("Active cases across the year, log scale")).toBeInTheDocument();
  expect(screen.getByText("CURVE IS ACTIVE CASES")).toBeInTheDocument();
  expect(screen.getByText("PIP OPENS ITS FILE")).toBeInTheDocument();
  expect(screen.getByText("SCHEDULED STAYS SEALED")).toBeInTheDocument();
  const scheduled = screen.queryAllByTestId("ruler-scheduled");
  for (const mark of scheduled) {
    expect(mark).toHaveAttribute(
      "title",
      expect.stringMatching(/^D\d+ · SCHEDULED · AWAITING SWEEP$/),
    );
  }
});
