import { beforeEach, expect, it } from "vitest";
import {
  clearRunHistory,
  loadRunHistory,
  MAX_RUN_HISTORY,
  type RunHistoryEntry,
  recordRun,
  runHistoryId,
} from "@/lib/run-history";

const entry = (n: number): RunHistoryEntry => ({
  id: runHistoryId(n, 100 + n, "horizon"),
  day: 100 + n,
  reason: "horizon",
  rank: "B",
  score: 60 + n,
  presetId: "canon",
  seed: n,
  at: "2026-12-19T00:00:00.000Z",
});

beforeEach(() => {
  window.localStorage.clear();
});

it("records newest first and caps the ledger", () => {
  for (let n = 0; n < MAX_RUN_HISTORY + 3; n++) recordRun(entry(n));
  const runs = loadRunHistory();
  expect(runs).toHaveLength(MAX_RUN_HISTORY);
  expect(runs[0]?.seed).toBe(MAX_RUN_HISTORY + 2);
  expect(runs.at(-1)?.seed).toBe(3);
});

it("re-recording the same end replaces instead of duplicating", () => {
  recordRun(entry(1));
  recordRun(entry(1));
  expect(loadRunHistory()).toHaveLength(1);
});

it("reads a corrupt or unknown store as empty", () => {
  window.localStorage.setItem("dollar-flu:run-history", "{not json");
  expect(loadRunHistory()).toEqual([]);
  window.localStorage.setItem(
    "dollar-flu:run-history",
    JSON.stringify({ v: 99, runs: [entry(1)] }),
  );
  expect(loadRunHistory()).toEqual([]);
  window.localStorage.setItem(
    "dollar-flu:run-history",
    JSON.stringify({ v: 1, runs: [entry(1), { bad: true }] }),
  );
  expect(loadRunHistory()).toHaveLength(1);
});

it("keeps the dimension scores for a later scorecard", () => {
  recordRun({
    ...entry(1),
    dimensions: [
      { id: "lives", score: 80 },
      { id: "containment", score: 40 },
    ],
  });
  expect(loadRunHistory()[0]?.dimensions).toEqual([
    { id: "lives", score: 80 },
    { id: "containment", score: 40 },
  ]);
});

it("forgets everything on clear", () => {
  recordRun(entry(1));
  clearRunHistory();
  expect(loadRunHistory()).toEqual([]);
});
