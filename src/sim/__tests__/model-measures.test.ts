import { describe, expect, it } from "vitest";
import { FATIGUE_HALF_LIFE_DAYS, MODIFIER_STRENGTHS } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";

describe("measure registry", () => {
  it("defines every intervention kind", () => {
    const kinds = [
      "isolation",
      "ringVax",
      "massVax",
      "schoolClosure",
      "workplace",
      "masking",
      "gatheringLimit",
      "lockdown",
      "curfew",
      "travelDomestic",
      "travelIntl",
      "travelQuarantine",
      "surge",
      "bankHoliday",
      "depositGuarantee",
    ];
    for (const kind of kinds) expect(MEASURES[kind as keyof typeof MEASURES]).toBeDefined();
  });

  it("derives the legacy maps unchanged", () => {
    expect(MODIFIER_STRENGTHS.schoolClosure).toBe(0.38);
    expect(MODIFIER_STRENGTHS.masking).toBe(0.3);
    expect(FATIGUE_HALF_LIFE_DAYS.isolation).toBe(54);
    expect(FATIGUE_HALF_LIFE_DAYS.masking).toBe(Number.POSITIVE_INFINITY);
  });

  it("gives every measure evidence and sane numbers", () => {
    for (const def of Object.values(MEASURES)) {
      expect(def.evidence.source.length).toBeGreaterThan(0);
      expect(def.contactAtFull).toBeGreaterThanOrEqual(0);
      expect(def.contactAtFull).toBeLessThan(1);
      expect(def.fatigueHalfLifeDays).toBeGreaterThan(0);
    }
  });
});
