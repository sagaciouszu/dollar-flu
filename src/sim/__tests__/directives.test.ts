import { BRANCHES } from "@/data/threads";
import { DIRECTIVES, directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { DEFAULT_EVENTS } from "@/sim/events";
import { MEASURES } from "@/sim/model/measures";
import { STORIES } from "@/sim/stories";

it("registers one complete directive per id", () => {
  for (const [key, directive] of Object.entries(DIRECTIVES)) {
    expect(directive.id).toBe(key);
    expect(directive.label.length).toBeGreaterThan(0);
    expect(directive.description.length).toBeGreaterThan(0);
    expect(directive.intervention.strength).toBeGreaterThanOrEqual(0);
    expect(directive.intervention.strength).toBeLessThanOrEqual(1);
    expect(directiveById(directive.id)).toBe(directive);
  }
});

it("prices one act the same however it is ordered", () => {
  // The measure carries the default severity of the act; an order inherits it
  // unless it declares its own. Two guard orders that declare nothing must not
  // differ because one was offered by a different event.
  for (const directive of Object.values(DIRECTIVES)) {
    const measure = MEASURES[directive.intervention.kind];
    const resolved = severityForDirective(directive);
    if (directive.severity) expect(resolved).toBe(directive.severity);
    else if (measure.severity) expect(resolved).toEqual(measure.severity);
  }
  expect(severityForDirective(directiveById("guard-the-cordon"))).toEqual(
    severityForDirective(directiveById("guard-the-market")),
  );
});

it("offers every directive from an event, a story beat or a thread", () => {
  // A directive no event, beat or thread can offer is a lever the player can
  // never pull, however complete its own definition is.
  const offered = new Set<string>();
  for (const event of DEFAULT_EVENTS) for (const id of event.actions ?? []) offered.add(id);
  for (const story of Object.values(STORIES))
    for (const beat of story.beats) for (const id of beat.actions ?? []) offered.add(id);
  for (const branch of BRANCHES) offered.add(branch.directiveId);
  const missing = Object.keys(DIRECTIVES).filter((id) => !offered.has(id));
  expect(missing).toEqual([]);
});

it("keeps directives agency-wide for now", () => {
  for (const directive of Object.values(DIRECTIVES)) expect(directive.scope).toBe("agency");
});

it("maps each directive to its intervention kind", () => {
  const kinds = Object.fromEntries(
    Object.entries(DIRECTIVES).map(([id, directive]) => [id, directive.intervention.kind]),
  );
  expect(kinds).toEqual({
    "suspend-intl-travel": "travelIntl",
    "ground-domestic-travel": "travelDomestic",
    "close-schools": "schoolClosure",
    "close-workplaces": "workplace",
    "mask-up": "masking",
    "isolate-cases": "isolation",
    "surge-beds": "surge",
    "bank-holiday": "bankHoliday",
    "guarantee-deposits": "depositGuarantee",
    "limit-gatherings": "gatheringLimit",
    "order-lockdown": "lockdown",
    "impose-curfew": "curfew",
    "quarantine-arrivals": "travelQuarantine",
    "public-address": "reassurance",
    "address-city-major": "reassurance",
    "deploy-guard": "guardDeployment",
    "federalize-the-guard": "guardDeployment",
    "contract-the-line": "guardDeployment",
    "renew-the-contract": "guardDeployment",
    "lmb-runs-the-block": "guardDeployment",
    "order-mandatory-vax": "mandatoryVax",
    "hold-the-cordon": "lockdown",
    "guard-the-cordon": "guardDeployment",
    "widen-the-cordon": "lockdown",
    "withdraw-the-line": "reassurance",
    "requisition-the-morgue": "surge",
    "seal-the-morgue": "isolation",
    "open-the-morgue": "reassurance",
    "expedite-burials": "isolation",
    "schools-as-wards": "surge",
    "close-the-schools": "schoolClosure",
    "hold-the-memorial": "reassurance",
    "requisition-the-gym": "surge",
    "recognise-the-union": "reassurance",
    "requisition-the-transit": "workplace",
    "pay-the-morgue-staff": "surge",
    "replace-the-morgue-staff": "guardDeployment",
    "protect-the-nurse": "reassurance",
    "name-the-nurse": "reassurance",
    "close-the-market": "gatheringLimit",
    "guard-the-market": "guardDeployment",
    "comply-with-the-court": "reassurance",
    "defy-the-court": "lockdown",
    "appeal-the-ruling": "reassurance",
    "ignore-the-ruling": "curfew",
    "brief-the-press": "reassurance",
    "restrict-the-press": "curfew",
    "embargo-the-count": "reassurance",
    "publish-the-count": "reassurance",
    "take-in-the-family": "isolation",
    "seal-the-building": "lockdown",
    "test-the-block": "isolation",
    "guard-the-block": "guardDeployment",
    "sign-the-compact": "reassurance",
    "open-hotel-wards": "surge",
    "fund-the-clinics": "surge",
    "shelter-the-unsheltered": "isolation",
    "press-the-mint": "depositGuarantee",
    "suspend-the-rent": "reassurance",
    "amnesty-the-checkpoints": "reassurance",
    "share-the-doses": "massVax",
    "deputise-the-pharmacists": "massVax",
    "restore-the-water": "surge",
    "dispatch-the-crews": "utilityRepair",
    "requisition-the-generators": "utilityRequisition",
    "sign-the-mutual-aid": "mutualAid",
    "open-the-emergency-courts": "reassurance",
    "recall-the-guard": "reassurance",
    "publish-the-ward-list": "reassurance",
    "send-supplies": "reassurance",
    "pull-people-out": "isolation",
    "tighten-the-seal": "curfew",
    "look-away": "reassurance",
    "declare-dark-zone": "darkZone",
    "publish-the-weekly-count": "reassurance",
    "hold-the-weekly-count": "reassurance",
    "renew-the-morgue-contract": "surge",
    "take-the-trailers": "surge",
    "open-the-docket": "reassurance",
    "seal-the-docket": "curfew",
    "keep-the-crews": "utilityRepair",
    "pull-the-crews": "reassurance",
    "keep-the-ward": "surge",
    "consolidate-the-ward": "surge",
    "open-the-exits": "reassurance",
    "hold-the-exits": "lockdown",
    "mandate-the-booster": "mandatoryVax",
    "end-the-campaign": "massVax",
    "end-the-emergency": "reassurance",
    "extend-the-emergency": "curfew",
  });
  expect(DIRECTIVES["bank-holiday"].intervention.days).toBe(14);
});

it("makes the inoculation mandate a one-way door with real moral cost", () => {
  const mandate = directiveById("order-mandatory-vax");
  expect(mandate.intervention.kind).toBe("mandatoryVax");
  expect(directiveCost(mandate).trust).toBeGreaterThan(0.1);
  expect(directiveCost(mandate).strain).toBeGreaterThanOrEqual(10);
  expect(mandate.severity?.legality).toBeGreaterThanOrEqual(3);
});

it("makes the Dark Zone a one-way door with real moral cost", () => {
  const darkZone = directiveById("declare-dark-zone");
  expect(darkZone.intervention.kind).toBe("darkZone");
  expect(directiveCost(darkZone).trust).toBeGreaterThan(0.1);
  expect(directiveCost(darkZone).strain).toBeGreaterThanOrEqual(10);
  expect(darkZone.severity?.restriction).toBeGreaterThanOrEqual(4);
});

it("prices every order at a quarter of its positive effect", () => {
  const schools = directiveById("close-schools");
  // 0.7 strength times the 0.38 school modifier is 0.266; a quarter is 0.0665.
  expect(directiveCost(schools).trust).toBeCloseTo(0.0665, 6);
  for (const directive of Object.values(DIRECTIVES)) {
    const cost = directiveCost(directive);
    if (directive.trustDelta !== undefined) {
      // A positive delta gives trust back; a negative one (the guard) is a burden.
      const trustCost = cost.trust ?? 0;
      expect(directive.trustDelta > 0 ? trustCost < 0 : trustCost > 0).toBe(true);
    } else {
      expect(cost.trust).toBeGreaterThan(0);
    }
    if (directive.strainDelta === undefined) expect(cost.strain).toBeUndefined();
    else expect(cost.strain).toBe(directive.strainDelta);
  }
});
