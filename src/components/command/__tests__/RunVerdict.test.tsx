import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RunVerdict } from "@/components/command/RunVerdict";
import { decodeShareCode } from "@/lib/scenario";
import type { RunStats } from "@/lib/verdict";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
});

afterEach(() => {
  useSandbox.getState().closeVerdict();
});

function openVerdict(
  patch: { runEnd?: "horizon" | "contained" | "protected" | "collapsed" | "abandoned" } = {},
) {
  useSandbox.setState({ runEnd: patch.runEnd ?? "horizon", verdictOpen: true });
}

it("offers an early end as a banner with END RUN and CONTINUE", async () => {
  useSandbox.setState({ pendingEnd: "contained" });
  render(<RunVerdict />);
  expect(screen.getByText(/CONTAINED OFFER/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "END RUN" }));
  expect(useSandbox.getState().runEnd).toBe("contained");
  expect(useSandbox.getState().verdictOpen).toBe(true);
});

it("keeps the run going when the offer is declined", async () => {
  useSandbox.setState({ pendingEnd: "protected" });
  render(<RunVerdict />);
  await userEvent.click(screen.getByRole("button", { name: "CONTINUE" }));
  expect(useSandbox.getState().pendingEnd).toBe("dismissed");
  expect(useSandbox.getState().runEnd).toBeNull();
});

it("shows the reason word, the verdict line and the statistics", () => {
  openVerdict();
  render(<RunVerdict />);
  expect(screen.getByTestId("verdict-reason")).toHaveTextContent("HORIZON");
  expect(screen.getByText(/still standing/i)).toBeInTheDocument();
  expect(screen.getByText(/DAYS ELAPSED/i)).toBeInTheDocument();
  expect(screen.getByText(/TOTAL DEATHS/i)).toBeInTheDocument();
  expect(screen.getByText(/DAYS COLLAPSED/i)).toBeInTheDocument();
  expect(screen.getByText(/BY LEVEL/i)).toBeInTheDocument();
});

it("lands the story: rank, coaching line, ledger, who paid and measures", () => {
  useSandbox.setState({
    resolutions: [
      {
        kind: "order",
        key: "mask-up-1-0",
        directiveId: "mask-up",
        day: 1,
        level: 2,
        label: "Mandate masks",
        eventId: "e1",
        trustTarget: "government",
      },
    ],
  });
  useSandbox.getState().advanceDays(2);
  openVerdict();
  render(<RunVerdict />);
  expect(screen.getByTestId("verdict-rank")).toHaveTextContent(/RANK/);
  expect(screen.getByTestId("verdict-goals")).toHaveTextContent(/PUBLIC SAFETY/);
  expect(screen.getByTestId("verdict-goals")).toHaveTextContent(/STOP THE SPREAD/);
  expect(screen.getByText(/Next run:/i)).toBeInTheDocument();
  expect(screen.getByText("DIRECTIVES LEDGER")).toBeInTheDocument();
  expect(screen.getByText("Mandate masks")).toBeInTheDocument();
  expect(screen.getByText("WHO PAID")).toBeInTheDocument();
  expect(screen.getByText("MEASURES USED")).toBeInTheDocument();
});

it("lists prior runs and replays the newest recorded seed", async () => {
  useSandbox.setState({
    runHistory: [
      {
        id: "7:10:horizon",
        day: 10,
        reason: "horizon",
        rank: "C",
        score: 41,
        presetId: "canon",
        seed: 7,
        at: "2026-12-19T00:00:00.000Z",
      },
    ],
  });
  openVerdict();
  render(<RunVerdict />);
  const ledger = screen.getByTestId("verdict-history");
  expect(ledger).toHaveTextContent(/PRIOR RUNS/i);
  expect(ledger).toHaveTextContent(/D10/);
  expect(ledger).toHaveTextContent(/RANK C 41/);
  await userEvent.click(within(ledger).getByRole("button", { name: /REPLAY SEED 7/ }));
  expect(useSandbox.getState().config.seed).toBe(7);
  useSandbox.setState({ runHistory: [] });
});

