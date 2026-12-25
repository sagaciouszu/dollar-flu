import type { RankDimension, RunEndReason, RunRank } from "@/lib/verdict";
import { PRESETS, type PresetId } from "@/sim/presets";

/**
 * The run ledger across runs: the last runs with their end reason, day, rank
 * and the seed that replays them. Storage only - the verdict reads it, and a
 * corrupt or unavailable store reads empty rather than breaking the dialog.
 */
const KEY = "dollar-flu:run-history";
// 2 adds the per-dimension scores a later scorecard compares against; 1 still reads.
const VERSION = 2;

/** How many runs the ledger keeps; the verdict shows the newest few. */
export const MAX_RUN_HISTORY = 12;

/** One rank dimension as the run ended; the scorecard compares these. */
export type RunDimension = Pick<RankDimension, "id" | "score">;

export interface RunHistoryEntry {
  /** Seed, day and reason: re-recording the same end replaces it, never duplicates. */
  id: string;
  day: number;
  reason: RunEndReason;
  rank: RunRank;
  score: number;
  presetId: PresetId | null;
  seed: number;
  at: string;
  /** Absent on runs filed before the scorecard existed. */
  dimensions?: RunDimension[];
}

interface StoredRunHistory {
  v: number;
  runs: RunHistoryEntry[];
}

const REASONS: readonly RunEndReason[] = [
  "horizon",
  "contained",
  "protected",
  "collapsed",
  "abandoned",
];
const RANKS: readonly RunRank[] = ["S", "A", "B", "C", "D"];

const isDimension = (value: unknown): value is RunDimension => {
  if (value === null || typeof value !== "object") return false;
  const dimension = value as Record<string, unknown>;
  return (
    typeof dimension.id === "string" &&
    typeof dimension.score === "number" &&
    Number.isFinite(dimension.score)
  );
};

const isEntry = (value: unknown): value is RunHistoryEntry => {
  if (value === null || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.day === "number" &&
    Number.isFinite(entry.day) &&
    REASONS.includes(entry.reason as RunEndReason) &&
    RANKS.includes(entry.rank as RunRank) &&
    typeof entry.score === "number" &&
    Number.isFinite(entry.score) &&
    // A preset removed since the run was recorded would crash the replay:
    // the entry stays readable but cannot name a preset that no longer exists.
    (entry.presetId === null ||
      (typeof entry.presetId === "string" && Object.hasOwn(PRESETS, entry.presetId))) &&
    typeof entry.seed === "number" &&
    Number.isInteger(entry.seed) &&
    typeof entry.at === "string" &&
    (entry.dimensions === undefined ||
      (Array.isArray(entry.dimensions) && entry.dimensions.every(isDimension)))
  );
};

/** One id per ended run: replaying a seed and reaching the same end is the same run. */
export function runHistoryId(seed: number, day: number, reason: RunEndReason): string {
  return `${seed}:${day}:${reason}`;
}

/** Everything ended in earlier runs, newest first. A corrupt store reads empty. */
export function loadRunHistory(): RunHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed === null || typeof parsed !== "object") return [];
    const stored = parsed as Partial<StoredRunHistory>;
    // Version 1 runs carry no dimension scores; they still read.
    if ((stored.v !== 1 && stored.v !== VERSION) || !Array.isArray(stored.runs)) return [];
    const seen = new Set<string>();
    return stored.runs
      .filter(isEntry)
      .filter((entry) => {
        if (seen.has(entry.id)) return false;
        seen.add(entry.id);
        return true;
      })
      .slice(0, MAX_RUN_HISTORY);
  } catch {
    return [];
  }
}

/** File one ended run and return the whole ledger. Persistence failures are silent. */
export function recordRun(entry: RunHistoryEntry): RunHistoryEntry[] {
  const runs = [entry, ...loadRunHistory().filter((run) => run.id !== entry.id)].slice(
    0,
    MAX_RUN_HISTORY,
  );
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ v: VERSION, runs }));
    } catch {
      // Private mode or quota: the session keeps its own list.
    }
  }
  return runs;
}

/** Forget every recorded run. */
export function clearRunHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to forget if the store cannot be reached.
  }
}
