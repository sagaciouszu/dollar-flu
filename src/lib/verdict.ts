import { type ConditionId, conditionOf } from "@/lib/condition";
import { activeOf, emptyEpi, sumLeaves } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { epiTotal } from "@/sim/disease";
import type { History } from "@/sim/history";
import { activeKinds } from "@/sim/interventions";
import { cashPressure, cashRelieved } from "@/sim/money";
import { resolveTrust } from "@/sim/resources";
import type {
  DirectiveId,
  EventRecord,
  Level,
  PatchEpi,
  PatchId,
  PatchTree,
  RunConfig,
  Snapshot,
} from "@/sim/types";

/** Zero active cases must hold this long before the contained end is offered. */
export const CONTAINED_DAYS = 14;

/**
 * Recovered share of the world that counts as "protected" for the early-end
 * offer. Balance knob: high enough that the wave cannot rebound, low enough
 * that a well-run campaign can reach it before the horizon.
 */
export const PROTECTED_THRESHOLD = 0.7;

export type RunEndReason = "horizon" | "contained" | "protected" | "collapsed" | "abandoned";

export interface RunStats {
  days: number;
  peakActive: number;
  peakHospital: number;
  totalDeaths: number;
  daysByCondition: Record<ConditionId, number>;
  directives: number;
  strainPeak: number;
  vaccineCoverage: number;
  levels: Array<{ level: Level; deaths: number; peakActive: number }>;
}

export interface RunStatsInput {
  history: History;
  tree: PatchTree;
  directives: ReadonlyArray<{ directiveId: DirectiveId; day: number; label: string }>;
  events: ReadonlyArray<EventRecord>;
  config: RunConfig;
}

/** The aggregate each map level is read from: WORLD, US, then NYC. */
const LEVEL_AGGREGATES: Record<Level, PatchId> = { 0: "WORLD", 1: "US", 2: "US-NY-NYC" };
const LEVELS: readonly Level[] = [0, 1, 2];

const CONDITION_IDS: readonly ConditionId[] = [
  "stable",
  "strained",
  "critical",
  "imminent",
  "collapsed",
];

/**
 * The end a run has reached, or null while it is still running.
 *
 * Priority is collapsed > protected > contained > horizon: a failed system
 * ends the run whatever else is true, and an earned early end outranks the
 * clock. Before the horizon with none of those met, the run continues.
 */
export function endReasonFor(input: {
  day: number;
  horizon: number;
  active: number;
  zeroActiveSince: number | null;
  immuneFraction: number;
  protectedThreshold: number;
  collapsed: boolean;
}): RunEndReason | null {
  if (input.collapsed) return "collapsed";
  if (input.immuneFraction >= input.protectedThreshold) return "protected";
  if (
    input.active === 0 &&
    input.zeroActiveSince !== null &&
    input.day - input.zeroActiveSince >= CONTAINED_DAYS
  ) {
    return "contained";
  }
  if (input.day >= input.horizon) return "horizon";
  return null;
}

/**
 * A snapshot stores the fixed aggregates itself; the tree is the fallback for
 * any id it does not carry (the same rule the series readout uses).
 */
function aggregateFor(snapshot: Snapshot, id: PatchId, tree: PatchTree): PatchEpi {
  return snapshot.aggregates.get(id) ?? sumLeaves(tree, snapshot.patches, id);
}

/** Beds for one day's world snapshot, including any surge measure active that day. */
function capacityOf(state: PatchEpi, config: RunConfig, day: number): number {
  const population = Math.max(1, epiTotal(state));
  return (surgedCapacityPer100k(config.params, surgeOf(config, day)) * population) / 1e5;
}

/**
 * The run in numbers, read from the stored history frames. Peaks and the toll
 * come from the WORLD aggregate, the per-level block from US and NYC, and the
 * condition buckets are reconstructed day by day: history keeps the epi state
 * only, so trust, strain and cash reuse the run config's values (strain is
 * cumulative, so its run-end value is its peak) and the rest - bed load,
 * deaths, active measures - is re-derived from each day's snapshot.
 */
