import { DARK_ZONE, type DarkZoneReading } from "@/lib/dark-zone";
import { applyIntervention } from "@/lib/interventions";
import { surgedCapacityPer100k } from "@/sim/capacity";
import {
  type Directive,
  directiveById,
  directiveCost,
  severityForDirective,
} from "@/sim/directives";
import { GUARD_RECALL_DAYS, guardStageOf } from "@/sim/guard";
import { combinedModifier, vaccineProtection } from "@/sim/interventions";
import { MEASURES, MODIFIER_STRENGTHS } from "@/sim/model/measures";
import { patchRt } from "@/sim/rt";
import { travelScaleFor } from "@/sim/travel";
import type {
  DirectiveId,
  DiseaseParams,
  InterventionKind,
  PatchEpi,
  RunConfig,
} from "@/sim/types";
import { UTILITY_RELIEF_CREDIT } from "@/sim/utilities";

/**
 * What one order does before it is committed: its effect, its cost, when it
 * lands, and whether it is a permanent standing order or a temporary measure.
 * The dossier renders this anatomy for every action so a choice is never a
 * surprise.
 */
export interface ChoicePreview {
  /** A real directive, or a namespaced key for a preview that is not an order. */
  directiveId: DirectiveId | `dispatch-token:${string}`;
  label: string;
  effect: string;
  cost: string;
  forecast: string;
  permanent: boolean;
  disabledReason: string | null;
}

/**
 * Standing orders are the rare declarations that change the rules of the run
 * and cannot be re-decided. Irreversibility is separate and enforced by the
 * store: a permanent kind cannot be lifted, while other standing orders can
 * still be ended later.
 */
export const STANDING_ORDERS: ReadonlySet<DirectiveId> = new Set([
  "order-lockdown",
  "deploy-guard",
  "order-mandatory-vax",
  "declare-dark-zone",
  "mandate-the-booster",
]);

const TRAVEL_KINDS: ReadonlySet<InterventionKind> = new Set([
  "travelIntl",
  "travelDomestic",
  "travelQuarantine",
]);

const percent = (share: number): number => Math.max(0, Math.round(share * 100));

/** The registry's contact, travel or capacity number for a measure, as a percent. */
function effectOf(kind: InterventionKind, strength: number, params: DiseaseParams): string {
  const measure = MEASURES[kind];
  const parts: string[] = [];
  if (measure.travelAtFull !== undefined) {
    parts.push(`TRAVEL -${percent(measure.travelAtFull * strength)}%`);
  } else if (kind === "travelIntl") {
    parts.push(`TRAVEL -${percent(1 - travelScaleFor(0, strength))}%`);
  } else if (kind === "travelDomestic") {
    parts.push(`TRAVEL -${percent(1 - travelScaleFor(1, strength))}%`);
  }
  if (kind === "surge") {
    const base = params.capacityPer100k;
    const gain = base > 0 ? surgedCapacityPer100k(params, strength) / base - 1 : 0;
    parts.push(`CAPACITY +${percent(gain)}%`);
  }
  const contact = MODIFIER_STRENGTHS[kind] * strength;
  if (contact > 0) parts.push(`CONTACT -${percent(contact)}%`);
  const relief = UTILITY_RELIEF_CREDIT[kind];
  if (relief !== undefined) parts.push(`GRID RELIEF +${percent(relief * strength)}%`);
  return parts.length > 0 ? parts.join(" // ") : "NO DIRECT CONTACT EFFECT";
}

/** Whether a kind carries a contact, travel or capacity effect at all. */
function hasEffect(kind: InterventionKind): boolean {
  return (
    MODIFIER_STRENGTHS[kind] > 0 ||
    MEASURES[kind].travelAtFull !== undefined ||
    TRAVEL_KINDS.has(kind) ||
    kind === "surge"
  );
}

/** The cost line: trust from its reservoir, then strain when one is charged. */
function costOf(directive: Directive): string {
  const cost = directiveCost(directive);
  const parts: string[] = [];
  if (cost.trust !== undefined) {
    const target = (cost.trustTarget ?? "government").toUpperCase();
    const sign = cost.trust > 0 ? "-" : "+";
    parts.push(`TRUST ${sign}${Math.abs(cost.trust).toFixed(2)} // ${target}`);
  }
  if (cost.strain !== undefined) parts.push(`STRAIN +${cost.strain}`);
  return parts.length > 0 ? parts.join(" // ") : "NO COST";
}

/**
 * When the order lands. Measures act at once and then fatigue: the registry's
 * half-life is the horizon worth naming. Travel and cash controls are one-off
 * acts with no fatigue curve, so they read as immediate.
 */
