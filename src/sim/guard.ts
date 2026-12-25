import { DIRECTIVES } from "@/sim/directives";
import type { Intervention } from "@/sim/types";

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

/**
 * The pressure each rung itself adds to the street, on top of the strain and
 * distrust it causes (owner call, 25 Dec: every level is increasing pressure
 * with its own compounding unrest behaviour). A known JTF on its own streets
 * reads as protection; a federal chain reads as outside rule; contractors,
 * paid to hold posts they do not answer for on the block, read as hired
 * force; the Last Man Battalion - in the synthesis a private military
 * company of former soldiers under Charles Bliss, the best-equipped
 * predator in the zone - reads as occupation: orders barked at people
 * treated as hostile combatants. `multiplier` compounds the underlying
 * grievance (strain + distrust), so the same suppression buys less calm the
 * hotter the street already is; `base` is the friction present even on a
 * quiet block. Proposed shape, not swept numbers.
 */
export const GUARD_UNREST_FRICTION: Record<GuardStage, { multiplier: number; base: number }> = {
  0: { multiplier: 0, base: 0 },
  1: { multiplier: 0.12, base: 0.02 },
  2: { multiplier: 0.22, base: 0.04 },
  3: { multiplier: 0.32, base: 0.06 },
};

/** How long a recall takes to hand the line down one rung. */
export const GUARD_RECALL_DAYS = 10;

/**
 * The escalation chain events and the rung each one offers from. A fall down
 * the ladder re-opens every offer at or above the new rung: the chain belongs
 * to the stage the line stands on, not to the run's history.
 */
export const GUARD_CHAIN_EVENTS: ReadonlyArray<{ id: string; stage: GuardStage }> = [
  { id: "guard-mandate", stage: 0 },
  { id: "guard-contract", stage: 1 },
  { id: "guard-renewal", stage: 2 },
  { id: "guard-lmb", stage: 2 },
];

/** Chain event ids a fall to `stage` re-opens; all of them when the line is gone. */
export function guardChainEventsToRearm(stage: GuardStage | null): string[] {
  const floor = stage ?? 0;
  return GUARD_CHAIN_EVENTS.filter((entry) => entry.stage >= floor).map((entry) => entry.id);
}

/** A contractor term, in days. A renewal restarts it; an expired one opens the battalion's door. */
export const GUARD_CONTRACT_TERM_DAYS = 30;

/**
 * The Guard entries after a recall order, or null when there is nothing this
 * order can do: no live Guard, a recall already in transition, or the Last Man
 * Battalion, which is not the desk's to recall. The old entry keeps standing
 * until the transition ends, so the street thins on the day the desk said it
 * would; a lower rung then starts, or nothing at all after the JTF.
 */
export function recalledGuardEntries(
  entries: readonly Intervention[],
  day: number,
): Intervention[] | null {
  const live = entries.filter(
    (entry) =>
      entry.kind === "guardDeployment" &&
      entry.startDay <= day &&
      (entry.endDay === undefined || day < entry.endDay),
  );
  if (live.length === 0) return null;
  if (live.some((entry) => entry.endDay !== undefined)) return null;
  const strength = Math.max(...live.map((entry) => entry.strength));
  const stage = guardStageOf(strength);
  if (stage === null || stage === 3) return null;
  const recallDay = day + GUARD_RECALL_DAYS;
  const nextStrength = stage === 0 ? 0 : guardStrengthOfStage((stage - 1) as GuardStage);
  const severity = live.find((entry) => entry.severity)?.severity;
  const liveSet = new Set(live);
  const kept = entries.map((entry) =>
    liveSet.has(entry) ? { ...entry, endDay: recallDay } : entry,
  );
  if (nextStrength === 0) return kept;
  return [
    ...kept,
    {
      kind: "guardDeployment" as const,
      startDay: recallDay,
      strength: nextStrength,
      ...(severity ? { severity } : {}),
    },
  ].sort((a, b) => a.startDay - b.startDay);
}
