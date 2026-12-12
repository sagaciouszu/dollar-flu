import { MODIFIER_STRENGTHS } from "@/sim/interventions";
import { type TrustTarget, trustTargetForKind } from "@/sim/resources";
import type {
  DirectiveId,
  DiseaseParams,
  InterventionKind,
  PatchId,
  SeverityProfile,
} from "@/sim/types";

/** A spectator-facing order: the intervention it applies and what it does. */
export interface Directive {
  id: DirectiveId;
  label: string;
  description: string;
  scope: "agency" | PatchId;
  intervention: { kind: InterventionKind; strength: number; days?: number };
  params?: Partial<DiseaseParams>;
  /**
   * Signed trust change, overriding the derived cost. Positive reassures the
   * public (guaranteeing deposits), negative is handled like any other cost.
   */
  trustDelta?: number;
  /** Signed strain change: negative relieves the city, positive adds pressure. */
  strainDelta?: number;
  /** Severity carried by the enacted measure: drives daily strain and fatigue. */
  severity?: SeverityProfile;
  /** Reservoir the trust cost is paid from; defaults by intervention kind. */
  trustTarget?: TrustTarget;
}

/** What an order costs. `strain` is reserved for a later social-cost stat. */
export interface DirectiveCost {
  trust?: number;
  strain?: number;
  /** Reservoir the trust cost is paid from; medical kinds use public health. */
  trustTarget?: TrustTarget;
}

/**
 * Every order carries a cost: a quarter of its positive effect. Contact
 * measures use their real modifier; measures the modifier table does not
 * price (travel, surge, banking) use a nominal effect so they still cost.
 */
export function directiveCost(directive: Directive): DirectiveCost {
  const trustTarget = directive.trustTarget ?? trustTargetForKind(directive.intervention.kind);
  const strain = directive.strainDelta === undefined ? {} : { strain: directive.strainDelta };
  if (directive.trustDelta !== undefined)
    return { trust: -directive.trustDelta, trustTarget, ...strain };
  const modifier = MODIFIER_STRENGTHS[directive.intervention.kind];
  const positive = modifier > 0 ? modifier * directive.intervention.strength : 0.2;
  return { trust: positive / 4, trustTarget, ...strain };
}

/** One directive per id, each mapping to an existing intervention kind. */
export const DIRECTIVES: Record<DirectiveId, Directive> = {
  "suspend-intl-travel": {
    id: "suspend-intl-travel",
    label: "Suspend international travel",
    description:
      "Agency-wide: border closure - international travel cut to 20% of normal; local contacts unchanged",
    scope: "agency",
    intervention: { kind: "travelIntl", strength: 1 },
  },
  "ground-domestic-travel": {
    id: "ground-domestic-travel",
    label: "Ground domestic travel",
    description:
      "Agency-wide: movement lockdown - domestic travel cut to 5% of normal, no direct contact effect",
    scope: "agency",
    intervention: { kind: "travelDomestic", strength: 1 },
  },
  "close-schools": {
    id: "close-schools",
    label: "Close schools and universities",
    description:
      "Agency-wide: close schools and universities - contacts down 14% at first, fading toward 6% as adherence slips",
    scope: "agency",
    intervention: { kind: "schoolClosure", strength: 0.7 },
  },
  "close-workplaces": {
    id: "close-workplaces",
    label: "Close non-essential workplaces",
    description:
      "Agency-wide: close non-essential workplaces - contacts down about 10%, fading toward 4%",
    scope: "agency",
    intervention: { kind: "workplace", strength: 0.7 },
  },
  "mask-up": {
    id: "mask-up",
    label: "Mandate masks",
    description:
      "Agency-wide: mandate masks in public - contacts down about 10%, and masks do not fatigue",
    scope: "agency",
    intervention: { kind: "masking", strength: 0.7 },
  },
  "isolate-cases": {
    id: "isolate-cases",
    label: "Isolate confirmed cases",
    description: "Agency-wide: isolate the sick - contacts down about 17%, fading toward 7%",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.7 },
  },
  "surge-beds": {
    id: "surge-beds",
    label: "Surge hospital beds",
    description: "Agency-wide: stand up emergency beds and staff - hospital capacity up 120%",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.8 },
    trustDelta: 0.03,
  },
  "bank-holiday": {
    id: "bank-holiday",
    label: "Declare a bank holiday",
    description:
      "Agency-wide: close the banks for 14 days - contacts down about 6%, cash runs short",
    scope: "agency",
    intervention: { kind: "bankHoliday", strength: 0.7, days: 14 },
  },
  "guarantee-deposits": {
    id: "guarantee-deposits",
    label: "Guarantee bank deposits",
    description:
      "Agency-wide: back every deposit - ends the bank run and draws hoarded cash back into circulation",
    scope: "agency",
    intervention: { kind: "depositGuarantee", strength: 1 },
    trustDelta: 0.05,
  },
  "address-city-major": {
    id: "address-city-major",
    label: "Address the nation",
    description:
      "Agency-wide: a prime-time address - a real restoration of trust and release of strain, still no contact effect",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: 0.1,
    strainDelta: -14,
  },
  "deploy-guard": {
    id: "deploy-guard",
    label: "Deploy the National Guard",
    description:
      "Agency-wide: troops on the streets - unrest suppressed now; strain, distrust and backlash for the rest of the run. Cannot be undone",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 1 },
    trustDelta: -0.15,
    strainDelta: 10,
    severity: { restriction: 3, enforcement: 1, legality: 2, coverage: 0.6 },
  },
  "public-address": {
    id: "public-address",
    label: "Address the city",
    description:
      "Agency-wide: a direct address - restores trust and eases strain, but does nothing about transmission on its own",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: 0.06,
    strainDelta: -8,
  },
  "limit-gatherings": {
    id: "limit-gatherings",
    label: "Limit gatherings",
    description:
      "Agency-wide: cap gatherings at 10 people - contacts down 42% at first, fading toward 17% as adherence slips",
    scope: "agency",
    intervention: { kind: "gatheringLimit", strength: 1 },
  },
  "order-lockdown": {
    id: "order-lockdown",
    label: "Order a lockdown",
    description:
      "Agency-wide: R3 hard lockdown - contacts down 55% at first, fading toward 22% as adherence slips",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 1 },
  },
  "impose-curfew": {
    id: "impose-curfew",
    label: "Impose a curfew",
    description:
      "Agency-wide: night curfew - contacts down 8% at first, fading toward 3% as adherence slips",
    scope: "agency",
    intervention: { kind: "curfew", strength: 1 },
  },
  "quarantine-arrivals": {
    id: "quarantine-arrivals",
    label: "Quarantine arrivals",
    description:
      "Agency-wide: hold arrivals in quarantine - travel held to 20% of normal; local contacts unchanged",
    scope: "agency",
    intervention: { kind: "travelQuarantine", strength: 1 },
  },
};

export function directiveById(id: DirectiveId): Directive {
  return DIRECTIVES[id];
}
