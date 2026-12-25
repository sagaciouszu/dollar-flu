import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { DeskSlip } from "@/components/period/DeskSlip";
import { SLIPS_SEEN_KEY } from "@/lib/settings";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const note = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "now",
  day: 2,
  level: 2,
  title: "Three cases, two hospitals",
  body: "",
  severity: "warning",
  ...over,
});

beforeEach(() => {
  localStorage.removeItem(SLIPS_SEEN_KEY);
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [],
    dossierEvent: null,
    day: 0,
    threads: EMPTY_THREADS,
  });
});

it("stays quiet until a file is open, then teaches read before weigh", async () => {
  render(<DeskSlip />);
  expect(screen.queryByTestId("desk-slip")).toBeNull();

  act(() =>
    useSandbox.setState({ events: [note({ actions: ["surge-beds"] })], dossierEvent: "now" }),
  );
  const slip = screen.getByTestId("desk-slip");
  expect(slip).toHaveTextContent(/severity and source first/i);

  await userEvent.click(screen.getByRole("button", { name: /dismiss tip/i }));
  // The next verb takes the same slot at once; there is never a stack.
  expect(screen.getByTestId("desk-slip")).toHaveTextContent(/what it buys/i);
});

it("moves to weigh on an order file, then to remember on a promise", async () => {
  localStorage.setItem(SLIPS_SEEN_KEY, JSON.stringify(["read"]));
  act(() =>
    useSandbox.setState({ events: [note({ actions: ["surge-beds"] })], dossierEvent: "now" }),
  );
  render(<DeskSlip />);
  expect(screen.getByTestId("desk-slip")).toHaveTextContent(/what it buys/i);

  await userEvent.click(screen.getByRole("button", { name: /dismiss tip/i }));
  act(() =>
    useSandbox.setState({
      threads: {
        ...EMPTY_THREADS,
        promises: [
          {
            id: "p1",
            flagId: "ward",
            title: "The ward list",
            owner: "Outbreak desk",
            openedDay: 2,
            deadlineDay: 9,
            renegotiations: 0,
          },
        ],
      },
      dossierEvent: null,
    }),
  );
  expect(screen.getByTestId("desk-slip")).toHaveTextContent(/choices come back/i);
});

it("is gone after the opening week", () => {
  useSandbox.setState({ events: [note()], dossierEvent: "now", day: 8 });
  render(<DeskSlip />);
  expect(screen.queryByTestId("desk-slip")).toBeNull();
});
