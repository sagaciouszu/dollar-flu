import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { HourGate } from "@/components/command/HourGate";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const transmission: EventRecord = {
  id: "gate-event",
  day: 0,
  hour: 12,
  level: 2,
  title: "ER overwhelmed",
  body: "",
  severity: "danger",
  actions: ["surge-beds"],
};

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    playing: false,
    day: 0,
    level: 2,
    runEnd: null,
    events: [transmission],
    dossierEvent: null,
    resolutions: [],
    openedEvents: new Set(),
    threads: { ...useSandbox.getState().threads, scheduled: [], promises: [], returns: [] },
  });
  useWatch.setState({
    hour: 0,
    span: 45,
    windowStart: null,
    view: { kind: "file" },
    reportDay: null,
    walkLines: [],
  });
});

it("walks to the next transmission and shuts the gate until it is issued", async () => {
  render(<HourGate />);
  const gate = screen.getByRole("button", { name: /next beat/i });
  await userEvent.click(gate);
  expect(useSandbox.getState().dossierEvent).toBe("gate-event");
  const blocked = screen.getByRole("button", { name: /issue to close/i });
  expect(blocked).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent(/OPEN TRANSMISSION/);
  await userEvent.click(blocked);
  expect(useSandbox.getState().dossierEvent).toBe("gate-event");
});

it("holds autoplay before walking", async () => {
  useSandbox.setState({ playing: true, autoPause: false });
  render(<HourGate />);
  await userEvent.click(screen.getByRole("button", { name: /next beat/i }));
  expect(useSandbox.getState().playing).toBe(false);
});

it("files the day report at midnight and resumes from it", async () => {
  useSandbox.setState({
    events: [{ ...transmission, hour: 0 }],
    openedEvents: new Set(["gate-event"]),
  });
  render(<HourGate />);
  await userEvent.click(screen.getByRole("button", { name: /close day/i }));
  expect(useWatch.getState().reportDay).toBe(0);
  expect(screen.getByRole("button", { name: /resume the watch/i })).toBeInTheDocument();
  await act(async () => {
    await userEvent.click(screen.getByRole("button", { name: /resume the watch/i }));
  });
  expect(useWatch.getState().reportDay).toBeNull();
});
