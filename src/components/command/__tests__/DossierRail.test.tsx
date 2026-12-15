import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { DossierRail } from "@/components/command/DossierRail";
import { saveInterruptBudget } from "@/lib/settings";
import { EMPTY_THREADS, RENEGOTIATION_DAYS } from "@/lib/threads";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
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
    railTab: "inbox",
    threads: EMPTY_THREADS,
    archiveOpen: false,
    archiveEntry: null,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("browses only: inbox, log and archive, with no dossier stub", () => {
  render(<DossierRail />);
  expect(screen.getByRole("tab", { name: /inbox/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /^log/i })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /archive/i })).toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: /dossier/i })).toBeNull();
});

it("mounts the one feed in the rail", async () => {
  useSandbox.setState({
    events: [{ id: "e1", day: 0, level: 2, title: "Banks close", body: "", severity: "info" }],
  });
  render(<DossierRail />);
  await userEvent.click(screen.getByRole("tab", { name: /^log/i }));
  expect(screen.getByRole("tablist", { name: /filter transmissions/i })).toBeInTheDocument();
  expect(screen.getByText("Banks close")).toBeInTheDocument();
});

it("keeps the one feed in the rail while a dossier is open", async () => {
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
  await userEvent.click(screen.getByRole("tab", { name: /^log/i }));
  expect(screen.getByRole("tablist", { name: /filter transmissions/i })).toBeInTheDocument();
});

it("follows the rail tab set from the store", () => {
  render(<DossierRail />);
  act(() => useSandbox.getState().setRailTab("log"));
  expect(screen.getByRole("tab", { name: /^log/i })).toHaveAttribute("aria-selected", "true");
});

it("advances the day from the log's empty state and holds autoplay", async () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ playing: true, autoPause: false, events: [], railTab: "log" });
  render(<DossierRail />);
  const before = useSandbox.getState().day;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(useSandbox.getState().playing).toBe(false);
  expect(useSandbox.getState().day).toBe(before + 1);
  useSandbox.setState({ autoPause: true });
});

it("shows an empty state with an action in the inbox", async () => {
  render(<DossierRail />);
  expect(screen.getByText(/no queued incidents/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /open log/i })).toBeInTheDocument();
});

it("keeps the arrival queue on the tape, out of the rail", () => {
  useSandbox.setState({
    day: 1,
    arrivalQueue: [{ id: "e2", day: 1, level: 2, title: "Q", body: "B2", severity: "info" }],
  });
  render(<DossierRail />);
  expect(screen.queryByRole("button", { name: /dismiss/i })).toBeNull();
  expect(screen.queryByText(/transmission.*pending/i)).toBeNull();
});

it("locates a queued incident into the dossier without leaving its tab", async () => {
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
  await userEvent.click(screen.getByRole("button", { name: /locate/i }));
  expect(useSandbox.getState().dossierEvent).toBe("q1");
  expect(useSandbox.getState().railTab).toBe("inbox");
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
  expect(screen.getByText(/promises/i)).toBeInTheDocument();
  expect(screen.getByText(/Department of Education/)).toBeInTheDocument();
  expect(screen.getByText(/DUE D12/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /renegotiate/i }));
  expect(useSandbox.getState().threads.promises[0]?.deadlineDay).toBe(12 + RENEGOTIATION_DAYS);
});

it("lists activated archive entries by chapter and opens the overlay at one", async () => {
  const entry = ARCHIVE_ENTRIES[0];
  useSandbox.setState({
    events: [
      {
        id: "archive-event",
        day: 1,
        level: 2,
        title: "Index cluster",
        body: "",
        severity: "info",
        archiveId: entry.id,
      },
    ],
    day: 1,
    railTab: "archive",
  });
  render(<DossierRail />);
  const button = screen.getByRole("button", { name: new RegExp(entry.id) });
  await userEvent.click(button);
  expect(useSandbox.getState().archiveOpen).toBe(true);
  expect(useSandbox.getState().archiveEntry).toBe(entry.id);
});

it("offers the overlay from the archive's empty state", async () => {
  useSandbox.setState({ railTab: "archive" });
  render(<DossierRail />);
  expect(screen.getByText(/no archive entries/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /open archive/i }));
  expect(useSandbox.getState().archiveOpen).toBe(true);
});
