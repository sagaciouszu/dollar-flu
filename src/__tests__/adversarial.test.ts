import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode, type Scenario } from "@/lib/scenario";
import { loadInterruptBudget, loadMuted } from "@/lib/settings";
import { unrestOf } from "@/lib/unrest";
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";

const scenario = (config: Partial<typeof PRESETS.canon> = {}): Scenario => ({
  v: CURRENT_VERSION,
  name: "adversarial",
  createdAt: "2026-12-12",
  config: { ...PRESETS.canon, ...config },
});

describe("adversarial: share codes", () => {
  it("round-trips valid but extreme configs", () => {
    const extreme = scenario({
      seed: 0,
      initialInfections: 0,
      params: { ...PRESETS.canon.params, r0: 0.1, cfr: 1 },
    });
    const decoded = decodeShareCode(encodeShareCode(extreme));
    expect(decoded.config.seed).toBe(0);
    expect(decoded.config.initialInfections).toBe(0);
    expect(decoded.config.params.r0).toBe(0.1);
  });

  it("rejects garbage without crashing the caller", () => {
    for (const code of ["", "DF1.", "DF1.not-base64!!", "DF2.eyJ2IjoyfQ", "DF1." + btoa("{}")]) {
      expect(() => decodeShareCode(code), code).toThrow();
    }
  });

  it("rejects a code missing required fields", () => {
    const broken = btoa(JSON.stringify({ v: 1, name: "x", createdAt: "2026-12-12", config: {} }));
    expect(() => decodeShareCode("DF1." + broken.replace(/=+$/, ""))).toThrow();
  });
});

describe("adversarial: store extremes", () => {
  it("never drives trust below zero when every event is held", () => {
    const store = createSandboxStore({ seed: () => 7 });
    for (let i = 0; i < 30; i += 1) store.getState().holdEvent("event-" + i);
    expect(store.getState().config.trustGovernment ?? 0).toBeGreaterThanOrEqual(0);
    expect(store.getState().config.strain ?? 0).toBeGreaterThanOrEqual(0);
  });

  it("clamps seeking to the run bounds", () => {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().seek(-50);
    expect(store.getState().day).toBe(0);
    store.getState().seek(99_999);
    expect(store.getState().day).toBeLessThanOrEqual(365);
  });

  it("cannot lift the guard, however often it is asked", () => {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().issueDirective("deploy-guard", { eventId: "g1", level: 1 });
    for (let i = 0; i < 5; i += 1) store.getState().toggleIntervention("guardDeployment");
    expect(
      store.getState().config.interventions.some((entry) => entry.kind === "guardDeployment"),
    ).toBe(true);
  });

  it("is deterministic for one seed and policy", () => {
    const policy = (store: ReturnType<typeof createSandboxStore>) => {
      store.getState().advanceDays(30);
    };
    const a = createSandboxStore({ seed: () => 42 });
    a.getState().start({ ...PRESETS.canon, seed: 42 });
    policy(a);
    const b = createSandboxStore({ seed: () => 42 });
    b.getState().start({ ...PRESETS.canon, seed: 42 });
    policy(b);
    const deaths = (store: ReturnType<typeof createSandboxStore>) => {
      const state = store.getState();
      return state.history.at(state.day)?.aggregates.get("WORLD")?.d;
    };
    expect(deaths(a)).toBe(deaths(b));
  });

  it("reaches the horizon once and stays there", () => {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().advanceDays(900);
    expect(store.getState().day).toBe(365);
    // A canon run may collapse long before the horizon; either way the run has ended.
    expect(store.getState().runEnd).not.toBeNull();
    store.getState().advanceDays(10);
    expect(store.getState().day).toBe(365);
  });
});

describe("adversarial: derived models", () => {
  it("survives NaN and infinite condition inputs", () => {
    const state = conditionOf({
      hospitalLoad: Number.NaN,
      trustGovernment: Number.POSITIVE_INFINITY,
      trustPublicHealth: Number.NaN,
      strain: Number.NEGATIVE_INFINITY,
      cash: "normal",
      deaths: Number.NaN,
      deathsYesterday: 0,
      loadYesterday: null,
    });
    expect(state.id).toBeDefined();
    expect(state.daysToFailure === null || Number.isFinite(state.daysToFailure)).toBe(true);
  });

  it("clamps unrest for absurd inputs", () => {
    expect(
      unrestOf({ strain: 1e9, trustGovernment: -1, activeShare: 1e9 }).score,
    ).toBeLessThanOrEqual(1);
    expect(unrestOf({ strain: 1e9, trustGovernment: -1, activeShare: 1e9 }).score).toBeGreaterThan(
      0.9,
    );
    expect(unrestOf({ strain: -1e9, trustGovernment: 2, activeShare: -1 }).score).toBe(0);
  });

  it("falls back on corrupt persisted settings", () => {
    localStorage.setItem("dollar-flu:interrupt-budget", "{not json");
    localStorage.setItem("dollar-flu:muted", "banana");
    expect(loadInterruptBudget().decision).toBe(true);
    expect(loadMuted()).toBe(false);
  });
});
