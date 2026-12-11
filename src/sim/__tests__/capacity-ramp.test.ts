import { cfrAtLoad } from "@/sim/disease";

describe("CFR ramp", () => {
  it("is continuous and monotone", () => {
    expect(cfrAtLoad(0.3, 0.9, 0.5)).toBeCloseTo(0.3, 5);
    expect(cfrAtLoad(0.3, 0.9, 1.5)).toBeCloseTo(0.9, 5);
    const mid = cfrAtLoad(0.3, 0.9, 1.0);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.9);
    expect(cfrAtLoad(0.3, 0.9, 1.01)).toBeGreaterThan(mid);
    expect(cfrAtLoad(0.3, 0.9, 2.0)).toBeCloseTo(0.9, 5);
  });

  it("never lets a bad preset invert the ramp", () => {
    expect(cfrAtLoad(0.9, 0.3, 2.0)).toBeCloseTo(0.9, 5);
    expect(cfrAtLoad(0.9, 0.3, 1.0)).toBeCloseTo(0.9, 5);
    expect(cfrAtLoad(0.3, 0.9, 0)).toBeCloseTo(0.3, 5);
  });
});