it("grades the four dimensions and deltas them against the last run", () => {
  useSandbox.setState({
    runHistory: [
      {
        id: "7:10:horizon",
        day: 10,
        reason: "horizon",
        rank: "C",
        score: 41,
        presetId: "canon",
        seed: 7,
        at: "2026-12-19T00:00:00.000Z",
        dimensions: [
          { id: "lives", score: 0 },
          { id: "containment", score: 0 },
          { id: "legitimacy", score: 0 },
          { id: "trust", score: 0 },
          { id: "readiness", score: 0 },
        ],
      },
    ],
  });
  openVerdict();
  render(<RunVerdict />);
  expect(screen.getByText(/VS LAST RUN/)).toBeInTheDocument();
  const cells = screen.getByTestId("verdict-scorecard").querySelectorAll("[data-dimension]");
  expect(cells).toHaveLength(5);
  for (const cell of cells) {
    // The prior run scored zero in every dimension, so each delta is its score.
    expect(cell.getAttribute("data-delta")).toBe(cell.getAttribute("data-score"));
  }
  useSandbox.setState({ runHistory: [] });
});

it("shows NO PRIOR when the last run has no dimension scores", () => {
  useSandbox.setState({
    runHistory: [
      {
        id: "7:10:horizon",
        day: 10,
        reason: "horizon",
        rank: "C",
        score: 41,
        presetId: "canon",
        seed: 7,
        at: "2026-12-19T00:00:00.000Z",
      },
    ],
  });
  openVerdict();
  render(<RunVerdict />);
  expect(screen.getAllByText("NO PRIOR")).toHaveLength(5);
  expect(screen.queryByText(/VS LAST RUN/)).toBeNull();
  useSandbox.setState({ runHistory: [] });
});

it("exports the statistics as a csv download", async () => {
  const createObjectURL = vi.fn((_blob: Blob) => "blob:verdict");
  const revokeObjectURL = vi.fn();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  // jsdom logs a navigation error for the download anchor; the click itself is not under test.
  const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  openVerdict();
  render(<RunVerdict />);
  await userEvent.click(screen.getByRole("button", { name: /export csv/i }));
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const blob = createObjectURL.mock.calls[0][0] as Blob;
  expect(await blob.text()).toContain("metric,value");
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:verdict");
  anchorClick.mockRestore();
});

it("continues in aftermath from a collapse verdict", async () => {
  openVerdict({ runEnd: "collapsed" });
  render(<RunVerdict />);
  await userEvent.click(screen.getByRole("button", { name: /continue in aftermath/i }));
  expect(useSandbox.getState().aftermath).toBe(true);
  expect(useSandbox.getState().verdictOpen).toBe(false);
});

it("counts the archive entries activated by the run and doors to the archive", () => {
  const entry: EventRecord = {
    id: "archive-test",
    day: 0,
    level: 2,
    title: "Archive test",
    body: "",
    severity: "info",
    archiveId: "BNK-DOC-002",
  };
  useSandbox.setState({ events: [...useSandbox.getState().events, entry] });
  openVerdict();
  render(<RunVerdict />);
  // The verdict counts what the run filed and doors to the archive itself;
  // it no longer reprints the unbounded id+title list.
  expect(screen.queryByText("BNK-DOC-002")).toBeNull();
  expect(screen.getByText(/filed this run/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /open archive/i })).toBeInTheDocument();
});

it("shares the run's start state, never the live config", () => {
  const initial = useSandbox.getState().initialConfig;
  // The run has moved on since the start: the share code must not follow it.
  useSandbox.setState({
    config: { ...useSandbox.getState().config, seed: initial.seed + 1 },
  });
  openVerdict();
  render(<RunVerdict />);
  const code = screen.getByTestId("share-code").textContent ?? "";
  expect(code.startsWith("DF1.")).toBe(true);
  expect(decodeShareCode(code).config).toEqual(initial);
});

it("renders NO DATA when the level breakdown is empty", () => {
  const stats: RunStats = {
    days: 0,
    peakActive: 0,
    peakHospital: 0,
    totalDeaths: 0,
    daysByCondition: { stable: 0, strained: 0, critical: 0, imminent: 0, collapsed: 0 },
    directives: 0,
    finalStrain: 0,
    immuneShare: 0,
    levels: [],
  };
  openVerdict();
  render(<RunVerdict stats={stats} />);
  expect(
    within(screen.getByRole("region", { name: "By level" })).getByText("NO DATA"),
  ).toBeInTheDocument();
});

describe("reason words", () => {
  it("names each end", () => {
    for (const [reason, word] of [
      ["contained", "CONTAINED"],
      ["protected", "PROTECTED"],
      ["collapsed", "COLLAPSED"],
      ["abandoned", "ABANDONED"],
    ] as const) {
      openVerdict({ runEnd: reason });
      const { unmount } = render(<RunVerdict />);
      expect(screen.getByTestId("verdict-reason")).toHaveTextContent(word);
      unmount();
    }
  });
});
