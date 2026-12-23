import { describe, expect, it } from "vitest";
import { coercionOf, consentOf } from "@/lib/legitimacy";
import type { Intervention } from "@/sim/types";

const guard = (strength: number, severity: Intervention["severity"]): Intervention => ({
  kind: "guardDeployment",
  startDay: 1,
  strength,
  severity,
});

const JTF = guard(0.45, { restriction: 1, enforcement: 1, legality: 1, coverage: 0.2 });
const LMB = guard(1, { restriction: 5, enforcement: 3, legality: 3, coverage: 0.9 });

describe("consent", () => {
  it("charges coercion by how hard, how wide and how enforced", () => {
    expect(coercionOf([], 10)).toBe(0);
    expect(coercionOf([JTF], 10)).toBeGreaterThan(0);
    expect(coercionOf([LMB], 10)).toBeGreaterThan(coercionOf([JTF], 10));
  });

  it("does not charge a measure that has ended or not started", () => {
    const ended: Intervention = { ...LMB, endDay: 5 };
    expect(coercionOf([ended], 10)).toBe(0);
    expect(coercionOf([LMB], 0)).toBe(0);
  });

  it("falls as the Guard climbs, with trust held fixed", () => {
    const base = { trustGovernment: 0.5, day: 10 };
    const none = consentOf({ ...base, entries: [] });
    const jtf = consentOf({ ...base, entries: [JTF] });
    const lmb = consentOf({ ...base, entries: [LMB] });
    expect(none).toBeCloseTo(0.5, 6);
    expect(jtf).toBeLessThan(none);
    expect(lmb).toBeLessThan(jtf);
  });

  it("never reads higher than trust, and floors at zero", () => {
    expect(consentOf({ trustGovernment: 0.2, entries: [JTF], day: 10 })).toBeLessThanOrEqual(0.2);
    expect(consentOf({ trustGovernment: 0, entries: [LMB], day: 10 })).toBe(0);
  });
});
