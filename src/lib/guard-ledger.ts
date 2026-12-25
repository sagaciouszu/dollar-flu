import { unrestOf } from "@/lib/unrest";
import { directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { type GuardStage, guardStageName, guardStageOf } from "@/sim/guard";
import { strainPerDay } from "@/sim/severity";
import type { DirectiveId } from "@/sim/types";

/**
 * The three lines a Guard order owes the player before it is signed: what
 * stands now, what the order changes, and what it ends for good. They are
 * sentences about authority, not a tooltip of modifiers - the telegraph already
 * carries the numbers, and this carries the meaning.
 */
export interface GuardLedger {
  now: string;
  after: string;
  foreclosed: string;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const pct = (value: number): string => `${Math.round(value * 100)}%`;
const street = (unrest: ReturnType<typeof unrestOf>): string =>
  `${unrest.label.toLowerCase()} ${unrest.score.toFixed(2)}`;

/**
 * What each rung forecloses, said as the authority it ends. The trust line
 * notes the parked recovery: no order in this run gives the trust back, so the
 * ledger must not imply one does.
 */
const FORECLOSED: Record<GuardStage, string> = {
  0: "The deployment is permanent except by recall: one rung down over ten days, at a public price, and never from the battalion. The trust it spends does not come back on its own.",
  1: "Unilateral recall is gone: the Guard answers to a federal chain, and the desk keeps a liaison's seat.",
  2: "The line stops being the city's: a contractor's rules, a recurring bill, and incidents the desk answers for but does not command.",
  3: "Civilian control ends: the battalion answers to no authority that can reach the block with a relief column.",
};

export function guardLedger(input: {
  directiveId: DirectiveId;
  trustGovernment: number;
  trustPublicHealth: number;
  strain: number;
  activeShare: number;
  /** The Guard strength standing now, 0 when none. */
  guardStrength: number;
}): GuardLedger | null {
  const directive = directiveById(input.directiveId);
  if (directive.intervention.kind !== "guardDeployment") return null;

  const cost = directiveCost(directive);
  const target = cost.trustTarget ?? directive.trustTarget ?? "government";
  const trustBefore = target === "publicHealth" ? input.trustPublicHealth : input.trustGovernment;
  const trustAfter = clamp01(trustBefore - (cost.trust ?? 0));
  const strainAfter = Math.max(0, input.strain + (cost.strain ?? 0));
  const severity = severityForDirective(directive);
  const daily = severity ? strainPerDay({ severity }) : 0;
  const stageBefore = guardStageOf(input.guardStrength);
  const stageAfter = guardStageOf(directive.intervention.strength) ?? 0;
  const governmentAfter = target === "government" ? trustAfter : input.trustGovernment;

  const before = unrestOf({
    strain: input.strain,
    trustGovernment: input.trustGovernment,
    activeShare: input.activeShare,
    guardStrength: input.guardStrength,
  });
  const afterUnrest = unrestOf({
    strain: strainAfter,
    trustGovernment: governmentAfter,
    activeShare: input.activeShare,
    guardStrength: directive.intervention.strength,
  });

  const now =
    stageBefore === null
      ? `No Guard measure stands. Government trust ${pct(input.trustGovernment)}, strain ${Math.round(input.strain)}, the street ${street(before)}.`
      : `The line stands at ${guardStageName(stageBefore)}. Government trust ${pct(input.trustGovernment)}, strain ${Math.round(input.strain)}, the street ${street(before)}.`;
  const stageText =
    stageBefore === null
      ? `The line goes up at ${guardStageName(stageAfter)}`
      : stageAfter === stageBefore
        ? `The line stays at ${guardStageName(stageAfter)}`
        : `The line moves to ${guardStageName(stageAfter)}`;
  const after = `${stageText}. ${target === "publicHealth" ? "Public-health" : "Government"} trust ${pct(trustBefore)} → ${pct(trustAfter)}, strain ${Math.round(input.strain)} → ${Math.round(strainAfter)}${daily > 0 ? ` then +${daily.toFixed(2)} a day` : ""}, the street ${street(before)} → ${street(afterUnrest)}.`;

  return { now, after, foreclosed: FORECLOSED[stageAfter] };
}
