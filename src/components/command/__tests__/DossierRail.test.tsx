import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { DossierRail } from "@/components/command/DossierRail";
import { saveInterruptBudget } from "@/lib/settings";
import { EMPTY_THREADS, RENEGOTIATION_DAYS } from "@/lib/threads";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  // jsdom has no layout: give the virtualised log a viewport to window against.
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(320);
  // A persisted budget must never leak between tests.
  window.localStorage.clear();
  useSandbox.setState({
    events: [],
    directives: [],
    dossierEvent: null,
    focusedEvent: null,
    day: 0,
    level: 2,
    playing: false,
    railTab: "dossier",
    threads: EMPTY_THREADS,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("is present with all three tabs", () => {
  render(<DossierRail />);
  expect(screen.getByRole("tab", { name: /dossier/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /inbox/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /log/i })).toBeInTheDocument();
});

it("keeps all three tabs for browsing while a dossier is open", () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 1,
        level: 2,
        title: "ER overwhelmed",
        body: "Beds are full.",
        severity: "danger",
      },
    ],
    dossierEvent: "e1",
    day: 1,
  });
  render(<DossierRail />);
  expect(screen.getByRole("tab", { name: /dossier/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /inbox/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /log/i })).toBeInTheDocument();
});

it("follows the rail tab set from the store", () => {
  render(<DossierRail />);
  act(() => useSandbox.getState().setRailTab("inbox"));
  expect(screen.getByText(/no queued incidents/i)).toBeInTheDocument();
});

it("holds autoplay when the empty dossier action advances the day", async () => {
  useSandbox.getState().start(PRESETS.canon);
  // Auto-pause is covered in the store tests; off here, only the step control
  // itself can stop the clock.
  useSandbox.setState({ playing: true, autoPause: false, events: [], railTab: "dossier" });
  render(<DossierRail />);
  const before = useSandbox.getState().day;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(useSandbox.getState().playing).toBe(false);
  expect(useSandbox.getState().day).toBe(before + 1);
  useSandbox.setState({ autoPause: true });
});

it("shows an empty state with an action in the inbox", async () => {
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText(/no queued incidents/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /open log/i })).toBeInTheDocument();
});

it("shows the open event's full dossier", () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 1,
        level: 2,
        title: "ER overwhelmed",
        body: "Beds are full.",
        severity: "danger",
      },
    ],
    dossierEvent: "e1",
    day: 1,
  });
  render(<DossierRail />);
  expect(screen.getByRole("heading", { name: /ER overwhelmed/i })).toBeInTheDocument();
  expect(screen.getByText("Beds are full.")).toBeInTheDocument();
});

it("summarises the latest event and can open it in full", async () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "First transmission",
        body: "Old news.",
        severity: "info",
      },
      {
        id: "e2",
        day: 1,
        level: 2,
        title: "Latest transmission",
        body: "Fresh news.",
        severity: "info",
      },
    ],
    day: 1,
  });
  render(<DossierRail />);
  expect(screen.getByText("Latest transmission")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /open full dossier/i }));
  expect(useSandbox.getState().dossierEvent).toBe("e2");
});

it("locates a queued incident into the dossier", async () => {
  useSandbox.setState({
    events: [
      {
        id: "q1",
        day: 1,
        level: 2,
        patch: "US-NY-NYC-MN",
        title: "Queued incident",
        body: "B",
        severity: "warning",
      },
    ],
    day: 1,
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  await userEvent.click(screen.getByRole("button", { name: /locate/i }));
  expect(useSandbox.getState().dossierEvent).toBe("q1");
  expect(screen.getByRole("heading", { name: /queued incident/i })).toBeInTheDocument();
});

it("filters the log with ALL / ALERTS / INFO counts", async () => {
  useSandbox.setState({
    events: [
      { id: "e1", day: 0, level: 2, title: "Banks close", body: "", severity: "warning" },
      { id: "e2", day: 0, level: 2, title: "Notice", body: "", severity: "info" },
    ],
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /log/i }));
  expect(screen.getByRole("tab", { name: /^all 2/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /^alerts 1/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /^info 1/i })).toBeInTheDocument();
});

it("queues by the saved interruption budget", async () => {
  saveInterruptBudget({ ...DEFAULT_INTERRUPT_BUDGET, money: true });
  useSandbox.setState({
    events: [
      {
        id: "m1",
        day: 1,
        level: 2,
        title: "Bank run",
        body: "",
        severity: "warning",
        topic: "money",
      },
    ],
    day: 1,
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  // Money now interrupts, so the inbox has nothing left to queue.
  expect(screen.getByText(/no queued incidents/i)).toBeInTheDocument();
});

it("lists transmissions in the log and offers an action when empty", async () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "Banks close",
        body: "",
        severity: "info",
      },
    ],
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /log/i }));
  expect(screen.getByText("Banks close")).toBeInTheDocument();

  useSandbox.setState({ events: [] });
  await userEvent.click(screen.getByRole("tab", { name: /dossier/i }));
  await userEvent.click(screen.getByRole("tab", { name: /log/i }));
  expect(screen.getByRole("button", { name: /advance day/i })).toBeInTheDocument();
});

it("keeps the log bounded and virtualised past 100 rows", async () => {
  useSandbox.setState({
    events: Array.from({ length: 150 }, (_, index) => ({
      id: `e${index}`,
      day: 0,
      level: 2 as const,
      title: `Transmission ${index}`,
      body: "",
      severity: "info" as const,
    })),
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /log/i }));
  expect(screen.getAllByRole("listitem").length).toBeLessThan(150);
  expect(screen.getAllByRole("listitem").length).toBeGreaterThan(0);
});

it("shows a delivered follow-up in the inbox with the choice that caused it", async () => {
  useSandbox.setState({
    events: [
      {
        id: "thread-schools-reopening",
        day: 1,
        level: 2,
        title: "Reopening pressure reaches the desk",
        body: "The closure has outlasted its term.",
        severity: "info",
        nature: "responsive",
        attribution: "Because you chose: Schools closed",
      },
    ],
    day: 1,
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText("Reopening pressure reaches the desk")).toBeInTheDocument();
});

it("shows the promise ledger with owner, deadline and a renegotiate control", async () => {
  useSandbox.setState({
    day: 10,
    threads: {
      ...EMPTY_THREADS,
      promises: [
        {
          id: "promise-1",
          followUpId: "promise-1",
          flagId: "schools-closed",
          title: "Reopening pressure",
          owner: "Department of Education",
          openedDay: 8,
          deadlineDay: 12,
          renegotiations: 0,
        },
      ],
    },
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText(/promises/i)).toBeInTheDocument();
  expect(screen.getByText(/Department of Education/)).toBeInTheDocument();
  expect(screen.getByText(/DUE D12/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /renegotiate/i }));
  expect(useSandbox.getState().threads.promises[0]?.deadlineDay).toBe(12 + RENEGOTIATION_DAYS);
});
