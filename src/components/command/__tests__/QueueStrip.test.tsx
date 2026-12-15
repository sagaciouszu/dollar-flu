import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach } from "vitest";
import { QueueStrip } from "@/components/command/QueueStrip";
import { EMPTY_THREADS } from "@/lib/threads";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const queued = (id: string, title: string, overrides: Partial<EventRecord> = {}): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title,
  body: "",
  severity: "warning",
  ...overrides,
});

beforeEach(() => {
  useSandbox.setState({ arrivalQueue: [], dossierEvent: null });
});

it("counts the queue and lists the oldest arrivals first", () => {
  useSandbox.setState({
    arrivalQueue: [
      queued("a1", "First transmission"),
      queued("a2", "Second transmission"),
      queued("a3", "Third transmission"),
      queued("a4", "Fourth transmission"),
    ],
  });
  render(<QueueStrip />);
  expect(screen.getByText(/4 PENDING/)).toBeInTheDocument();
  const rows = screen.getAllByRole("listitem").map((row) => row.textContent ?? "");
  expect(rows[0]).toContain("First transmission");
  expect(rows[1]).toContain("Second transmission");
  expect(rows[2]).toContain("Third transmission");
  expect(rows).toHaveLength(3);
});

it("opens one queued arrival and drops it from the queue", () => {
  useSandbox.setState({
    arrivalQueue: [queued("a1", "First transmission"), queued("a2", "Second transmission")],
  });
  render(<QueueStrip />);
  fireEvent.click(
    within(screen.getAllByRole("listitem")[1]).getByRole("button", { name: /open/i }),
  );
  expect(useSandbox.getState().dossierEvent).toBe("a2");
  expect(useSandbox.getState().arrivalQueue.map((entry) => entry.id)).toEqual(["a1"]);
});

it("dismisses the whole queue", () => {
  useSandbox.setState({ arrivalQueue: [queued("a1", "First transmission")] });
  render(<QueueStrip />);
  fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));
  expect(useSandbox.getState().arrivalQueue).toHaveLength(0);
});

it("strikes a precluded transmission and names the choice that closed it", () => {
  useSandbox.setState({
    arrivalQueue: [],
    threads: {
      ...EMPTY_THREADS,
      closures: [
        {
          id: "queens",
          title: "Queens surge request",
          flagId: "ward",
          cause: "Ward relief ordered",
          day: 5,
        },
      ],
    },
  });
  render(<QueueStrip />);
  const struck = screen.getByTestId("queue-precluded");
  expect(struck).toHaveTextContent(/Queens surge request/);
  expect(struck).toHaveTextContent(/PRECLUDED D5/);
  expect(struck).toHaveTextContent(/Ward relief ordered/);
  expect(struck.querySelector(".line-through")).not.toBeNull();
});
