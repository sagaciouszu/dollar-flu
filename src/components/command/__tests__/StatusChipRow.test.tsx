import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { StatusChipRow } from "@/components/command/StatusChipRow";
import { EMPTY_THREADS } from "@/lib/threads";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const arrival = (id: string): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title: id,
  body: "",
  severity: "info",
});

beforeEach(() => {
  useSandbox.setState({
    arrivalQueue: [],
    threads: EMPTY_THREADS,
    dossierEvent: null,
  });
});

it("keeps queue and promise counts on the narrowest status line", () => {
  useSandbox.setState({
    arrivalQueue: [arrival("a1"), arrival("a2")],
    threads: {
      ...EMPTY_THREADS,
      promises: [
        {
          id: "p1",
          flagId: "ward",
          title: "Ward relief",
          owner: "Mount Sinai",
          openedDay: 2,
          deadlineDay: 6,
          renegotiations: 0,
        },
      ],
    },
  });
  render(<StatusChipRow />);
  expect(screen.getByTestId("status-chip-row")).toHaveTextContent(/QUEUE 2/);
  expect(screen.getByTestId("status-chip-row")).toHaveTextContent(/PROMISE 1/);
  const queue = document.querySelector('[data-chip="queue"]');
  expect(queue?.className).toContain("flex");
  expect(queue?.className).not.toContain("hidden");
  const beds = document.querySelector('[data-chip="beds"]');
  expect(beds?.getAttribute("data-wide")).toBe("true");
  expect(beds?.className).toContain("hidden");
  expect(beds?.className).toContain("min-[600px]:flex");
  // At board width the status rail is the one readout; the chips stand down.
  expect(screen.getByTestId("status-chip-row").className).toContain("board:hidden");
});
