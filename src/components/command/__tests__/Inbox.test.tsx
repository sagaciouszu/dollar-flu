import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { InboxPanel } from "@/components/command/DossierRail";
import { InterruptSettings } from "@/components/sandbox/ControlsDialog";
import { loadInterruptBudget, saveInterruptBudget } from "@/lib/settings";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  window.localStorage.clear();
  useSandbox.setState({
    events: [],
    resolutions: [],
    dossierEvent: null,
    focusedEvent: null,
    day: 0,
    level: 2,
    selectedPatch: "US-NY-NYC-MN",
    playing: false,
    railTab: "inbox",
    autoPause: true,
  });
});

it("moves a queued incident to the dossier on locate", async () => {
  useSandbox.setState({
    events: [
      { id: "q1", day: 1, level: 2, title: "Queued incident", body: "B", severity: "warning" },
    ],
    day: 1,
  });
  render(<InboxPanel />);
  await userEvent.click(screen.getAllByRole("button", { name: /locate/i })[0]);
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
});

it("selects the incident's patch and level on locate", async () => {
  useSandbox.setState({
    events: [
      {
        id: "q2",
        day: 1,
        level: 0,
        patch: "GB",
        title: "World incident",
        body: "B",
        severity: "warning",
      },
    ],
    day: 1,
    level: 2,
    selectedPatch: "US-NY-NYC-MN",
  });
  render(<InboxPanel />);
  await userEvent.click(screen.getByRole("button", { name: /locate world incident/i }));
  expect(useSandbox.getState().selectedPatch).toBe("GB");
  expect(useSandbox.getState().level).toBe(0);
  expect(useSandbox.getState().dossierEvent).toBe("q2");
});

it("holds only queued arrivals in the inbox", () => {
  useSandbox.setState({
    events: [
      {
        id: "dec",
        day: 1,
        level: 2,
        title: "Decision incident",
        body: "",
        severity: "warning",
        actions: ["mask-up"],
      },
      {
        id: "cap",
        day: 1,
        level: 2,
        title: "Capacity incident",
        body: "",
        severity: "warning",
      },
    ],
    day: 1,
  });
  render(<InboxPanel />);
  expect(screen.queryByText("Decision incident")).not.toBeInTheDocument();
  expect(screen.getByText("Capacity incident")).toBeInTheDocument();
});

it("groups queued incidents by category with the newest first", () => {
  useSandbox.setState({
    events: [
      { id: "c1", day: 1, level: 2, title: "Older capacity", body: "", severity: "warning" },
      { id: "c2", day: 2, level: 2, title: "Newer capacity", body: "", severity: "warning" },
      {
        id: "m1",
        day: 2,
        level: 2,
        title: "Money incident",
        body: "",
        severity: "warning",
        topic: "money",
      },
    ],
    day: 2,
  });
  render(<InboxPanel />);
  expect(screen.getByRole("heading", { name: /capacity/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /money/i })).toBeInTheDocument();
  const rows = screen.getAllByRole("listitem").map((row) => row.textContent ?? "");
  expect(rows[0]).toContain("Newer capacity");
  expect(rows[1]).toContain("Older capacity");
  expect(rows[2]).toContain("Money incident");
});

it("offers the log from an empty inbox", async () => {
  render(<InboxPanel />);
  expect(screen.getByText(/no queued incidents/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /open log/i }));
  expect(useSandbox.getState().railTab).toBe("log");
});

it("persists an interruption toggle", async () => {
  render(<InterruptSettings />);
  const money = screen.getByRole("group", { name: /money/i });
  await userEvent.click(within(money).getByRole("button", { name: "On" }));
  expect(loadInterruptBudget().money).toBe(true);
});

it("reads the saved budget into the rows", () => {
  saveInterruptBudget({ ...DEFAULT_INTERRUPT_BUDGET, travel: true });
  render(<InterruptSettings />);
  const travel = screen.getByRole("group", { name: /travel/i });
  expect(within(travel).getByRole("button", { name: "On" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("locks collapse on with the reason", () => {
  render(<InterruptSettings />);
  expect(
    screen.getByText("Always interrupts. A collapse cannot wait in the queue."),
  ).toBeInTheDocument();
  const collapse = screen.getByRole("group", { name: /collapse/i });
  expect(within(collapse).getByRole("button", { name: "On" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(within(collapse).getByRole("button", { name: "Off" })).toBeDisabled();
});

it("toggles auto-pause from the settings", async () => {
  render(<InterruptSettings />);
  const autoPause = screen.getByRole("group", { name: /auto-pause/i });
  await userEvent.click(within(autoPause).getByRole("button", { name: "Off" }));
  expect(useSandbox.getState().autoPause).toBe(false);
});

it("marks the live file as NOW and the open file as OPEN", () => {
  useSandbox.setState({
    events: [
      { id: "new", day: 1, level: 2, title: "Newest queued", body: "", severity: "warning" },
      { id: "old", day: 0, level: 2, title: "Older queued", body: "", severity: "warning" },
    ],
    day: 1,
    dossierEvent: "old",
  });
  render(<InboxPanel />);
  // The NOW strip and the row name the same file; the row carries the tags.
  expect(screen.getByTestId("inbox-now")).toHaveTextContent("Newest queued");
  const nowRow = document.querySelector("li[data-current]");
  expect(nowRow).toHaveTextContent("Newest queued");
  expect(nowRow).toHaveTextContent("NOW");
  const openRow = document.querySelector("li[data-open]");
  expect(openRow).toHaveTextContent("Older queued");
  expect(openRow).toHaveTextContent("OPEN");
});
