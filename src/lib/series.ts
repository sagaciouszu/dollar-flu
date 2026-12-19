import { activeOf, sumLeaves } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import type { History } from "@/sim/history";
import { patchRt } from "@/sim/rt";
import type { DiseaseParams, PatchEpi, PatchId, PatchTree, Snapshot } from "@/sim/types";

export interface SeriesPoint {
  day: number;
  active: number;
  hospitalized: number;
  deaths: number;
  immunePct: number;
}

export interface Kpis {
  active: number;
  rt: number;
  hospitalized: number;
  capacity: number;
  deaths: number;
  immunePct: number;
  /** Never infected (still susceptible). */
  susceptible: number;
  /** Recovered - the "cured" bucket. */
  recovered: number;
  /** Everyone alive or dead: susceptible + active + recovered + deaths. */
  population: number;
}

const ZERO: PatchEpi = { s: 0, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };

/**
 * A snapshot only stores leaves plus four fixed aggregates, so any other
 * interior id (a country, a state) is summed from its leaves when the tree
 * is at hand - otherwise every country row would read as zero.
 */
function stateFor(snapshot: Snapshot, id: PatchId, tree?: PatchTree): PatchEpi {
  const direct = snapshot.patches.get(id) ?? snapshot.aggregates.get(id);
  if (direct) return direct;
  return tree ? sumLeaves(tree, snapshot.patches, id) : ZERO;
}

export function kpis(
  snapshot: Snapshot,
  id: PatchId,
  params: DiseaseParams,
  contactModifier = 1,
  /** Protected share of susceptibles, when the vaccine rides its own channel. */
  protection = 0,
): Kpis {
  const state = stateFor(snapshot, id);
  const total = Math.max(1, epiTotal(state));
  return {
    active: activeOf(state),
    rt: patchRt(state, total, params, contactModifier, protection),
    hospitalized: state.h,
    capacity: (params.capacityPer100k * total) / 1e5,
    deaths: state.d,
    immunePct: (state.r / total) * 100,
    susceptible: state.s,
    recovered: state.r,
    population: total,
  };
}

export function toSeries(history: History, id: PatchId, tree?: PatchTree): SeriesPoint[] {
  return history.days.map((day) => {
    const snapshot = history.at(day);
    const state = snapshot ? stateFor(snapshot, id, tree) : ZERO;
    const total = Math.max(1, epiTotal(state));
    return {
      day,
      active: activeOf(state),
      hospitalized: state.h,
      deaths: state.d,
      immunePct: (state.r / total) * 100,
    };
  });
}

/** Compact display: truncated, never overstated ("3.4M", not "3.5M"). */
/**
 * Display only: cut a value to two decimals, never rounding it up, and drop
 * trailing zeros. Engine aggregates are floats, so a count can read
 * 21.000000000000004; the value keeps its precision, the screen does not.
 */
export function formatStat(n: number): string {
  return String(Math.trunc(n * 100) / 100);
}

export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  const trunc = (value: number) => (Math.floor(value * 10) / 10).toString();
  if (abs >= 1e9) return `${trunc(n / 1e9)}B`;
  if (abs >= 1e6) return `${trunc(n / 1e6)}M`;
  if (abs >= 1e3) return `${trunc(n / 1e3)}K`;
  return `${Math.round(n)}`;
}
