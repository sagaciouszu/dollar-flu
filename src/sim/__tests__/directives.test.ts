import { DIRECTIVES, directiveById, directiveCost } from "@/sim/directives";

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
    "order-mandatory-vax": "mandatoryVax",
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
