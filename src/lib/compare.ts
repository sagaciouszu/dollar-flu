import { autoResponseStep, isDetected } from "@/lib/auto-response";
import { applyIntervention } from "@/lib/interventions";
import { activeOf, emptyEpi } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import { OutbreakEngine } from "@/sim/engine";
import { HORIZON_DAYS } from "@/sim/interventions";
import type { PatchTree, RunConfig } from "@/sim/types";

export interface RunSummary {
  peakHospitalized: number;
  deaths: number;
  attackRate: number;
  daysToPeak: number;
  contained: boolean;
  /** Daily hospitalized counts, for overlaid charts. */
  hospitalizedSeries: number[];
}

export interface CompareResult {
  a: RunSummary;
  b: RunSummary;
  /** Positive means B did better than A. */
  deltas: {
    deathsAverted: number;
    peakReduction: number;
    attackRateDelta: number;
  };
}

export function summarizeRun(
  tree: PatchTree,
  config: RunConfig,
  horizon = Math.min(HORIZON_DAYS, 365),
): RunSummary {
  const engine = new OutbreakEngine(tree, config);
  let current = config;
  let detectedDay: number | null = null;
  let peak = 0;
  let daysToPeak = 0;
  const hospitalizedSeries: number[] = [];

  for (let day = 0; day < horizon; day++) {
    engine.step();
    const snapshot = engine.snapshot();
    if (detectedDay === null && isDetected(snapshot)) detectedDay = engine.day;
    const step = autoResponseStep(current, engine.day, snapshot, detectedDay);
    if (step) {
      current = applyIntervention(current, step.kind, step.startDay, step.strength);
      engine.setInterventions(current.interventions);
    }
    const us = snapshot.aggregates.get("US") ?? emptyEpi();
    hospitalizedSeries.push(us.h);
    if (us.h > peak) {
      peak = us.h;
      daysToPeak = engine.day;
    }
  }

  const world = engine.snapshot().aggregates.get("WORLD") ?? emptyEpi();
  const total = Math.max(1, epiTotal(world));
  return {
    peakHospitalized: peak,
    deaths: world.d,
    attackRate: (total - world.s) / total,
    daysToPeak,
    contained: activeOf(world) < 1,
    hospitalizedSeries,
  };
}

export function compareRuns(
  tree: PatchTree,
  a: RunConfig,
  b: RunConfig,
  horizon?: number,
): CompareResult {
  const summaryA = summarizeRun(tree, a, horizon);
  const summaryB = summarizeRun(tree, b, horizon);
  return {
    a: summaryA,
    b: summaryB,
    deltas: {
      deathsAverted: summaryA.deaths - summaryB.deaths,
      peakReduction: summaryA.peakHospitalized - summaryB.peakHospitalized,
      attackRateDelta: summaryA.attackRate - summaryB.attackRate,
    },
  };
}
