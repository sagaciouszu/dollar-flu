import { DIRECTIVES } from "@/sim/directives";

/**
 * The Guard ladder as one authority state. All four rungs share a measure
 * kind, so the stage is read from the deployment's strength, never from the
 * event that set it: the cordon and the market install the same measure at
 * their own weights and continue the same chain.
 */
export const GUARD_LADDER = [
  "deploy-guard",
  "federalize-the-guard",
  "contract-the-line",
  "lmb-runs-the-block",
] as const;

export type GuardStageId = (typeof GUARD_LADDER)[number];

/** 0 JTF, 1 federalized, 2 contracted, 3 Last Man Battalion. */
export type GuardStage = 0 | 1 | 2 | 3;

export const GUARD_STAGE_NAME: Record<GuardStage, string> = {
  0: "JTF",
  1: "FEDERAL",
  2: "CONTRACT",
  3: "LMB",
};

export function guardStrengthOfStage(stage: GuardStage): number {
  return DIRECTIVES[GUARD_LADDER[stage]].intervention.strength;
}

/**
 * The rung a deployment strength sits on: the highest stage it reaches.
 * Null when no Guard measure stands. An intermediate strength (the cordon,
 * the market) reads as the rung it does not outgrow.
 */
export function guardStageOf(strength: number): GuardStage | null {
  if (strength <= 0) return null;
  let stage: GuardStage = 0;
  for (let index = 1; index < GUARD_LADDER.length; index += 1) {
    if (strength + 1e-9 >= guardStrengthOfStage(index as GuardStage)) stage = index as GuardStage;
  }
  return stage;
}

export function guardStageName(stage: GuardStage | null): string {
  return stage === null ? "NO LINE" : GUARD_STAGE_NAME[stage];
}

/**
 * Share of the full street suppression each rung buys. Concave on purpose:
 * the JTF already calms the block a little, and each later rung buys less
 * than its price in trust. The multipliers are the synthesis's proposed shape
 * (0.55 / 0.72 / 0.86 / 1.0), not swept numbers.
 */
export const GUARD_SUPPRESSION: Record<GuardStage, number> = {
  0: 0.55,
  1: 0.72,
  2: 0.86,
  3: 1,
};

/** Street suppression multiplier for a deployment strength; 0 when no Guard stands. */
export function guardSuppression(strength: number): number {
  const stage = guardStageOf(strength);
  return stage === null ? 0 : GUARD_SUPPRESSION[stage];
}
