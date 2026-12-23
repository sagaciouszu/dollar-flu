import { describe, expect, it } from "vitest";
import { guardLedger } from "@/lib/guard-ledger";
import { guardStageOf } from "@/sim/guard";

const base = {
  trustGovernment: 0.48,
  trustPublicHealth: 0.6,
  strain: 22,
  activeShare: 0.02,
  guardStrength: 0,
};

describe("guardStageOf", () => {
  it("reads the rung from the deployment strength, not a flag", () => {
    expect(guardStageOf(0)).toBeNull();
    expect(guardStageOf(0.45)).toBe(0);
    expect(guardStageOf(0.5)).toBe(0);
    expect(guardStageOf(0.7)).toBe(1);
    expect(guardStageOf(0.85)).toBe(2);
    expect(guardStageOf(1)).toBe(3);
  });
});

describe("guardLedger", () => {
  it("is for Guard orders only", () => {
    expect(guardLedger({ ...base, directiveId: "mask-up" })).toBeNull();
  });

  it("shows the line now, what the rung changes and what it forecloses", () => {
    const ledger = guardLedger({ ...base, directiveId: "federalize-the-guard" });
    expect(ledger).not.toBeNull();
    expect(ledger?.now).toContain("No Guard measure stands");
    expect(ledger?.after).toContain("The line goes up at FEDERAL");
    expect(ledger?.after).toContain("Government trust 48% → 36%");
    expect(ledger?.after).toContain("strain 22 → 32");
    expect(ledger?.foreclosed).toContain("Unilateral recall is gone");
  });

  it("keeps the parked trust-recovery note where the model has no recovery", () => {
    const ledger = guardLedger({ ...base, directiveId: "deploy-guard" });
    expect(ledger?.foreclosed).toContain("does not come back");
  });

  it("names the battalion's end at the top rung", () => {
    const ledger = guardLedger({
      ...base,
      directiveId: "lmb-runs-the-block",
      guardStrength: 0.85,
    });
    expect(ledger?.now).toContain("line stands at CONTRACT");
    expect(ledger?.after).toContain("The line moves to LMB");
    expect(ledger?.foreclosed).toContain("Civilian control ends");
  });

  it("says when an order adds posts without a new rung", () => {
    const ledger = guardLedger({ ...base, directiveId: "guard-the-market", guardStrength: 0.45 });
    expect(ledger?.after).toContain("The line stays at JTF");
  });
});
