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
    // Concave suppression: the JTF buys 0.55 of the 0.35 and carries no
    // friction of its own, so its score is the free score less that share.
    expect(jtf.score).toBeCloseTo(Math.max(0, free.score - 0.35 * 0.55), 6);
    // The LMB rung buys all of the suppression but compounds the grievance:
    // raw 0.56 at x1.32 plus 0.06 friction, less the full 0.35.
    expect(top.score).toBeCloseTo(0.56 * 1.32 + 0.06 - 0.35, 6);
    // On a hot street the occupation reads worse than the known JTF does,
    // even though its suppression share is larger.
    expect(top.score).toBeGreaterThan(jtf.score);
    // The trade is still a trade: the suppression must not erase the strain.
    expect(
      unrestOf({ strain: 100, trustGovernment: 0.2, activeShare: 0, guardStrength: 1 }).id,
    ).not.toBe("calm");
    // The cause is untouched: more strain still raises the occupied score.
    expect(unrestOf({ ...base, strain: 90, guardStrength: 1 }).score).toBeGreaterThan(top.score);
  });
  it("compounds each rung's pressure with the grievance already on the street", () => {
    const at = (strain: number, guardStrength: number) =>
      unrestOf({ strain, trustGovernment: 0.2, activeShare: 0, guardStrength }).score;
    // The LMB-minus-JTF gap widens as strain rises: friction multiplies the
    // grievance rather than adding a flat fee to every rung alike.
    const gapAt60 = at(60, 1) - at(60, 0.45);
    const gapAt90 = at(90, 1) - at(90, 0.45);
    expect(gapAt90).toBeGreaterThan(gapAt60);
    expect(gapAt60).toBeGreaterThan(0);
    // Every rung between them sits in pressure order on the same hot street.
    expect(at(60, 0.7)).toBeGreaterThan(at(60, 0.45));
    expect(at(60, 0.85)).toBeGreaterThan(at(60, 0.7));
  });
  it("clamps at both ends", () => {
    expect(
      unrestOf({ strain: 1000, trustGovernment: -5, activeShare: 5, recentEvents: 4 }).score,
    ).toBe(1);
    expect(unrestOf({ strain: -50, trustGovernment: 5, activeShare: -1 }).score).toBe(0);
  });
});
