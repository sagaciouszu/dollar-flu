import { describe, expect, it } from "vitest";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { balanceRows, placeholderRows } from "@/sim/model/balance";
import { MEASURES } from "@/sim/model/measures";

describe("balance table", () => {
  it("lists every measure with contact and fatigue", () => {
    const rows = balanceRows();
    expect(rows.length).toBeGreaterThanOrEqual(Object.keys(MEASURES).length);
    for (const kind of Object.keys(MEASURES)) {
      expect(rows.some((row) => row.id === `measure.${kind}.contact`)).toBe(true);
      expect(rows.some((row) => row.id === `measure.${kind}.fatigue`)).toBe(true);
    }
  });

  it("lists every decision order with strength, trust and strain", () => {
    const listed = new Set(
      balanceRows()
        .filter((row) => row.id.startsWith("decision."))
        .map((row) => row.id.split(".")[1]),
    );
    const orders = new Set(DECISION_EVENTS.flatMap((event) => event.actions ?? []));
    expect(orders.size).toBe(68);
    for (const id of orders) {
      expect(listed.has(id)).toBe(true);
      expect(balanceRows().some((row) => row.id === `decision.${id}.trust`)).toBe(true);
      expect(balanceRows().some((row) => row.id === `decision.${id}.strain`)).toBe(true);
    }
  });

  it("flags placeholders", () => {
    const placeholders = placeholderRows();
    expect(placeholders.length).toBeGreaterThan(0);
    for (const row of placeholders) expect(row.evidence.provenance).toBe("placeholder");
  });

  it("serializes non-finite fatigue as 'none' so JSON copy has no null values", () => {
    const rows = balanceRows();
    expect(JSON.stringify(rows)).not.toContain('"value":null');
    const masking = rows.find((row) => row.id === "measure.masking.fatigue");
    expect(masking?.value).toBe("none");
  });

  it("lists travel calibration, bundle cap and cash constants from their exports", () => {
    const rows = balanceRows();
    const ids = rows.map((row) => row.id);
    expect(ids).toContain("measure.travelQuarantine.travel");
    expect(rows.find((row) => row.id === "measure.travelQuarantine.travel")?.value).toBe(0.8);
    expect(ids.some((id) => id.includes("travel") && id.includes("distanceExponent"))).toBe(true);
    expect(ids.some((id) => id.includes("travel") && id.includes("minDistanceKm"))).toBe(true);
    expect(ids).toContain("bundle.reductionCap");
    expect(ids).toContain("cash.threshold.hoarding");
    expect(ids).toContain("cash.threshold.run");
    expect(ids).toContain("cash.fomiteK");
  });

  it("records the vaccine arc ceiling with its rationale", () => {
    const row = balanceRows().find((entry) => entry.id === "vaccine.arc.ceiling");
    expect(row?.value).toBe(0.45);
    expect(row?.evidence.source).toMatch(/partial/i);
  });

  it("lists the shared tuning constants from their exports", async () => {
    const rows = balanceRows();
    const ids = rows.map((row) => row.id);
    const wanted = [
      "capacity.surgeMultiplier",
      "cfr.ramp.start",
      "cfr.ramp.full",
      "decision.hold.trust",
      "decision.hold.strain",
      "strain.decayPerDay",
      "trust.driftPerDay",
      "panic.contactCap",
      "panic.deathScale",
      "travel.dailyTravelers.level0",
      "travel.dailyTravelers.level1",
      "travel.dailyTravelers.level2",
    ];
    for (const id of wanted) expect(ids).toContain(id);
    const { SURGE_CAPACITY_MULTIPLIER } = await import("@/sim/capacity");
    const { STRAIN_DECAY_PER_DAY } = await import("@/sim/severity");
    expect(rows.find((row) => row.id === "capacity.surgeMultiplier")?.value).toBe(
      SURGE_CAPACITY_MULTIPLIER,
    );
    expect(rows.find((row) => row.id === "strain.decayPerDay")?.value).toBe(STRAIN_DECAY_PER_DAY);
  });

  it("reads the trust-scale bounds from the interventions export, not literals", async () => {
    const { TRUST_SCALE_MAX, TRUST_SCALE_MIN } = await import("@/sim/interventions");
    const rows = balanceRows();
    expect(rows.find((row) => row.id === "trust.scale.min")?.value).toBe(TRUST_SCALE_MIN);
    expect(rows.find((row) => row.id === "trust.scale.max")?.value).toBe(TRUST_SCALE_MAX);
  });

  it("does not claim research provenance for lockdown's placeholder ceiling", () => {
    const ids = placeholderRows().map((row) => row.id);
    expect(ids).toContain("measure.lockdown.contact");
  });

  it("keeps canon and research anchors out of the placeholder list", () => {
    const ids = placeholderRows().map((row) => row.id);
    expect(ids).not.toContain("preset.canon.cfr");
    expect(ids).not.toContain("measure.masking.contact");
    expect(ids).not.toContain("preset.smallpox-realistic.r0");
    // Calibrated in the 2026-12-10 balance pass where the corpus names the number.
    expect(ids).not.toContain("preset.canon.vaccineEfficacy");
    expect(ids).not.toContain("preset.canon.initialImmuneFraction");
    expect(ids).not.toContain("preset.canon.presymptomaticInfectiousness");
    expect(ids).not.toContain("preset.canon.hospDays");
    expect(ids).not.toContain("preset.extrapolated.r0");
    expect(ids).not.toContain("preset.extrapolated.cfr");
    expect(ids).not.toContain("preset.extrapolated.capacityPer100k");
    expect(ids).not.toContain("preset.no-response.r0");
  });

  it("keeps true placeholders flagged after the 2026-12-10 balance pass", () => {
    const ids = placeholderRows().map((row) => row.id);
    expect(ids).toContain("trust.scale.min");
    expect(ids).toContain("trust.scale.max");
    expect(ids).toContain("cash.threshold.hoarding");
    expect(ids).toContain("cash.threshold.run");
    expect(ids).toContain("cash.fomiteK");
    expect(ids).toContain("travel.voluntaryDrop");
    expect(ids).toContain("severity.fatigueHalfLife.r3");
    expect(ids).toContain("measure.bankHoliday.contact");
  });

  it("lists travel caps and cash/severity constants from their exports", () => {
    const rows = balanceRows();
    const ids = rows.map((row) => row.id);
    expect(ids).toContain("travel.cap.border");
    expect(ids).toContain("travel.cap.lockdown");
    expect(ids).toContain("travel.voluntaryDrop");
    expect(ids).toContain("cash.weight.deaths");
    expect(ids).toContain("cash.reliefCredit");
    expect(ids).toContain("severity.fatigueHalfLife.r3");
    expect(ids).toContain("severity.fatigueHalfLife.r4r5");
    expect(rows.find((row) => row.id === "travel.voluntaryDrop")?.value).toBe(0.5);
  });
});
