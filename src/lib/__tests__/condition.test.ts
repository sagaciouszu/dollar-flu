import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";

const base = {
  hospitalLoad: 0.4,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.4,
};

describe("conditionOf", () => {
  it("is stable when every input is healthy", () => {
    expect(conditionOf(base).id).toBe("stable");
    expect(conditionOf(base).cause).toBeNull();
  });
  it("keys off the lower trust reservoir", () => {
    const state = conditionOf({ ...base, trustGovernment: 0.8, trustPublicHealth: 0.2 });
    expect(state.id).toBe("critical");
    expect(state.cause).toBe("PUBLIC-HEALTH CONFIDENCE");
  });
  it("projects days to failure from the hospital-load trend", () => {
    const state = conditionOf({ ...base, hospitalLoad: 0.9, loadYesterday: 0.85 });
    expect(state.id).toBe("imminent");
    expect(state.daysToFailure).toBe(2);
    expect(state.cause).toBe("HOSPITAL CAPACITY");
  });
  it("collapses at a crossed failure threshold", () => {
    expect(conditionOf({ ...base, hospitalLoad: 1.6 }).id).toBe("collapsed");
  });
  it("bands strain on the re-scaled 20/45/75 ladder", () => {
    expect(conditionOf({ ...base, strain: 20 }).id).toBe("strained");
    const critical = conditionOf({ ...base, strain: 45 });
    expect(critical.id).toBe("critical");
    expect(critical.cause).toBe("SOCIAL STRAIN");
    expect(conditionOf({ ...base, strain: 75 }).id).toBe("collapsed");
    expect(conditionOf({ ...base, strain: 74 }).id).toBe("critical");
  });
  it("never returns a cause below critical", () => {
    expect(conditionOf({ ...base, hospitalLoad: 0.85, loadYesterday: 0.85 }).cause).toBeNull();
  });
});
