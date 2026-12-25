import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { QueueColumn } from "@/components/period/QueueColumn";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId, EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const file = (id: string, title: string, actions?: DirectiveId[]): EventRecord => ({
  id,
  day: 1,
  level: 2,
  title,
  body: "",
  severity: actions ? "warning" : "info",
  ...(actions ? { actions } : {}),
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [file("a", "Triage note"), file("b", "Surge the wards", ["surge-beds"])],
    resolutions: [],
    openedEvents: new Set(),
    day: 2,
    dossierEvent: null,
    level: 2,
    selectedPatch: null,
  });
});

it("targets the queue by severity and carries no patch toggle", async () => {
  useSandbox.setState({
    selectedPatch: "US-NY-NYC-MN",
    events: [
      { ...file("mn", "Manhattan note"), patch: "US-NY-NYC-MN" },
      {
        ...file("bk-order", "Brooklyn order", ["surge-beds"]),
        severity: "danger",
        patch: "US-NY-NYC-BK",
      },
    ],
  });
  render(<QueueColumn />);
  // The map carries borough scope; the queue no longer repeats it as a filter.
  expect(screen.queryByRole("button", { name: /Only files from/ })).toBeNull();
  expect(screen.getByText("Brooklyn order")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /danger/i }));
  expect(screen.getByText("Brooklyn order")).toBeInTheDocument();
  expect(screen.queryByText("Manhattan note")).toBeNull();
  await userEvent.click(screen.getByRole("tab", { name: /quiet/i }));
  expect(screen.getByText("Manhattan note")).toBeInTheDocument();
  expect(screen.queryByText("Brooklyn order")).toBeNull();
});

it("keeps scheduled returns out of the queue entirely; the ledger owns them", () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "closed-return",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "LEAK CANARY RETURN",
          body: "",
          severity: "info",
          level: 2,
          requiresFlag: "not-in-force",
        },
      ],
    },
  });
  const { container } = render(<QueueColumn />);
  // No title, day, countdown or precluded row: returns live in the ledger.
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
  expect(container.textContent).not.toMatch(/D009/);
  expect(container.textContent).not.toMatch(/\d+D AHEAD/);
  expect(container.textContent).not.toContain("Return precluded");
  expect(container.textContent).not.toContain("PRECLUDED");
});

it("filters the queue to warning-severity files", async () => {
  render(<QueueColumn />);
  expect(screen.getByText("Triage note")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /warning/i }));
  expect(screen.getByText("Surge the wards")).toBeInTheDocument();
  expect(screen.queryByText("Triage note")).toBeNull();
});

it("sorts the decision files above the reads, keeping the tabs", () => {
  useSandbox.setState({
    events: [
      file("read-1", "First read"),
      file("read-2", "Second read"),
      file("order-1", "First order", ["surge-beds"]),
    ],
  });
  render(<QueueColumn />);
  const stack = screen.getByRole("list");
  const titles = [...stack.querySelectorAll(".op-qtitle")].map((node) => node.textContent);
  expect(titles).toEqual(["First order", "First read", "Second read"]);
  // The tabs are still the queue's: the same three files, all counted.
  expect(screen.getByRole("tab", { name: /all/i })).toHaveTextContent("03");
});
