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
    resolutions: [],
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

it("mounts the one feed in the rail while no decision is open", async () => {
  useSandbox.setState({
    events: [{ id: "e1", day: 0, level: 2, title: "Banks close", body: "", severity: "info" }],
  });
  render(<DossierRail />);
  expect(screen.getByRole("tab", { name: /dossier/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /inbox/i })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /^log/i }));
  expect(screen.getByRole("tablist", { name: /filter transmissions/i })).toBeInTheDocument();
  expect(screen.getByText("Banks close")).toBeInTheDocument();
});

it("leaves the feed on the board while a dossier is open", async () => {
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
  await userEvent.click(screen.getByRole("tab", { name: /^log/i }));
  expect(screen.getByText(/log is on the board/i)).toBeInTheDocument();
  expect(screen.queryByRole("tablist", { name: /filter transmissions/i })).not.toBeInTheDocument();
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

it("leaves the arrival queue to the decision page while one is open", () => {
  useSandbox.setState({
    dossierEvent: "e1",
    day: 1,
    events: [{ id: "e1", day: 1, level: 2, title: "T", body: "B", severity: "warning" }],
    arrivalQueue: [{ id: "e2", day: 1, level: 2, title: "Q", body: "B2", severity: "info" }],
  });
  render(<DossierRail />);
  // The decision page mounts QueueStrip; the rail must not keep a second copy.
  expect(screen.queryByRole("button", { name: /dismiss/i })).toBeNull();
});

it("offers the arrival queue when no decision is open", () => {
  useSandbox.setState({
    dossierEvent: null,
    day: 1,
    arrivalQueue: [{ id: "e2", day: 1, level: 2, title: "Q", body: "B2", severity: "info" }],
  });
  render(<DossierRail />);
  expect(screen.getByRole("button", { name: /dismiss/i })).toBeInTheDocument();
});

it("points at the board instead of duplicating the open event's dossier", () => {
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
  expect(screen.getByText(/decision is on the board/i)).toBeInTheDocument();
  expect(screen.queryByText("Beds are full.")).not.toBeInTheDocument();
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
  // The rail points at the board rather than rendering a second copy.
  expect(screen.getByText(/decision is on the board/i)).toBeInTheDocument();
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
  expect(screen.getByText("Because you chose: Schools closed")).toBeInTheDocument();
});

it("shows a closed follow-up with the choice that closed it", async () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      closures: [
        {
          id: "masks-lapse",
          title: "The mask order lapses",
          flagId: "masks-mandated",
          cause: "Masks mandated",
          day: 5,
        },
      ],
    },
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText(/CLOSED: The mask order lapses/)).toBeInTheDocument();
  expect(screen.getByText(/because you chose Masks mandated/)).toBeInTheDocument();
});

it("uses neutral wording when the closing choice is unresolved", async () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      closures: [
        {
          id: "unresolved",
          title: "The long tail",
          flagId: "schools-closed",
          day: 5,
        },
      ],
    },
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /inbox/i }));
  expect(screen.getByText(/closed by a later choice/)).toBeInTheDocument();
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
