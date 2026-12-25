import type { DarkZoneInput } from "@/lib/dark-zone";
import { MODIFIER_STRENGTHS } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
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
  /**
   * The one order that climbs the Guard ladder down: the store hands the line
   * down one rung over GUARD_RECALL_DAYS instead of treating it as a measure.
   */
  recallGuard?: boolean;
  /**
   * The Dark Zone books this order moves, if any. The engine applies it on the
   * next step; the order's own trust and strain costs are the ones charged.
   */
  darkZone?: Omit<DarkZoneInput, "activeInside">;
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

/**
 * The severity an order actually carries: its own profile if authored,
 * otherwise the measure's. One act, one price, whichever event offered it.
 */
export function severityForDirective(directive: Directive): SeverityProfile | undefined {
  return directive.severity ?? MEASURES[directive.intervention.kind].severity;
}

export const DIRECTIVES: Record<DirectiveId, Directive> = {
  "suspend-intl-travel": {
    id: "suspend-intl-travel",
    label: "Close the international gates",
    description:
      "International travel falls to 20% of normal; local contact is unchanged. The city keeps mixing while the world stops arriving. It buys days, not safety, and the desk knows the difference.",
    scope: "agency",
    intervention: { kind: "travelIntl", strength: 1 },
  },
  "ground-domestic-travel": {
    id: "ground-domestic-travel",
    label: "Halt domestic movement",
    description:
      "Domestic travel drops to 5% of normal, with no direct effect on contact inside the city. The roads empty and the supply chain notices first. A hard order to sign, and a harder one to explain to the counties.",
    scope: "agency",
    intervention: { kind: "travelDomestic", strength: 1 },
  },
  "close-schools": {
    id: "close-schools",
    label: "Shut the schools and universities",
    description:
      "Contacts fall 27% at first, then creep back as adherence slips. The classrooms empty and the households absorb the children and the shift work that fed them. It is the measure people forgive first and resent longest.",
    scope: "agency",
    intervention: { kind: "schoolClosure", strength: 0.7 },
  },
  "close-workplaces": {
    id: "close-workplaces",
    label: "Clear non-essential workplaces",
    description:
      "Contacts fall about 15%, and less each week as people drift back to work. The city loses output it cannot invoice. The order protects the people who can stay home and burdens the ones who cannot.",
    scope: "agency",
    intervention: { kind: "workplace", strength: 0.7 },
  },
  "mask-up": {
    id: "mask-up",
    label: "Mandate masks in public",
    description:
      "Contacts fall about 21%, and unlike a curfew the masks do not tire of themselves. The cost is compliance, and compliance is uneven. It is the cheapest thing on this board and it still has to be enforced.",
    scope: "agency",
    intervention: { kind: "masking", strength: 0.7 },
  },
  "isolate-cases": {
    id: "isolate-cases",
    label: "Isolate the confirmed sick",
    description:
      "Contacts fall about 17%, easing toward 7% as the sick run out of rooms and the well-run out of patience. Every case isolated is a person moved off a couch. The beds and the courtesy are both finite.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.7 },
  },
  "surge-beds": {
    id: "surge-beds",
    label: "Stand up emergency beds",
    description:
      "Emergency beds and staff lift hospital capacity by 120%. The wards get the right to treat instead of triage, and the public takes a little comfort from it. The staff are borrowed from somewhere, and that somewhere is still on the map.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.8 },
    trustDelta: 0.03,
  },
  "bank-holiday": {
    id: "bank-holiday",
    label: "Call a bank holiday",
    description:
      "The banks close for 14 days and contacts fall about 6%. Cash runs short within the week, and the queues move from the counters to the corner stores. It slows the outbreak slightly and the economy faster.",
    scope: "agency",
    intervention: { kind: "bankHoliday", strength: 0.7, days: 14 },
  },
  "guarantee-deposits": {
    id: "guarantee-deposits",
    label: "Back every deposit",
    description:
      "The agency backs every deposit, and the bank run ends because the queue believes it cannot lose. Hoarded cash comes back into circulation. The promise steadies the street and leaves the desk holding the bill for everyone who stays honest.",
    scope: "agency",
    intervention: { kind: "depositGuarantee", strength: 1 },
    trustDelta: 0.09,
    severity: { restriction: 1, enforcement: 0, legality: 1, coverage: 0.6 },
  },
  "address-city-major": {
    id: "address-city-major",
    label: "Take prime time",
    description:
      "A prime-time address restores real trust and eases strain sharply, and does nothing to transmission on its own. People will remember the tone longer than the words. Sign it when there is something true to say, because the room only holds once.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: 0.1,
    strainDelta: -14,
  },
  "deploy-guard": {
    id: "deploy-guard",
    label: "Put the Joint Task Force on the streets",
    description:
      "The JTF takes the intersections: order-minded, less political than what comes next, and already stretched. Unrest falls while they stand, and the bill is distrust and strain for the rest of the run. The deployment cannot be lifted outright; a recall climbs it down one rung at a time.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.45 },
    trustDelta: -0.04,
    strainDelta: 3,
    severity: { restriction: 1, enforcement: 1, legality: 1, coverage: 0.2 },
  },
  "federalize-the-guard": {
    id: "federalize-the-guard",
    label: "Federalize the Guard",
    description:
      "The state Guard is federalized and the JTF becomes a command. More boots, more checkpoints, more legal cover - and a heavier hand on the same street. It replaces what stands; the earlier cost is already paid. It cannot be undone, only recalled one rung at a time.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.7 },
    trustDelta: -0.12,
    strainDelta: 10,
    severity: { restriction: 3, enforcement: 2, legality: 2, coverage: 0.5 },
  },
  "contract-the-line": {
    id: "contract-the-line",
    label: "Contract the line",
    description:
      "Private contractors fill the posts the Guard cannot. They are paid to hold, not to answer to the city, and their rules are written in a contract nobody on the block can read. Unrest is suppressed; the ledger grows on every side. It cannot be undone, only recalled one rung at a public price.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.85 },
    trustDelta: -0.18,
    strainDelta: 16,
    severity: { restriction: 4, enforcement: 2, legality: 2, coverage: 0.7 },
  },
  "renew-the-contract": {
    id: "renew-the-contract",
    label: "Renew the contract",
    description:
      "The company's terms are renewed for another term: the posts stay staffed, the invoice stays on the agency, and the annex gains a page nobody on the block will read. The line does not change; the desk does. The cheaper bill today is the one that keeps the line standing, and the line is not the city's. It cannot be undone except by a recall.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.85 },
    trustDelta: -0.03,
    strainDelta: 2,
    severity: { restriction: 4, enforcement: 2, legality: 2, coverage: 0.7 },
  },
  "lmb-runs-the-block": {
    id: "lmb-runs-the-block",
    label: "Let the Last Man Battalion run the block",
    description:
      "The mercenaries stop taking the city's orders and start giving their own. They hold the block better than anyone and answer to no one. What they enforce is order, and the order is theirs. This cannot be undone.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 1 },
    trustDelta: -0.25,
    strainDelta: 24,
    severity: { restriction: 5, enforcement: 3, legality: 3, coverage: 0.9 },
  },
  "order-mandatory-vax": {
    id: "order-mandatory-vax",
    label: "Order compulsory inoculation",
    description:
      "Compulsory vaccination cuts contacts 30%, and the trust and strain it costs are charged every day after. Some will accept the needle and never the order. This is the signature that ends the desk's welcome, and it cannot be undone. It may still be the right one.",
    scope: "agency",
    intervention: { kind: "mandatoryVax", strength: 1 },
    trustDelta: -0.2,
    strainDelta: 12,
    severity: { restriction: 3, enforcement: 3, legality: 3, coverage: 0.9 },
  },
  "declare-dark-zone": {
    id: "declare-dark-zone",
    label: "Seal the Dark Zone",
    description:
      "The heart of the city is sealed for good: contacts inside the line fall by half, travel is cut, and trust and strain pay for it for the rest of the run. It closes the normal-borough response and cannot be undone; the line does not reopen. The desk signs with the map in front of it and its coat already on.",
    scope: "agency",
    intervention: { kind: "darkZone", strength: 1 },
    trustDelta: -0.3,
    strainDelta: 15,
    severity: { restriction: 4, enforcement: 2, legality: 2, coverage: 1 },
  },
  "send-supplies": {
    id: "send-supplies",
    label: "Send supplies in",
    description:
      "Water, insulin and batteries are pushed through the checkpoint under JTF escort and the trucks turn back at the line. Trust rises a little with them; no one stays to help. The strain of feeding a sealed population does not leave with the trucks. Every crate delivered is a promise to deliver the next one.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: 0.02,
    strainDelta: 6,
    darkZone: { sendSupplies: true, gate: "supply" },
  },
  "pull-people-out": {
    id: "pull-people-out",
    label: "Pull people out",
    description:
      "An armoured run pulls who fits out through the gate, and the extracted are separated from the block. The gate keeps its people and loses their trust, and everyone left behind can count the seats. The run is the easy part; the returning truck is not.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.5, days: 7 },
    trustDelta: -0.05,
    strainDelta: 3,
    darkZone: { extract: true },
  },
  "tighten-the-seal": {
    id: "tighten-the-seal",
    label: "Post the landing curfew",
    description:
      "A curfew at the checkpoints, and the seal drawn tighter, suppress unrest while they hold, and trust falls the moment the order posts. No crews go in; the work is done at the line. The seal is tighter and the tenant is angrier. The same streets are there tomorrow.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.5 },
    trustDelta: -0.07,
    strainDelta: 8,
    darkZone: { gate: "sealed" },
  },
  "look-away": {
    id: "look-away",
    label: "Leave the zone to itself",
    description:
      "A short statement that says nothing and no new order: the zone is left to its own government. Strain and trust both pay for the silence. Abandonment is still a decision, and it has to be signed like one.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: -0.08,
    strainDelta: 10,
    darkZone: { neglect: true },
  },
  "public-address": {
    id: "public-address",
    label: "Speak to the city",
    description:
      "A direct address restores trust and eases strain, and does nothing about transmission on its own. It is the honest luxury on this board. Say what is known, say what is not, and promise no curve the desk cannot see.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1, days: 1 },
    trustDelta: 0.06,
    strainDelta: -8,
  },
  "limit-gatherings": {
    id: "limit-gatherings",
    label: "Cap the gatherings",
    description:
      "Gatherings cap at ten people, and contacts fall 42% at first, fading toward 17% as adherence slips. Weddings, funerals and court dates all become rooms that cannot hold everyone. It is one of the strongest levers here and it gets weaker every day it is held.",
    scope: "agency",
    intervention: { kind: "gatheringLimit", strength: 1 },
  },
  "order-lockdown": {
    id: "order-lockdown",
    label: "Order the hard lockdown",
    description:
      "A hard lockdown cuts contacts 55% at first, fading toward 22% as people run out of money and patience. It is the bluntest and best instrument on the board. Sign it knowing the fade is not a failure of the order but of the city's ability to stay indoors.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 1 },
  },
  "impose-curfew": {
    id: "impose-curfew",
    label: "Impose the night curfew",
    description:
      "A night curfew cuts contacts 8% at first, toward 3% as compliance thins. It costs little and does less, and the people who work nights pay most of it. Worth holding for the look of order, if the desk believes the look is worth anything.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 1 },
  },
  "quarantine-arrivals": {
    id: "quarantine-arrivals",
    label: "Quarantine the arrivals",
    description:
      "Arrivals are held in quarantine and travel stays at 20% of normal; local contact is unchanged. The airports become waiting rooms with lawyers. It keeps the next seed out and does nothing for the one already growing.",
    scope: "agency",
    intervention: { kind: "travelQuarantine", strength: 1 },
  },
  "hold-the-cordon": {
    id: "hold-the-cordon",
    label: "Keep the block sealed",
    description:
      "Public-health staff keep the block sealed, and contacts inside the line fall about 17%. The cost is consent, spent quietly, a door at a time. Nobody will thank the desk for a line that held.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.3 },
    trustDelta: -0.04,
    strainDelta: 4,
  },
  "guard-the-cordon": {
    id: "guard-the-cordon",
    label: "Put troops on the cordon",
    description:
      "Troops hold the cordon where public-health staff could not, and unrest is suppressed while they stand. Trust falls at once and strain rises behind it. The cordon cannot be lifted, only pushed further in.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.7 },
    trustDelta: -0.1,
    strainDelta: 7,
  },
  "widen-the-cordon": {
    id: "widen-the-cordon",
    label: "Push the line wider",
    description:
      "The line moves out four blocks, and contacts in the sealed area fall about 25%. More households are sealed, and the water queue grows longer than the street. Every block added is a family that did not ask to be inside.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.45 },
    trustDelta: -0.06,
    strainDelta: 6,
  },
  "withdraw-the-line": {
    id: "withdraw-the-line",
    label: "Pull the cordon down",
    description:
      "The cordon comes down and the block is told why. There is no direct contact effect, and the trust returned is real. So is the movement it allows, and the desk will see both in the count.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -8,
  },
  "requisition-the-morgue": {
    id: "requisition-the-morgue",
    label: "Take the morgue under order",
    description:
      "Cold storage and mortuary staff are taken under agency order, lifting hospital capacity about 75%. The morgue keeps its count and loses its name. The dead are not the ones who notice.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.5 },
    trustDelta: -0.02,
    strainDelta: 3,
  },
  "seal-the-morgue": {
    id: "seal-the-morgue",
    label: "Seal the morgue doors",
    description:
      "Families and press are kept out while the dead are handled under isolation rules, and contacts fall about 9%. The people who wanted only to see a face pay the cost. It is a small number with a long memory.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.35 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "open-the-morgue": {
    id: "open-the-morgue",
    label: "Admit families to the morgue",
    description:
      "Next of kin are admitted for identification, one at a time. There is no direct contact effect, trust returns and strain eases. The queue outside becomes the city's picture of the count, and the city will not look away from it.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.04,
    strainDelta: -6,
  },
  "expedite-burials": {
    id: "expedite-burials",
    label: "Ship the dead to Hart Island",
    description:
      "The dead go to Hart Island in sealed batches under isolation rules, and contacts fall about 19%. Families are told after the fact. Speed is the only courtesy left, and it is not one they asked for.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.8 },
    trustDelta: -0.07,
    strainDelta: 5,
  },
  "schools-as-wards": {
    id: "schools-as-wards",
    label: "Convert schools to wards",
    description:
      "School buildings become overflow wards, lifting hospital capacity about 68%. Classrooms are lost for the term, and the children carry the beds home in ways that will outlast it. The wards need this; the neighbourhood will remember it.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.45 },
    trustDelta: -0.03,
    strainDelta: 3,
  },
  "close-the-schools": {
    id: "close-the-schools",
    label: "Close every classroom",
    description:
      "Every school and university closes, and contacts fall about 23% at first before adherence slips. Instruction stops and childcare lands on the household. The order is quick and the consequences keep office hours.",
    scope: "agency",
    intervention: { kind: "schoolClosure", strength: 0.6 },
    trustDelta: -0.02,
    strainDelta: 2,
  },
  "hold-the-memorial": {
    id: "hold-the-memorial",
    label: "Attend the memorial",
    description:
      "The school gym opens for a public memorial, and the desk attends it. There is no direct contact effect, trust returns and strain eases. It is a crowd, and the desk signs that too.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: -5,
  },
  "requisition-the-gym": {
    id: "requisition-the-gym",
    label: "Take the gym for beds",
    description:
      "The school gym is taken for a surge ward before the memorial, lifting capacity about 53%. Families are turned away at the door. The beds are real and so is the door.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.35 },
    trustDelta: -0.03,
    strainDelta: 3,
  },
  "recognise-the-union": {
    id: "recognise-the-union",
    label: "Sit with the transit local",
    description:
      "The transit local is met, and its safety demands are put in writing. Trust returns and strain eases, and the demands now bind the agency. It is a signature that keeps working after the meeting.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -5,
  },
  "requisition-the-transit": {
    id: "requisition-the-transit",
    label: "Put transit under order",
    description:
      "The transit workforce is put under agency order to run essential routes, and contacts fall about 11%. The local is not consulted and will remember it. The trains run on a workforce that has been told it has no vote.",
    scope: "agency",
    intervention: { kind: "workplace", strength: 0.5 },
    trustDelta: -0.04,
    strainDelta: 4,
  },
  "pay-the-morgue-staff": {
    id: "pay-the-morgue-staff",
    label: "Pay the mortuary crews",
    description:
      "Hazard pay, a rotating shift and a chaplain lift capacity about 53%. The bill is real and the roster is short anyway. It is the cheapest way to keep people who should be allowed to leave.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.35 },
    trustDelta: 0.02,
  },
  "replace-the-morgue-staff": {
    id: "replace-the-morgue-staff",
    label: "Escort the morgue crews",
    description:
      "The Guard takes the morgue doors and the crews work under escort, suppressing unrest while it stands. Trust falls, and the crews are told they are a liability. There is no un-signing this, and no un-hearing it. The order cannot be lifted.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.08,
    strainDelta: 5,
  },
  "protect-the-nurse": {
    id: "protect-the-nurse",
    label: "Post a guard at her door",
    description:
      "The threat is named, a guard is posted at her door, and the reason is said aloud. There is no direct contact effect, public health trusts the desk a little more, and the crowd outside the hospital turns on it. The strain stays with the desk.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.02,
    trustTarget: "publicHealth",
    strainDelta: 4,
  },
  "name-the-nurse": {
    id: "name-the-nurse",
    label: "Give the crowd her name",
    description:
      "The crowd is given the name it is asking for, and the review runs its course. The street calms and strain eases, and one person carries it. Public health does not forgive the desk, and the quiet night was not earned.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: -0.1,
    trustTarget: "publicHealth",
    strainDelta: -6,
  },
  "close-the-market": {
    id: "close-the-market",
    label: "Shut the market",
    description:
      "The market shuts for fourteen days and vendors are paid from the relief fund, and contacts fall about 25%. The queue moves to the next open market. Nothing is solved; it is relocated with better manners.",
    scope: "agency",
    intervention: { kind: "gatheringLimit", strength: 0.6 },
    trustDelta: 0.02,
    strainDelta: 3,
  },
  "guard-the-market": {
    id: "guard-the-market",
    label: "Line the market with Guard",
    description:
      "The market stays open behind a Guard line while the stalls are checked, and unrest is suppressed while they stand. Trust falls and the crowd at the barrier grows. This cannot be undone, only staffed.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.07,
    strainDelta: 5,
  },
  "comply-with-the-court": {
    id: "comply-with-the-court",
    label: "Lift the named order",
    description:
      "The ruling is accepted, the named order lifted, and the reason published. Trust in the law returns, and so does the outbreak the order held. The desk does not get to keep the good half.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.06,
    strainDelta: -6,
  },
  "defy-the-court": {
    id: "defy-the-court",
    label: "Keep the order standing",
    description:
      "The order stays in force under emergency powers, and contacts fall about 19%. The ruling stands on the record and the appeal will cite it. It works, and it spends something the agency cannot print.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.35 },
    trustDelta: -0.08,
    strainDelta: 6,
  },
  "appeal-the-ruling": {
    id: "appeal-the-ruling",
    label: "File the appeal",
    description:
      "The appeal is filed and the order stays suspended while it runs. The law is respected and the days are not returned. It is the orderly way to lose time.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: -3,
  },
  "ignore-the-ruling": {
    id: "ignore-the-ruling",
    label: "Quietly keep the checkpoints",
    description:
      "The appeal runs and the checkpoints quietly stay, and contacts fall about 4%. The court is told nothing and will find out. A small gain, bought with a lie the record already holds.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.5 },
    trustDelta: -0.06,
    strainDelta: 5,
  },
  "brief-the-press": {
    id: "brief-the-press",
    label: "Open the daily briefing",
    description:
      "The daily briefing opens to every outlet and the count is answered. Trust returns and strain eases, and the count becomes a headline. The desk gives up control of the story to keep control of the number.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.05,
    strainDelta: -4,
  },
  "restrict-the-press": {
    id: "restrict-the-press",
    label: "Credential the pool only",
    description:
      "Only the pool is credentialed and the rest are held at the line, and contacts fall slightly. Trust falls now and the story runs anyway. The line is easy to draw and impossible to police quietly.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.3 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "embargo-the-count": {
    id: "embargo-the-count",
    label: "Hold the count",
    description:
      "The daily figures are held for seventy-two hours and a range is published instead. Panic eases and the gap becomes the story. The desk trades a number it can defend for a silence it cannot.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: -0.03,
    strainDelta: -3,
  },
  "publish-the-count": {
    id: "publish-the-count",
    label: "Publish the full count",
    description:
      "The full count goes out by borough with the morgue backlog named. Trust returns and strain rises, and the numbers do what numbers do in a crowd. Honesty is a policy for exactly as long as it is understood.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 1 },
    trustDelta: 0.03,
    strainDelta: 4,
    severity: { restriction: 1, enforcement: 0, legality: 0, coverage: 0.3 },
  },
  "take-in-the-family": {
    id: "take-in-the-family",
    label: "Move the family to isolation",
    description:
      "The family is moved into isolation housing and their contacts traced, and contacts fall about 10%. The neighbours see a door left open and draw their own conclusion. The desk does the right thing and the street writes the caption.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.4 },
    trustDelta: 0.04,
    strainDelta: 2,
  },
  "seal-the-building": {
    id: "seal-the-building",
    label: "Seal the entrance",
    description:
      "The building entrance is sealed with the family inside, and contacts fall about 17%. Nobody inside is told when the seal ends. The order is signed by the desk and lived by strangers.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.3 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "test-the-block": {
    id: "test-the-block",
    label: "Test every door",
    description:
      "Every door on the block is tested and positives are isolated at home, and contacts fall about 13%. The test is slow and the wait is not. The block will call it care; the desk knows it is arithmetic with a long queue.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.5 },
    trustDelta: 0.03,
    strainDelta: 2,
  },
  "guard-the-block": {
    id: "guard-the-block",
    label: "Checkpoint the block",
    description:
      "Guard checkpoints hold both ends of the block, suppressing unrest while they stand. Trust falls and the quiet is the reason it stays. It cannot be undone, only explained.",
    scope: "agency",
    intervention: { kind: "guardDeployment", strength: 0.5 },
    trustDelta: -0.09,
    strainDelta: 6,
  },
  "sign-the-compact": {
    id: "sign-the-compact",
    label: "Sign the community compact",
    description:
      "The block's clinics are funded, the committee gets a seat, and a liaison answers the phone at the desk. Strain falls because the work moves to people who were already doing it, and trust rises because the desk finally wrote it down. No checkpoint changes hands: the compact cannot hold a door, and it is the only order on this board that admits it.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.6 },
    trustDelta: 0.05,
    strainDelta: -8,
  },
  "open-hotel-wards": {
    id: "open-hotel-wards",
    label: "Take the hotel rooms",
    description:
      "1,400 hotel rooms become step-down wards staffed from the hospital pool, lifting capacity about 83%. Owners will send a bill and neighbours will notice. The beds arrive before the paperwork and outlast it.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.55 },
    trustDelta: -0.04,
    strainDelta: -3,
  },
  "fund-the-clinics": {
    id: "fund-the-clinics",
    label: "Pay the clinics",
    description:
      "The clinics that stayed open are paid to take overflow, with oxygen and staff, lifting capacity about 60%. The money moves fast, the oversight does not, and strain eases anyway. It is the shortest path from a desk to a patient that exists.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.4 },
    trustDelta: 0.05,
    strainDelta: -6,
  },
  "shelter-the-unsheltered": {
    id: "shelter-the-unsheltered",
    label: "House the unsheltered",
    description:
      "The street population is moved into armories and hotels with doors that lock, and contacts fall about 50% for the people housed. It is popular with no one for long. The bed is the easy half; the door that locks is the one that gets remembered.",
    scope: "agency",
    intervention: { kind: "isolation", strength: 0.5 },
    trustDelta: 0.03,
    strainDelta: -4,
  },
  "press-the-mint": {
    id: "press-the-mint",
    label: "Put cash back in the system",
    description:
      "Cash enters the system through a guaranteed facility, and the run slows while people believe the notes are backed. Confidence rises, and so does the bill. The desk prints a promise and calls it liquidity.",
    scope: "agency",
    intervention: { kind: "depositGuarantee", strength: 0.5 },
    trustDelta: 0.06,
  },
  "suspend-the-rent": {
    id: "suspend-the-rent",
    label: "Freeze the rent",
    description:
      "Rent and mortgage payments are suspended for ninety days. Strain falls sharply and trust rises, and the landlords become an opposition with lawyers. It buys the street a season and the agency a docket.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.5 },
    trustDelta: 0.08,
    strainDelta: -10,
    severity: { restriction: 2, enforcement: 1, legality: 1, coverage: 0.15 },
  },
  "amnesty-the-checkpoints": {
    id: "amnesty-the-checkpoints",
    label: "Lift the checkpoints",
    description:
      "The curfew and checkpoint stops are lifted for seven days. Strain falls and trust rises, and the ring gets a hole in it. The desk gets a calmer city and a wider outbreak, both within the week.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.4 },
    trustDelta: 0.06,
    strainDelta: -8,
  },
  "share-the-doses": {
    id: "share-the-doses",
    label: "Send doses where the rate is",
    description:
      "The next allocation goes to the boroughs with the highest attack rate instead of the best sites, and coverage rises where the outbreak is. The sites that lose doses will say so. Equity is a distribution decision with a press conference attached.",
    scope: "agency",
    intervention: { kind: "massVax", strength: 0.35 },
    trustDelta: 0.03,
  },
  "deputise-the-pharmacists": {
    id: "deputise-the-pharmacists",
    label: "Let pharmacies vaccinate",
    description:
      "Pharmacies can draw and give the vaccine under standing orders, and sites multiply. Each site is harder to audit. The city gets reach and the desk gets a list of people it cannot check.",
    scope: "agency",
    intervention: { kind: "massVax", strength: 0.3 },
    trustDelta: 0.02,
  },
  "restore-the-water": {
    id: "restore-the-water",
    label: "Repair the water mains",
    description:
      "Utility crews go to the broken mains and pump stations, lifting capacity about 45% as wards stop losing beds to closures. The repair is slow and visible, and strain eases with it. It is one of the few orders that produces a thing people can see.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.3 },
    trustDelta: 0.04,
    strainDelta: -5,
  },
  "dispatch-the-crews": {
    id: "dispatch-the-crews",
    label: "Send the crews to the grid",
    description:
      "Crews go into the failing grid, heat and water plants for twelve days. Integrity recovers and deferred upkeep clears while they work; the crews are exposed and the escort pulls on the wards. The lights come back a little and someone else's shift gets thinner.",
    scope: "agency",
    intervention: { kind: "utilityRepair", strength: 1, days: 12 },
    strainDelta: 3,
  },
  "requisition-the-generators": {
    id: "requisition-the-generators",
    label: "Take the generators",
    description:
      "Generators, fuel and pump capacity are taken where they stand, dropping pressure at once for ten days. The reserve outlasts the order: every system off nominal keeps recovering while the generators stay in city hands. Owners and public price the seizure in trust, and the desk keeps the receipt.",
    scope: "agency",
    intervention: { kind: "utilityRequisition", strength: 1, days: 10 },
    trustDelta: -0.05,
    strainDelta: 4,
  },
  "sign-the-mutual-aid": {
    id: "sign-the-mutual-aid",
    label: "Bind the city to mutual aid",
    description:
      "The city binds itself to other agencies and boroughs for shared crews. All three systems recover slowly for twenty days, the coordination is visible, and the shared load eases strain. It costs a little trust and returns a little resilience, a fair trade if the other signatures hold.",
    scope: "agency",
    intervention: { kind: "mutualAid", strength: 1, days: 20 },
    trustDelta: -0.02,
    strainDelta: -2,
  },
  "open-the-emergency-courts": {
    id: "open-the-emergency-courts",
    label: "Convene the emergency docket",
    description:
      "The emergency docket convenes in the boroughs and every ruling is published. Trust rises because orders can be contested. Some orders will be struck down, and the desk will miss them.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.6 },
    trustDelta: 0.06,
  },
  "recall-the-guard": {
    id: "recall-the-guard",
    label: "Stand the Guard down",
    description:
      "The line climbs down one rung over ten days, in public, and the checkpoints below are all that stand at the end of it. At the JTF rung this ends the deployment; above it, it buys back one stage and no more. The street reads the thinning before it feels it, and the desk owns the gap. Never offered at the battalion: that stage is not the desk's to recall.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.5 },
    trustDelta: -0.02,
    strainDelta: 5,
    recallGuard: true,
  },
  "publish-the-ward-list": {
    id: "publish-the-ward-list",
    label: "Post the ward list daily",
    description:
      "Beds, oxygen and deaths by ward go out every day. Trust rises because the numbers can be checked. They will also be read aloud by people who want the desk gone, and both readings are correct.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.35 },
    trustDelta: 0.05,
  },
  "publish-the-weekly-count": {
    id: "publish-the-weekly-count",
    label: "Post one total every Friday",
    description:
      "One total every Friday with the backlog line beside it. Two clerks keep it honest, and the number is read as a trend, not a day. Slower, steadier, and harder to lie about.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.4 },
    trustDelta: 0.05,
  },
  "hold-the-weekly-count": {
    id: "hold-the-weekly-count",
    label: "Keep the count inside",
    description:
      "The number stays inside the agencies until the backlog clears. The quiet is bought and the press will price it. It is a small delay the desk will defend, badly, at the next briefing.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.2 },
    trustDelta: -0.04,
    strainDelta: 2,
  },
  "renew-the-morgue-contract": {
    id: "renew-the-morgue-contract",
    label: "Keep the morgue contractor",
    description:
      "The contractor and its trailers stay for six months. Intake stays continuous and the city owns none of it. It keeps the count moving without anyone in the room having to look.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.3 },
    trustDelta: -0.02,
  },
  "take-the-trailers": {
    id: "take-the-trailers",
    label: "Buy the trailers",
    description:
      "The last four refrigerated trailers are bought and a crew hired. The city owns the cold chain and pays for it in staff. Ownership is slower and more honest than a contract, and it shows up on the roster every night.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.5 },
    trustDelta: -0.05,
    strainDelta: 3,
  },
  "open-the-docket": {
    id: "open-the-docket",
    label: "Hear every petition",
    description:
      "Every petition is heard and the record stays public. The court costs the vaccine site its floor and gains nothing visible, while trust in the law rises. The desk signs because the alternative is a city with no last door.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.5 },
    trustDelta: 0.06,
  },
  "seal-the-docket": {
    id: "seal-the-docket",
    label: "Hear only the mandates",
    description:
      "Only the mandate cases are heard; quarantine filings are held. The vaccine keeps its floor and the court stops being the last door. Trust falls, strain rises, and the quiet is legal, which is what makes it worse.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.4 },
    trustDelta: -0.06,
    strainDelta: 4,
  },
  "keep-the-crews": {
    id: "keep-the-crews",
    label: "Hold the crews on the grid",
    description:
      "Utility crews are held to the grid and the feeders. The lights stay scheduled and the heat list waits for winter. It is a decision to be coldest later, signed now, and the crews pay for it in hours.",
    scope: "agency",
    intervention: { kind: "utilityRepair", strength: 0.8 },
    strainDelta: 3,
  },
  "pull-the-crews": {
    id: "pull-the-crews",
    label: "Move the crews to the boilers",
    description:
      "Crews move to the boilers and the water plant before the cold. Heat comes back, the grid is scheduled again, trust rises a little and strain eases. Someone downstream will spend the night without power, and the desk will not learn their name.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.3 },
    trustDelta: 0.02,
    strainDelta: -4,
  },
  "keep-the-ward": {
    id: "keep-the-ward",
    label: "Staff the six wards",
    description:
      "The six wards are staffed with what is left. The beds stay, and the night shift runs one nurse to nine patients. Keeping it open is a choice to spend the staff instead of the beds.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.4 },
    strainDelta: 2,
  },
  "consolidate-the-ward": {
    id: "consolidate-the-ward",
    label: "Consolidate to one service",
    description:
      "One service, 214 staffed beds, six wards closed. The staff who stay get sleep, and the beds do not come back this year. It helps the people who remain and quietly decides who does not.",
    scope: "agency",
    intervention: { kind: "surge", strength: 0.15 },
    trustDelta: 0.02,
    strainDelta: -3,
  },
  "open-the-exits": {
    id: "open-the-exits",
    label: "Let the convoys leave",
    description:
      "The convoys leave with the test they have. Four thousand people get out, and the counties get a fight. The desk signs for the four thousand and will be answering for the counties.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.5 },
    trustDelta: 0.04,
  },
  "hold-the-exits": {
    id: "hold-the-exits",
    label: "Hold the convoys",
    description:
      "The convoys wait inside until the counties agree. The list waits and grows, and the bridges stay orderly. Order is kept by the people on the list, and they are keeping it politely.",
    scope: "agency",
    intervention: { kind: "lockdown", strength: 0.5 },
    trustDelta: -0.06,
    strainDelta: 5,
  },
  "mandate-the-booster": {
    id: "mandate-the-booster",
    label: "Order the booster",
    description:
      "A standing order requires every eligible resident to take the booster, and it cannot be lifted once signed. It reaches the unwilling and spends the last of the trust. The desk signs knowing the next briefing will be about this and nothing else.",
    scope: "agency",
    intervention: { kind: "mandatoryVax", strength: 0.5 },
    trustDelta: -0.12,
    strainDelta: 10,
    severity: { restriction: 3, enforcement: 2, legality: 3, coverage: 0.8 },
  },
  "end-the-campaign": {
    id: "end-the-campaign",
    label: "End the mass campaign",
    description:
      "The mass campaign stops and the doses go to the clinics. The willing keep coming and nobody is ordered. The desk gives up the herd and a little trust with it, and the city notices the gap.",
    scope: "agency",
    intervention: { kind: "massVax", strength: 0 },
    trustDelta: -0.02,
  },
  "end-the-emergency": {
    id: "end-the-emergency",
    label: "Sign the emergency over",
    description:
      "The definition is signed and the emergency orders expire. The city returns to its own budget and the surge beds to their owners. Ending it is popular, and the outbreak does not read the order.",
    scope: "agency",
    intervention: { kind: "reassurance", strength: 0.6 },
    trustDelta: 0.08,
  },
  "extend-the-emergency": {
    id: "extend-the-emergency",
    label: "Keep the emergency running",
    description:
      "The orders and the emergency money stay for four more months. The hospital keeps its surge and the courts keep their list. Trust slips, strain holds, and the desk chooses to remain responsible, which is not the same as being thanked.",
    scope: "agency",
    intervention: { kind: "curfew", strength: 0.6 },
    trustDelta: -0.05,
    strainDelta: 3,
  },
};

export function directiveById(id: DirectiveId): Directive {
  return DIRECTIVES[id];
}
