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

it("narrows the queue to the patch the map has selected, and back", async () => {
  useSandbox.setState({
    selectedPatch: "US-NY-NYC-MN",
    events: [
      { ...file("mn", "Manhattan note"), patch: "US-NY-NYC-MN" },
      { ...file("bk", "Brooklyn note"), patch: "US-NY-NYC-BK" },
    ],
  });
  render(<QueueColumn />);
  expect(screen.getByText("Brooklyn note")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Only files from MN" }));
  expect(screen.getByText("Manhattan note")).toBeInTheDocument();
  expect(screen.queryByText("Brooklyn note")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Only files from MN" }));
  expect(screen.getByText("Brooklyn note")).toBeInTheDocument();
});

it("stacks the patch filter on the text tab and counts within it", async () => {
  useSandbox.setState({
    selectedPatch: "US-NY-NYC-MN",
    events: [
      { ...file("mn-order", "Manhattan order", ["surge-beds"]), patch: "US-NY-NYC-MN" },
      { ...file("bk-order", "Brooklyn order", ["surge-beds"]), patch: "US-NY-NYC-BK" },
      { ...file("mn-note", "Manhattan note"), patch: "US-NY-NYC-MN" },
    ],
  });
  render(<QueueColumn />);
  const patchTab = screen.getByRole("button", { name: "Only files from MN" });
  expect(patchTab).toHaveTextContent("02");
  await userEvent.click(screen.getByRole("tab", { name: /orders/i }));
  expect(screen.getByRole("button", { name: "Only files from MN" })).toHaveTextContent("01");
  await userEvent.click(screen.getByRole("button", { name: "Only files from MN" }));
  expect(screen.getByText("Manhattan order")).toBeInTheDocument();
  expect(screen.queryByText("Brooklyn order")).toBeNull();
  expect(screen.queryByText("Manhattan note")).toBeNull();
  // The count is the active tab's, so it drops when the tab narrows.
  expect(screen.getByRole("button", { name: "Only files from MN" })).toHaveTextContent("01");
});

it("prints no title, day or countdown for a return that cannot arrive", () => {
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
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
  expect(container.textContent).not.toMatch(/D009/);
  expect(container.textContent).not.toMatch(/\d+D AHEAD/);
  expect(container.textContent).toContain("Return precluded");
  expect(container.textContent).toContain("PRECLUDED");
});

it("filters the queue to the files that carry orders", async () => {
  render(<QueueColumn />);
  expect(screen.getByText("Triage note")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /orders/i }));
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
