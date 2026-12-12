import { describe, expect, it } from "vitest";
import { cloneConfig, withFreshSeed } from "@/lib/run-identity";
import { PRESETS } from "@/sim/presets";

describe("run identity", () => {
  it("replaces the seed without touching the rest of the config", () => {
    const next = withFreshSeed(PRESETS.canon, 1234);
    expect(next.seed).toBe(1234);
    expect(next.params).toEqual(PRESETS.canon.params);
    expect(next.interventions).toEqual(PRESETS.canon.interventions);
  });
  it("clones nested config so later mutation cannot leak into the initial config", () => {
    const copy = cloneConfig(PRESETS.canon);
    copy.params.r0 = 99;
    copy.interventions.push({ kind: "masking", startDay: 1, strength: 1 });
    expect(PRESETS.canon.params.r0).not.toBe(99);
    expect(PRESETS.canon.interventions).toHaveLength(0);
  });
});
