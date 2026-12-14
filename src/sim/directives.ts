import { MODIFIER_STRENGTHS } from "@/sim/interventions";
import { type TrustTarget, trustTargetForKind } from "@/sim/resources";
import type {
  DirectiveId,
  DiseaseParams,
  InterventionKind,
  PatchId,
  SeverityProfile,
} from "@/sim/types";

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
  strainDelta?: number;
  severity?: SeverityProfile;
  trustTarget?: TrustTarget;
}

export interface DirectiveCost {
  trust?: number;
  strain?: number;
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
      "Agency-wide: back every deposit. The guarantee ends the bank run and draws hoarded cash back into circulation. The promise steadies the queue and leaves the desk holding the bill",
    scope: "agency",
    intervention: { kind: "depositGuarantee", strength: 1 },
    trustDelta: 0.05,
    severity: { restriction: 1, enforcement: 0, legality: 1, coverage: 0.6 },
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
  "order-mandatory-vax": {
    id: "order-mandatory-vax",
    label: "Mandate inoculation",
    description:
      "Agency-wide: compulsory vaccination - contacts down 30%; trust and strain paid for the rest of the run. Cannot be undone",
    scope: "agency",
    intervention: { kind: "mandatoryVax", strength: 1 },
    trustDelta: -0.2,
    strainDelta: 12,
    severity: { restriction: 3, enforcement: 3, legality: 3, coverage: 0.9 },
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
  "hold-the-cordon": {
    id: "hold-the-cordon",
    label: "Hold the cordon",
    description:
      "Agency-wide: keep the block sealed with public-health staff. Contacts inside the line fall about 17%. The cost is consent, spent quietly",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.3 },
    trustDelta: -0.04,
    strainDelta: 4,
  },
  "guard-the-cordon": {
    id: "guard-the-cordon",
    label: "Put the Guard on the line",
    description:
      "Agency-wide: troops hold the cordon where staff could not. Unrest is suppressed while they stand. Trust falls at once and strain rises behind it",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.7 },
    trustDelta: -0.1,
    strainDelta: 7,
  },
  "widen-the-cordon": {
    id: "widen-the-cordon",
    label: "Widen the cordon",
    description:
      "Agency-wide: extend the line by four blocks. Contacts fall about 25% in the sealed area. More households are sealed and the water queue grows",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.45 },
    trustDelta: -0.06,
    strainDelta: 6,
  },
  "withdraw-the-line": {
    id: "withdraw-the-line",
    label: "Withdraw the line",
    description:
      "Agency-wide: pull the cordon down and tell the block why. No direct contact effect. The trust it returns is real, and so is the movement it allows",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -8,
  },
  "requisition-the-morgue": {
    id: "requisition-the-morgue",
    label: "Requisition the morgue",
    description:
      "Agency-wide: take the cold storage and the mortuary staff under agency order. Hospital capacity rises about 75%. The morgue keeps its count and loses its name",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.5 },
    trustDelta: -0.02,
    strainDelta: 3,
  },
  "seal-the-morgue": {
    id: "seal-the-morgue",
    label: "Seal the morgue",
    description:
      "Agency-wide: close the morgue to families and press, and handle the dead under isolation rules. Contacts fall about 9%. The cost is paid by people who wanted only to see a face",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.35 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "open-the-morgue": {
    id: "open-the-morgue",
    label: "Open the morgue to families",
    description:
      "Agency-wide: admit next of kin for identification, one at a time. No direct contact effect. Trust returns, and the queue outside the door becomes the city's picture of the count",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.04,
    strainDelta: -6,
  },
  "expedite-burials": {
    id: "expedite-burials",
    label: "Expedite burials",
    description:
      "Agency-wide: move the dead to Hart Island in sealed batches under isolation rules. Contacts fall about 19%. The families are told after the fact",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.8 },
    trustDelta: -0.07,
    strainDelta: 5,
  },
  "schools-as-wards": {
    id: "schools-as-wards",
    label: "Turn schools into wards",
    description:
      "Agency-wide: convert school buildings into overflow wards. Hospital capacity rises about 68%. Classrooms are lost for the term and the children carry the beds home",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.45 },
    trustDelta: -0.03,
    strainDelta: 3,
  },
  "close-the-schools": {
    id: "close-the-schools",
    label: "Close the schools",
    description:
      "Agency-wide: close every school and university. Contacts fall about 23% at first and fade as adherence slips. Instruction stops and childcare lands on the household",
    scope: "agency",
    intervention: { kind: "schoolClosure", strength: 0.6 },
    trustDelta: -0.02,
    strainDelta: 2,
  },
  "hold-the-memorial": {
    id: "hold-the-memorial",
    label: "Hold the memorial",
    description:
      "Agency-wide: open the school gym for a public memorial and attend it. No direct contact effect. Trust returns, and the crowd is a crowd",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: -5,
  },
  "requisition-the-gym": {
    id: "requisition-the-gym",
    label: "Requisition the gym",
    description:
      "Agency-wide: take the school gym for a surge ward before the memorial. Hospital capacity rises about 53%. The families are turned away at the door",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.35 },
    trustDelta: -0.03,
    strainDelta: 3,
  },
  "recognise-the-union": {
    id: "recognise-the-union",
    label: "Recognise the union",
    description:
      "Agency-wide: sit with the transit local and put its safety demands in writing. No direct contact effect. Trust returns, and the demands bind the agency",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -5,
  },
  "requisition-the-transit": {
    id: "requisition-the-transit",
    label: "Requisition the transit",
    description:
      "Agency-wide: put the transit workforce under agency order and run essential routes. Contacts fall about 11%. The local is not consulted and will remember it",
    scope: "agency",
    intervention: { kind: "workplace", strength: 0.5 },
    trustDelta: -0.04,
    strainDelta: 4,
  },
  "pay-the-morgue-staff": {
    id: "pay-the-morgue-staff",
    label: "Pay the morgue staff",
    description:
      "Agency-wide: hazard pay, a rotating shift and a chaplain for the mortuary crews. Hospital capacity rises about 53%. The bill is real and the roster is short",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.35 },
    trustDelta: 0.02,
  },
  "replace-the-morgue-staff": {
    id: "replace-the-morgue-staff",
    label: "Replace the morgue staff",
    description:
      "Agency-wide: put the Guard on the morgue doors and work the crews under escort. Unrest is suppressed while they stand. Trust falls and the crews are told they are a liability",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.08,
    strainDelta: 5,
  },
  "protect-the-nurse": {
    id: "protect-the-nurse",
    label: "Protect the nurse",
    description:
      "Agency-wide: name the threat against the nurse, post a guard at her door and say why. No direct contact effect. The crowd outside the hospital turns on the desk",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.02,
    trustTarget: "publicHealth",
    strainDelta: 4,
  },
  "name-the-nurse": {
    id: "name-the-nurse",
    label: "Name the nurse",
    description:
      "Agency-wide: give the crowd the name it is asking for and let the review run its course. No direct contact effect. The street calms and one person carries it",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: -0.1,
    trustTarget: "publicHealth",
    strainDelta: -6,
  },
  "close-the-market": {
    id: "close-the-market",
    label: "Close the market",
    description:
      "Agency-wide: shut the market for fourteen days and pay the vendors from the relief fund. Contacts fall about 25%. The queue moves to the next open market",
    scope: "agency",
    intervention: { kind: "gatheringLimit", strength: 0.6 },
    trustDelta: 0.02,
    strainDelta: 3,
  },
  "guard-the-market": {
    id: "guard-the-market",
    label: "Guard the market",
    description:
      "Agency-wide: keep the market open behind a Guard line and check the stalls. Unrest is suppressed while they stand. Trust falls and the crowd at the barrier grows",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.07,
    strainDelta: 5,
  },
  "comply-with-the-court": {
    id: "comply-with-the-court",
    label: "Comply with the court",
    description:
      "Agency-wide: accept the ruling, lift the order it names and publish the reason. No direct contact effect. Trust in the law returns, and so does the outbreak the order held",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.06,
    strainDelta: -6,
  },
  "defy-the-court": {
    id: "defy-the-court",
    label: "Defy the court",
    description:
      "Agency-wide: keep the order in force under emergency powers. Contacts fall about 19%. The ruling stands on the record and the appeal will cite it",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.35 },
    trustDelta: -0.08,
    strainDelta: 6,
  },
  "appeal-the-ruling": {
    id: "appeal-the-ruling",
    label: "Appeal the ruling",
    description:
      "Agency-wide: file the appeal and leave the order suspended while it runs. No direct contact effect. The law is respected and the days are not returned",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: -3,
  },
  "ignore-the-ruling": {
    id: "ignore-the-ruling",
    label: "Ignore the ruling",
    description:
      "Agency-wide: let the appeal run and quietly keep the checkpoints. Contacts fall about 4%. The court is told nothing and will find out",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.5 },
    trustDelta: -0.06,
    strainDelta: 5,
  },
  "brief-the-press": {
    id: "brief-the-press",
    label: "Brief the press",
    description:
      "Agency-wide: open the daily briefing to every outlet and answer the count. No direct contact effect. Trust returns, and the count becomes a headline",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -4,
  },
  "restrict-the-press": {
    id: "restrict-the-press",
    label: "Restrict the press",
    description:
      "Agency-wide: credential only the pool and hold the rest at the line. Contacts fall slightly. Trust falls now and the story runs anyway",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.3 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "embargo-the-count": {
    id: "embargo-the-count",
    label: "Embargo the count",
    description:
      "Agency-wide: hold the daily figures for seventy-two hours and publish a range instead. No direct contact effect. Panic eases and the gap becomes the story",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: -0.03,
    strainDelta: -3,
  },
  "publish-the-count": {
    id: "publish-the-count",
    label: "Publish the count",
    description:
      "Agency-wide: release the full count by borough, with the morgue backlog named. No direct contact effect. Trust returns, and the numbers do what numbers do in a crowd",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: 4,
  },
  "take-in-the-family": {
    id: "take-in-the-family",
    label: "Take in the family",
    description:
      "Agency-wide: move the family into isolation housing and trace their contacts. Contacts fall about 10%. The neighbours see a door left open and draw their own conclusion",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.4 },
    trustDelta: 0.04,
    strainDelta: 2,
  },
  "seal-the-building": {
    id: "seal-the-building",
    label: "Seal the building",
    description:
      "Agency-wide: seal the building entrance with the family inside. Contacts fall about 17%. Nobody inside is told when the seal ends",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.3 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "test-the-block": {
    id: "test-the-block",
    label: "Test the block",
    description:
      "Agency-wide: test every door on the block and isolate the positives at home. Contacts fall about 13%. The test is slow, and the wait is not",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.5 },
    trustDelta: 0.03,
    strainDelta: 2,
  },
  "guard-the-block": {
    id: "guard-the-block",
    label: "Guard the block",
    description:
      "Agency-wide: set a Guard checkpoint at both ends of the block and hold it. Unrest is suppressed while they stand. Trust falls and the quiet is the reason it stays",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.09,
    strainDelta: 6,
  },
};

export function directiveById(id: DirectiveId): Directive {
  return DIRECTIVES[id];
}