function forecastOf(kind: InterventionKind): string {
  const measure = MEASURES[kind];
  if (TRAVEL_KINDS.has(kind) || measure.family === "finance") return "IMMEDIATE";
  if (!Number.isFinite(measure.fatigueHalfLifeDays)) return "IMMEDIATE";
  return `HALF-LIFE ~${Math.round(measure.fatigueHalfLifeDays)}D`;
}

/**
 * The exact immediate Rt move of one order: the engine's own modifier math on
 * a hypothetical config, not a re-implementation. Null when the order carries
 * no contact effect (travel, capacity, finance), where Rt is the wrong promise.
 */
export function rtPreview(
  directiveId: DirectiveId,
  config: RunConfig,
  day: number,
  state: PatchEpi,
  population: number,
): { before: number; after: number } | null {
  const directive = directiveById(directiveId);
  const { kind, strength, days } = directive.intervention;
  if (MODIFIER_STRENGTHS[kind] <= 0) return null;
  const before = patchRt(
    state,
    population,
    config.params,
    combinedModifier(config, day),
    vaccineProtection(config, day),
  );
  const next = applyIntervention(
    config,
    kind,
    day,
    strength,
    days ? day + days : undefined,
    severityForDirective(directive),
  );
  const after = patchRt(
    state,
    population,
    config.params,
    combinedModifier(next, day),
    vaccineProtection(next, day),
  );
  return { before, after };
}

/**
 * What one order would do, priced against the books the caller already holds.
 * `books` is the Dark Zone reading when it is known: an extraction needs
 * three supplies to spend, and the issue path refuses it below that, so the preview must
 * say so before the player commits. Undefined means the caller does not know
 * the books and the preview makes no promise about them; null means the cordon
 * does not stand, which is the same as zero supplies for an extraction.
 */
export function previewDirective(
  directiveId: DirectiveId,
  config: RunConfig,
  books?: DarkZoneReading | null,
): ChoicePreview {
  const directive = directiveById(directiveId);
  const permanent = STANDING_ORDERS.has(directiveId);
  // A standing order already in force cannot be decided again: it is permanent.
  // Measures stay available because renewing one is a legitimate new cost.
  const inForce = config.interventions.some(
    (entry) => entry.kind === directive.intervention.kind && entry.endDay === undefined,
  );
  // The one order that spends the Dark Zone's supplies: refused below the
  // extraction cost by the issue path, so it is disabled here with the reason.
  const extraction = directive.darkZone?.extract === true;
  const extractionUnpaid =
    extraction && books !== undefined && (books?.supplies ?? 0) < DARK_ZONE.extractCost;
  // The recall is the one order that changes a permanent measure: its effect
  // is the transition, and the battalion stage refuses it.
  const recall = directive.recallGuard === true;
  const guardStrength = config.interventions
    .filter((entry) => entry.kind === "guardDeployment")
    .reduce((highest, entry) => Math.max(highest, entry.strength), 0);
  const battalion = recall && guardStageOf(guardStrength) === 3;
  return {
    directiveId,
    label: directive.label,
    effect: recall
      ? `GUARD -1 RUNG IN ${GUARD_RECALL_DAYS} DAYS`
      : effectOf(directive.intervention.kind, directive.intervention.strength, config.params),
    cost: costOf(directive),
    forecast: recall ? "TRANSITION" : forecastOf(directive.intervention.kind),
    permanent,
    disabledReason:
      permanent && inForce
        ? "STANDING ORDER IN FORCE"
        : extractionUnpaid
          ? "EXTRACTION NEEDS 3 SUPPLIES"
          : recall && guardStrength <= 0
            ? "NO GUARD STANDS"
            : battalion
              ? "THE BATTALION IS NOT YOURS TO RECALL"
              : null,
  };
}

/**
 * Guards the choice menu: an event must offer at least one action, never the
 * same action twice, and every action must change something - a contact,
 * travel or capacity effect, or a trust/strain cost. A choice that only
 * consumes time is a bug, not a decision.
 */
export function choiceLint(actions: DirectiveId[]): string[] {
  const errors: string[] = [];
  if (actions.length === 0) errors.push("no actions to choose from");
  const seen = new Set<DirectiveId>();
  for (const id of actions) {
    if (seen.has(id)) {
      errors.push(`duplicate action: ${id}`);
      continue;
    }
    seen.add(id);
    const directive = directiveById(id);
    const cost = directiveCost(directive);
    const hasCost = (cost.trust ?? 0) !== 0 || (cost.strain ?? 0) > 0;
    if (!hasEffect(directive.intervention.kind) && !hasCost) {
      errors.push(`${id}: no effect and no cost`);
    }
  }
  return errors;
}
