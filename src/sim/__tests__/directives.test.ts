import { DIRECTIVES, directiveById } from "@/sim/directives";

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
  });
  expect(DIRECTIVES["bank-holiday"].intervention.days).toBe(14);
});
