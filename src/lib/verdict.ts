import { type ConditionId, conditionOf } from "@/lib/condition";
import { consentOf } from "@/lib/legitimacy";
import { activeOf, emptyEpi, sumLeaves } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { directiveById, directiveCost } from "@/sim/directives";
import { epiTotal } from "@/sim/disease";
import type { History } from "@/sim/history";
import { activeKinds } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
import { cashPressure, cashRelieved } from "@/sim/money";
import { resolveTrust, type TrustTarget } from "@/sim/resources";
import type {
  DirectiveId,
  EventRecord,
  InterventionKind,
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
  finalStrain: number;
  immuneShare: number;
  levels: Array<{ level: Level; deaths: number; peakActive: number }>;
}

/** One issued order as the verdict ledger reads it; the store's DirectiveRecord satisfies it. */
export interface LedgerDirective {
  directiveId: DirectiveId;
  day: number;
  label: string;
  patch?: PatchId;
  level?: Level;
  trustTarget?: TrustTarget;
}

export interface RunStatsInput {
  history: History;
  tree: PatchTree;
  directives: ReadonlyArray<LedgerDirective>;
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
 * Immune share of the survivors: recovered over everyone still alive.
 * Deaths leave the denominator, so a run that stays with the outbreak can
 * reach the protected threshold instead of being capped by the toll.
 */
export function immuneShareOf(state: PatchEpi): number {
  return state.r / Math.max(1, epiTotal(state) - state.d);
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
 * only, so trust, strain and cash reuse the run config's values (strain
 * decays, so its run-end value is reported as the final strain) and the rest - bed load,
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
    finalStrain: Math.round(config.strain ?? 0),
    // The recovered share of the survivors is the immune share; the engine
    // does not track doses, and the dead cannot be protected.
    immuneShare: immuneShareOf(world),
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
    ["final_strain", stats.finalStrain],
    ["immune_share", Number(stats.immuneShare.toFixed(4))],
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

/**
 * The directives ledger: one row per issued order with the day, the order,
 * where it applied, what it cost and what the active curve did in the week
 * after it. The outcome is read from stored history - never re-simulated -
 * and falls back to the run's last frame when the week runs past the end.
 */
export interface DirectiveLedgerRow {
  key: string;
  day: number;
  label: string;
  target: string;
  cost: string;
  outcome: string;
}

export function directiveLedger(input: {
  history: History;
  tree: PatchTree;
  directives: ReadonlyArray<LedgerDirective>;
}): DirectiveLedgerRow[] {
  const recorded = input.history.days;
  const last = recorded[recorded.length - 1] ?? 0;
  const activeAt = (day: number): number | null => {
    const snapshot = input.history.at(day);
    if (!snapshot) return null;
    const world =
      snapshot.aggregates.get("WORLD") ?? sumLeaves(input.tree, snapshot.patches, "WORLD");
    return activeOf(world);
  };
  return [...input.directives]
    .sort((a, b) => a.day - b.day)
    .map((entry, index) => {
      const directive = directiveById(entry.directiveId);
      const cost = directiveCost(directive);
      const target = entry.patch
        ? (input.tree.nodes.get(entry.patch)?.name ?? entry.patch)
        : "AGENCY-WIDE";
      const before = activeAt(entry.day);
      const reviewDay = Math.min(entry.day + 7, last);
      const after = activeAt(reviewDay);
      let outcome = "NO RECORD";
      if (before !== null && after !== null) {
        if (reviewDay === entry.day) {
          outcome = "RUN ENDED SAME DAY";
        } else if (before === 0) {
          outcome =
            after === 0 ? "NO ACTIVE CASES" : `ACTIVE +${Math.round(after)} BY D${reviewDay}`;
        } else {
          const pct = Math.round(((after - before) / before) * 100);
          outcome = `ACTIVE ${pct > 0 ? "+" : ""}${pct}% BY D${reviewDay}`;
        }
      }
      const trustTarget = entry.trustTarget ?? cost.trustTarget ?? "government";
      return {
        key: `${entry.directiveId}-${entry.day}-${index}`,
        day: entry.day,
        label: entry.label,
        target,
        cost:
          cost.trust === undefined
            ? "NO COST"
            : `TRUST ${cost.trust > 0 ? "-" : "+"}${Math.abs(cost.trust).toFixed(2)} // ${trustTarget.toUpperCase()}`,
        outcome,
      };
    });
}

export type RunRank = "S" | "A" | "B" | "C" | "D";

export interface RankDimension {
  id: "lives" | "containment" | "legitimacy" | "trust" | "readiness";
  label: string;
  score: number;
}

export interface RunRanking {
  rank: RunRank;
  score: number;
  dimensions: RankDimension[];
  weakest: RankDimension;
}

/** Rank bands over the mean of the four dimension scores. */
export function rankForScore(score: number): RunRank {
  if (score >= 85) return "S";
  if (score >= 70) return "A";
  if (score >= 55) return "B";
  if (score >= 40) return "C";
  return "D";
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** 100 at zero, 0 at the ceiling: a lower-is-better dimension. */
const headroom = (value: number, ceiling: number): number =>
  Math.round(100 * (1 - Math.min(1, Math.max(0, value) / Math.max(1e-9, ceiling))));

/**
 * The rank rubric, documented so a verdict can be argued with: five
 * dimensions, each 0-100, and the rank is the band of their mean.
 *
 * - LIVES: 100 at no deaths, 0 at 1% of the population dead.
 * - CONTAINMENT: 100 at no active cases, 0 at a peak of 2% of the population.
 * - LEGITIMACY: consent - government trust less the coercion in force
 *   (see consentOf). Guard rungs lower it by construction.
 * - TRUST: final government trust as a percentage: belief in competence.
 * - READINESS: 100 with empty hospitals, 0 at peak occupancy of every bed.
 *
 * Legitimacy and trust are read apart on purpose: a competent occupation can
 * score one and lose the other. The competence dividend of a Guard rung
 * depends on the parked trust-recovery numbers and is not modeled yet.
 *
 * S >= 85, A >= 70, B >= 55, C >= 40, D below. The weakest dimension is the
 * lowest score, ties going to the earlier dimension in that order.
 */
export function runRanking(input: {
  stats: RunStats;
  config: RunConfig;
  population: number;
}): RunRanking {
  const { stats, config } = input;
  const population = Math.max(1, input.population);
  const capacity =
    (surgedCapacityPer100k(config.params, surgeOf(config, stats.days)) * population) / 1e5;
  const trust = resolveTrust(config, "contact");
  const consent = consentOf({
    trustGovernment: trust,
    entries: config.interventions,
    day: stats.days,
  });
  const dimensions: RankDimension[] = [
    { id: "lives", label: "LIVES", score: headroom(stats.totalDeaths, population * 0.01) },
    {
      id: "containment",
      label: "CONTAINMENT",
      score: headroom(stats.peakActive, population * 0.02),
    },
    {
      id: "legitimacy",
      label: "LEGITIMACY",
      score: Math.round(consent * 100),
    },
    {
      id: "trust",
      label: "TRUST",
      score: Math.round(clamp01(trust) * 100),
    },
    {
      id: "readiness",
      label: "READINESS",
      score: capacity > 0 ? headroom(stats.peakHospital, capacity) : 0,
    },
  ];
  const score = Math.round(
    dimensions.reduce((sum, dimension) => sum + dimension.score, 0) / dimensions.length,
  );
  const weakest = dimensions.reduce((worst, dimension) =>
    dimension.score < worst.score ? dimension : worst,
  );
  return { rank: rankForScore(score), score, dimensions, weakest };
}

const NEXT_RUN: Record<RankDimension["id"], string> = {
  lives:
    "Next run: protect the wards earlier. The death toll was the weakest line - surge beds before the hospital fills, not after.",
  containment:
    "Next run: cut contacts sooner. The peak case load was the weakest line - layer a gathering limit onto the school closure.",
  legitimacy:
    "Next run: spend consent more carefully. Legitimacy was the weakest line - every coercive order costs it, and only care or a court buys it back.",
  trust:
    "Next run: earn confidence back. Trust was the weakest line - restore order visibly and pair every restriction with a reassurance, like a deposit guarantee.",
  readiness:
    "Next run: build bed headroom. Occupancy was the weakest line - keep a surge measure ready before the wave, not during it.",
};

/** The one-line coaching note for the next run, from the weakest dimension. */
export function nextRunSuggestion(ranking: RunRanking): string {
  return NEXT_RUN[ranking.weakest.id];
}

const VERDICT_BY_RANK: Record<RunRank, string> = {
  S: "An exemplary campaign",
  A: "A strong campaign",
  B: "A costly hold",
  C: "A narrow survival",
  D: "A system that failed",
};

/** The verdict line: the rank's reading plus the dimension that decided it. */
export function verdictLine(ranking: RunRanking): string {
  return `${VERDICT_BY_RANK[ranking.rank]} - ${ranking.weakest.label.toLowerCase()} was the weakest line.`;
}

export interface PlaceToll {
  id: PatchId;
  name: string;
  deaths: number;
}

export interface NamedEvent {
  day: number;
  title: string;
  place: string;
}

export interface WhoPaid {
  totalDeaths: number;
  places: PlaceToll[];
  events: NamedEvent[];
}

/**
 * Who paid: the hardest-hit places from the final stored frame (deaths per
 * leaf, named from the tree) and the named transmissions that carried the
 * cost - danger and warning events that happened somewhere, latest last.
 */
export function whoPaid(input: {
  history: History;
  tree: PatchTree;
  events: ReadonlyArray<EventRecord>;
}): WhoPaid {
  const recorded = input.history.days;
  const last = recorded[recorded.length - 1] ?? 0;
  const snapshot = input.history.at(last);
  const places: PlaceToll[] = [];
  let totalDeaths = 0;
  if (snapshot) {
    for (const id of input.tree.leaves) {
      const state = snapshot.patches.get(id);
      if (!state || state.d <= 0) continue;
      places.push({ id, name: input.tree.nodes.get(id)?.name ?? id, deaths: state.d });
    }
    places.sort((a, b) => b.deaths - a.deaths);
    totalDeaths =
      snapshot.aggregates.get("WORLD")?.d ?? places.reduce((sum, p) => sum + p.deaths, 0);
  }
  const events: NamedEvent[] = input.events
    .filter(
      (event) =>
        event.patch !== undefined &&
        event.day <= last &&
        (event.severity === "danger" || event.severity === "warning"),
    )
    .slice(-6)
    .flatMap((event) => {
      const patch = event.patch;
      if (patch === undefined) return [];
      return [
        { day: event.day, title: event.title, place: input.tree.nodes.get(patch)?.name ?? patch },
      ];
    });
  return { totalDeaths, places: places.slice(0, 5), events };
}

/** The measures in force at run end, for the verdict's measures line. */
export function measuresUsed(
  config: RunConfig,
): Array<{ kind: InterventionKind; label: string; startDay: number; endDay?: number }> {
  return config.interventions.map((entry) => ({
    kind: entry.kind,
    label: MEASURES[entry.kind].label,
    startDay: entry.startDay,
    ...(entry.endDay === undefined ? {} : { endDay: entry.endDay }),
  }));
}
