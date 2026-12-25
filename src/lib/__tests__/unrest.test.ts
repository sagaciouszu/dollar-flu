import { describe, expect, it } from "vitest";
import { UNREST_BANDS, unrestOf } from "@/lib/unrest";

const quiet = { strain: 0, trustGovernment: 0.7, activeShare: 0 };

describe("unrestOf", () => {
  it("is calm in a quiet city", () => {
    expect(unrestOf(quiet).id).toBe("calm");
  });
  it("rises with strain and distrust", () => {
    const low = unrestOf(quiet).score;
    const high = unrestOf({ ...quiet, strain: 70, trustGovernment: 0.2 }).score;
    expect(high).toBeGreaterThan(low);
  });
  it("crosses each band with its word and glyph", () => {
    const protest = unrestOf({ strain: 60, trustGovernment: 0.2, activeShare: 0 });
    expect(protest.score).toBeGreaterThanOrEqual(UNREST_BANDS.protest);
    expect(protest.label).toBe("Protest");
    expect(protest.glyph).toBe("▲");
    const riot = unrestOf({ strain: 90, trustGovernment: 0.1, activeShare: 0.02, recentEvents: 4 });
    expect(riot.id).toBe("riot");
  });
  it("suppresses the street score by Guard stage without resolving it", () => {
    const base = { strain: 60, trustGovernment: 0.2, activeShare: 0 };
    const free = unrestOf(base);
    const jtf = unrestOf({ ...base, guardStrength: 0.45 });
    const top = unrestOf({ ...base, guardStrength: 1 });
    // Concave: the JTF buys 0.55 of the 0.35, the top rung all of it.
    expect(jtf.score).toBeCloseTo(Math.max(0, free.score - 0.35 * 0.55), 6);
    expect(top.score).toBeCloseTo(Math.max(0, free.score - 0.35), 6);
    expect(jtf.score).toBeGreaterThan(top.score);
    // The trade is still a trade: the suppression must not erase the strain.
    expect(
      unrestOf({ strain: 100, trustGovernment: 0.2, activeShare: 0, guardStrength: 1 }).id,
    ).not.toBe("calm");
    // The cause is untouched: more strain still raises the occupied score.
    expect(unrestOf({ ...base, strain: 90, guardStrength: 1 }).score).toBeGreaterThan(top.score);
  });
  it("clamps at both ends", () => {
    expect(
      unrestOf({ strain: 1000, trustGovernment: -5, activeShare: 5, recentEvents: 4 }).score,
    ).toBe(1);
    expect(unrestOf({ strain: -50, trustGovernment: 5, activeShare: -1 }).score).toBe(0);
  });
});
