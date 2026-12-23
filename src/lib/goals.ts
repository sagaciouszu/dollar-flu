import { kpis } from "@/lib/series";
import type { StatusKind } from "@/lib/status";
import { unrestOf } from "@/lib/unrest";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import type { History } from "@/sim/history";
import { activeModifiers, combinedModifier, vaccineProtection } from "@/sim/interventions";
import { resolveTrust } from "@/sim/resources";
import type { RunConfig } from "@/sim/types";

/**
 * The run's two standing objectives. They are graded from the numbers the
 * instruments already read - unrest and ward load for public safety, Rt and
 * the active share for the spread - never from a hand-set score.
 */
export type GoalId = "safety" | "spread";
export type GoalGrade = "HELD" | "PRESSED" | "FAILING";

export interface GoalReadout {
  id: GoalId;
  label: string;
  grade: GoalGrade;
  status: StatusKind;
  score: number;
  note: string;
}

export interface GoalInput {
  /** Hospital load against effective beds: 1 is full. */
  hospitalLoad: number;
  /** Unrest score 0-1+ from the civil-order read. */
  unrest: number;
  rt: number;
  /** Active cases over the population. */
  activeShare: number;
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const STATUS_OF_GRADE: Record<GoalGrade, StatusKind> = {
  HELD: "nominal",
  PRESSED: "alert",
  FAILING: "critical",
};

/** Three bands: held at 70, pressed at 40, failing below. */
export function gradeOf(score: number): GoalGrade {
  if (score >= 70) return "HELD";
  if (score >= 40) return "PRESSED";
  return "FAILING";
}

/** 100 with empty wards, 0 at 150% load. */
function loadScore(hospitalLoad: number): number {
  return 100 * (1 - clamp01(hospitalLoad / 1.5));
}

/** 100 with no unrest, 0 at full unrest. */
function calmScore(unrest: number): number {
  return 100 * (1 - clamp01(unrest));
}

/** 100 contained (Rt at or below 0.7), 0 at Rt 3. */
function rtScore(rt: number, activeShare: number): number {
  if (activeShare <= 0) return 100;
  return 100 * (1 - clamp01((rt - 0.7) / 2.3));
}

/** 100 with no active cases, 0 at 2% of the population active. */
function activeScore(activeShare: number): number {
  return 100 * (1 - clamp01(activeShare / 0.02));
}

export function runGoals(input: GoalInput): GoalReadout[] {
  const safety = Math.round(0.55 * loadScore(input.hospitalLoad) + 0.45 * calmScore(input.unrest));
  const spread = Math.round(
    0.5 * rtScore(input.rt, input.activeShare) + 0.5 * activeScore(input.activeShare),
  );
  const safetyGrade = gradeOf(safety);
  const spreadGrade = gradeOf(spread);
  return [
    {
      id: "safety",
      label: "PUBLIC SAFETY",
      grade: safetyGrade,
      status: STATUS_OF_GRADE[safetyGrade],
      score: safety,
      note: `${Math.round(input.unrest * 100)} unrest · ${Math.round(input.hospitalLoad * 100)}% wards`,
    },
    {
      id: "spread",
      label: "STOP THE SPREAD",
      grade: spreadGrade,
      status: STATUS_OF_GRADE[spreadGrade],
      score: spread,
      note: `Rt ${input.rt.toFixed(2)} · ${(input.activeShare * 100).toFixed(1)}% active`,
    },
  ];
}

/** The goals from the run's stored frames: the same numbers the verdict reads. */
export function goalsFromHistory({
  history,
  config,
}: {
  history: History;
  config: RunConfig;
}): GoalReadout[] {
  const recorded = history.days;
  const day = recorded[recorded.length - 1] ?? 0;
  const snapshot = history.at(day);
  if (!snapshot) return runGoals({ hospitalLoad: 0, unrest: 0, rt: 0, activeShare: 0 });
  const capacityPer100k = surgedCapacityPer100k(config.params, surgeOf(config, day));
  const params =
    capacityPer100k === config.params.capacityPer100k
      ? config.params
      : { ...config.params, capacityPer100k };
  const current = kpis(
    snapshot,
    "WORLD",
    params,
    combinedModifier(config, day),
    vaccineProtection(config, day),
  );
  const activeShare = current.active / Math.max(1, current.population);
  const unrest = unrestOf({
    strain: config.strain ?? 0,
    trustGovernment: resolveTrust(config, "contact"),
    activeShare,
    guardStrength: activeModifiers(config, day).guardDeployment ?? 0,
  });
  return runGoals({
    hospitalLoad: current.capacity > 0 ? current.hospitalized / current.capacity : 0,
    unrest: unrest.score,
    rt: current.rt,
    activeShare,
  });
}

/** One line for a verdict: both goals, in the order they are graded. */
export function goalsLine(goals: readonly GoalReadout[]): string {
  return goals.map((goal) => `${goal.label} ${goal.grade}`).join(" · ");
}

/** What each objective watches, for the briefing: the same two the verdict grades. */
export const GOAL_BRIEFS: Array<{ id: GoalId; label: string; text: string }> = [
  {
    id: "safety",
    label: "Public safety",
    text: "Ward load and civil calm. Full beds and unrest both press it, so a surge and a curfew each move it.",
  },
  {
    id: "spread",
    label: "Stop the spread",
    text: "Rt and the active share of the city. Rt at or below 0.7 is containment; above it, the outbreak is still growing.",
  },
];

/** How many objectives finished HELD: the one number the verdict leads with. */
export function objectivesMet(goals: readonly GoalReadout[]): number {
  return goals.filter((goal) => goal.grade === "HELD").length;
}