export function runStats(input: RunStatsInput): RunStats {
  const { history, tree, config, directives } = input;
  const recorded = history.days;
  const days = recorded[recorded.length - 1] ?? 0;
  const daysByCondition = Object.fromEntries(CONDITION_IDS.map((id) => [id, 0])) as Record<
    ConditionId,
    number
  >;
  const peakByLevel: Record<Level, number> = { 0: 0, 1: 0, 2: 0 };
  const deathsByLevel: Record<Level, number> = { 0: 0, 1: 0, 2: 0 };
  let peakActive = 0;
  let peakHospital = 0;
  let totalDeaths = 0;
  let world: PatchEpi = emptyEpi();
  let previous: PatchEpi | null = null;

  for (const day of recorded) {
    const snapshot = history.at(day);
    if (!snapshot) continue;
    world = aggregateFor(snapshot, "WORLD", tree);
    peakActive = Math.max(peakActive, activeOf(world));
    peakHospital = Math.max(peakHospital, world.h);
    totalDeaths = world.d;

    for (const level of LEVELS) {
      const state = aggregateFor(snapshot, LEVEL_AGGREGATES[level], tree);
      peakByLevel[level] = Math.max(peakByLevel[level], activeOf(state));
      deathsByLevel[level] = state.d;
    }

    // Day 0 is the start frame, not a played day, so it is not counted.
    if (day > 0) {
      const capacity = capacityOf(world, config, day);
      const load = capacity > 0 ? world.h / capacity : world.h > 0 ? Number.POSITIVE_INFINITY : 0;
      const previousLoad = previous && capacity > 0 ? previous.h / capacity : null;
      const trustGovernment = resolveTrust(config, "contact");
      const trustPublicHealth = resolveTrust(config, "medical");
      const strain = config.strain ?? 0;
      const condition = conditionOf({
        hospitalLoad: load,
        trustGovernment,
        trustPublicHealth,
        strain,
        cash: cashPressure({
          usDeaths: snapshot.aggregates.get("US")?.d ?? world.d,
          trust: trustGovernment,
          strain,
          relieved: cashRelieved(activeKinds(config, day)),
        }),
        deaths: world.d,
        deathsYesterday: previous?.d ?? 0,
        loadYesterday: previousLoad,
      });
      daysByCondition[condition.id] += 1;
    }
    previous = world;
  }

  return {
    days,
    peakActive,
    peakHospital,
    totalDeaths,
    daysByCondition,
    directives: directives.length,
    strainPeak: Math.round(config.strain ?? 0),
    // Proxy: the recovered share stands in for the mass-vaccinated coverage
    // until the engine tracks doses; see the task ruling.
    vaccineCoverage: world.r / Math.max(1, epiTotal(world)),
    levels: LEVELS.map((level) => ({
      level,
      deaths: deathsByLevel[level],
      peakActive: peakByLevel[level],
    })),
  };
}

/** Flatten the stats to CSV: metric,value then one row per statistic and level. */
export function statsToCsv(stats: RunStats): string {
  const rows: Array<[string, string | number]> = [
    ["days", stats.days],
    ["peak_active", stats.peakActive],
    ["peak_hospital", stats.peakHospital],
    ["total_deaths", stats.totalDeaths],
    ["directives", stats.directives],
    ["strain_peak", stats.strainPeak],
    ["vaccine_coverage", Number(stats.vaccineCoverage.toFixed(4))],
    ...CONDITION_IDS.map((id): [string, number] => [`days_${id}`, stats.daysByCondition[id]]),
    ...stats.levels.flatMap(
      (entry): Array<[string, number]> => [
        [`level_${entry.level}_deaths`, entry.deaths],
        [`level_${entry.level}_peak_active`, entry.peakActive],
      ],
    ),
  ];
  return ["metric,value", ...rows.map(([metric, value]) => `${metric},${value}`)].join("\n");
}
