import { describe, it, expect } from "vitest";
import {
  CIVILIAN_DOMAINS,
  advanceCivilianImpact,
  civilianComplianceMultiplier,
  civilianContactMultiplier,
  civilianTransportScale,
  TRANSPORT_REDUCTION_AT_FULL,
  COMPLIANCE_LOSS_AT_FULL,
  UNREST_CONTACT_AT_FULL,
  initialCivilianImpact,
  type CivilianStepInput,
  type DispatchTokenPlacement,
  previewTokenPlacement,
} from "../civilian-impact";

const makeInput = (overrides: Partial<CivilianStepInput> = {}): CivilianStepInput => ({
  day: 0,
  trust: 0.5,
  strain: 10,
  activeShare: 0,
  usDeaths: 0,
  hospitalLoad: 0,
  kinds: [],
  powerStress: 0,
  tokens: [],
  ...overrides,
});

describe("civilian-impact", () => {
  it("advance - levels stay clamped 0-1 over 365 days", () => {
    let state = initialCivilianImpact();
    for (let day = 1; day <= 365; day++) {
      state = advanceCivilianImpact(state, makeInput({ day }));
    }
    for (const id of CIVILIAN_DOMAINS) {
      expect(state.domains[id].level).toBeGreaterThanOrEqual(0);
      expect(state.domains[id].level).toBeLessThanOrEqual(1);
    }
  });

  it("advance - clamps to 0 and 1 under extreme inputs", () => {
    let state = initialCivilianImpact();
    const extreme = makeInput({
      hospitalLoad: 2,
      activeShare: 1,
      usDeaths: 100000,
      trust: 0,
      strain: 100,
      powerStress: 1,
    });
    for (let i = 0; i < 365; i++) {
      state = advanceCivilianImpact(state, extreme);
      for (const id of CIVILIAN_DOMAINS) {
        expect(state.domains[id].level).toBeGreaterThanOrEqual(0);
        expect(state.domains[id].level).toBeLessThanOrEqual(1);
      }
    }
  });

  it("advance - NaN inputs clamp to valid range", () => {
    let state = initialCivilianImpact();
    const badInput = makeInput({
      hospitalLoad: Number.NaN,
      activeShare: Number.NaN,
      usDeaths: Number.NaN,
      trust: Number.NaN,
      strain: Number.NaN,
      powerStress: Number.NaN,
    });
    state = advanceCivilianImpact(state, badInput);
    for (const id of CIVILIAN_DOMAINS) {
      const level = state.domains[id].level;
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
    }
  });

  it("advance - financial relief token lowers the financial book", () => {
    const state = initialCivilianImpact();
    const input = makeInput({ day: 5, trust: 0.2, strain: 60 });
    const without = advanceCivilianImpact(state, input);
    const token: DispatchTokenPlacement = {
      id: "financialRelief-MN-1-1",
      kind: "financialRelief",
      boro: "MN",
      placedDay: 1,
      x: 0,
      y: 0,
    };
    const withToken = advanceCivilianImpact(state, { ...input, tokens: [token] });
    expect(withToken.domains.financial.level).toBeLessThanOrEqual(without.domains.financial.level);
  });

  it("advance - expired tokens do not count", () => {
    const state = initialCivilianImpact();
    const input = makeInput({ day: 100, trust: 0.2, strain: 60 });
    const expired: DispatchTokenPlacement = {
      id: "financialRelief-MN-1-1",
      kind: "financialRelief",
      boro: "MN",
      placedDay: 1,
      x: 0,
      y: 0,
    };
    const result = advanceCivilianImpact(state, { ...input, tokens: [expired] });
    const baseline = advanceCivilianImpact(state, input);
    expect(result.domains.financial.level).toBeCloseTo(baseline.domains.financial.level, 10);
  });

  it("multipliers - transport scale", () => {
    const state = initialCivilianImpact();
    expect(civilianTransportScale(state)).toBe(1);
    state.domains.transport.level = 1;
    expect(civilianTransportScale(state)).toBe(1 - TRANSPORT_REDUCTION_AT_FULL);
  });

  it("multipliers - compliance scale", () => {
    const state = initialCivilianImpact();
    expect(civilianComplianceMultiplier(state)).toBe(1);
    state.domains.financial.level = 1;
    expect(civilianComplianceMultiplier(state)).toBe(1 - COMPLIANCE_LOSS_AT_FULL);
  });

  it("multipliers - unrest contact scale", () => {
    const state = initialCivilianImpact();
    expect(civilianContactMultiplier(state)).toBe(1);
    state.domains.unrest.level = 1;
    expect(civilianContactMultiplier(state)).toBe(1 + UNREST_CONTACT_AT_FULL);
  });

  it("previewTokenPlacement - returns ChoicePreview", () => {
    const preview = previewTokenPlacement("financialRelief", [], 5);
    expect(preview.directiveId).toBe("dispatch-token:financialRelief");
    expect(preview.label).toBe("Financial relief · 14D");
    expect(preview.effect).toContain("FINANCIAL RELIEF");
    expect(preview.forecast).toBe("IMMEDIATE");
    expect(preview.disabledReason).toBeNull();
  });

  it("previewTokenPlacement - reports standing tokens", () => {
    const tokens: DispatchTokenPlacement[] = [
      {
        id: "financialRelief-MN-1-1",
        kind: "financialRelief",
        boro: "MN",
        placedDay: 1,
        x: 0,
        y: 0,
      },
    ];
    const preview = previewTokenPlacement("financialRelief", tokens, 5);
    expect(preview.forecast).toBe("STANDING · 1 ALREADY OUT");
  });
});
