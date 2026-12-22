import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { ArrivalAnnouncer } from "@/components/period/ArrivalAnnouncer";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const note = (id: string, title: string): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title,
  body: "",
  severity: "info",
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ events: [], lastArrivalKey: null, lastArrivalCount: 0, arrivalQueue: [] });
});

it("announces one new arrival once, and nothing when the queue is empty", () => {
  const { rerender } = render(<ArrivalAnnouncer />);
  expect(screen.getByRole("status")).toHaveTextContent("");
  useSandbox.setState({ events: [note("a", "Triage note")], lastArrivalKey: "a" });
  rerender(<ArrivalAnnouncer />);
  expect(screen.getByRole("status")).toHaveTextContent("New file: Triage note, D2.");
  // The next arrival reuses the one region: two polite regions for one beat
  // would double-announce.
  useSandbox.setState({
    events: [note("a", "Triage note"), note("b", "Second note")],
    lastArrivalKey: "b",
  });
  rerender(<ArrivalAnnouncer />);
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(screen.getByRole("status")).toHaveTextContent("New file: Second note, D2.");
});

it("announces a batch once, and keeps the count while the queue is read", () => {
  const { rerender } = render(<ArrivalAnnouncer />);
  useSandbox.setState({
    events: [note("a", "Triage note"), note("b", "Second note")],
    lastArrivalKey: "b",
    lastArrivalCount: 2,
    arrivalQueue: [note("a", "Triage note"), note("b", "Second note")],
  });
  rerender(<ArrivalAnnouncer />);
  expect(screen.getByRole("status")).toHaveTextContent("2 new files. Newest: Second note, D2.");
  // Reading one dequeues it: nothing new arrived, so the announcement holds.
  useSandbox.setState({ arrivalQueue: [note("b", "Second note")] });
  rerender(<ArrivalAnnouncer />);
  expect(screen.getByRole("status")).toHaveTextContent("2 new files. Newest: Second note, D2.");
});
