import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode } from "@/lib/scenario";
import { combinedModifier } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";

describe("resources", () => {
  it("falls back to the legacy trust scalar", () => {
    const legacy = {
      ...PRESETS.extrapolated,
      trust: 0.5,
      trustGovernment: undefined,
      trustPublicHealth: undefined,
    };
    expect(resolveTrust(legacy, "contact")).toBe(0.5);
    expect(resolveTrust(legacy, "medical")).toBe(0.5);
  });

  it("separates government and public-health trust", () => {
    const config = { ...PRESETS.extrapolated, trustGovernment: 0.2, trustPublicHealth: 0.9 };
    expect(resolveTrust(config, "contact")).toBe(0.2);
    expect(resolveTrust(config, "medical")).toBe(0.9);
  });

  it("keeps old share codes decoding", () => {
    const oldCode = encodeShareCode({
      v: CURRENT_VERSION,
      name: "old",
      createdAt: "2026-12-08",
      config: {
        ...PRESETS.extrapolated,
        trustGovernment: undefined,
        trustPublicHealth: undefined,
      },
    });
    const decoded = decodeShareCode(oldCode);
    expect(decoded.config.trustGovernment).toBeUndefined();
    expect(combinedModifier(decoded.config, 1)).toBe(combinedModifier(PRESETS.extrapolated, 1));
  });
  it("round-trips the new resource fields through a share code", () => {
    const config = {
      ...PRESETS.extrapolated,
      trustGovernment: 0.2,
      trustPublicHealth: 0.9,
      strain: 12,
      vaccineDoses: 5000,
    };
    const decoded = decodeShareCode(
      encodeShareCode({ v: CURRENT_VERSION, name: "new", createdAt: "2026-12-08", config }),
    );
    expect(decoded.config.trustGovernment).toBe(0.2);
    expect(decoded.config.trustPublicHealth).toBe(0.9);
    expect(decoded.config.strain).toBe(12);
    expect(decoded.config.vaccineDoses).toBe(5000);
  });

  it("reads medical measures from public-health trust and contact measures from government trust", () => {
    const base = {
      ...PRESETS.extrapolated,
      interventions: [{ kind: "isolation" as const, startDay: 0, strength: 1 }],
    };
    const highMedical = combinedModifier({ ...base, trustGovernment: 0, trustPublicHealth: 1 }, 0);
    const lowMedical = combinedModifier({ ...base, trustGovernment: 1, trustPublicHealth: 0 }, 0);
    expect(highMedical).toBeLessThan(lowMedical);

    const schools = {
      ...PRESETS.extrapolated,
      interventions: [{ kind: "schoolClosure" as const, startDay: 0, strength: 1 }],
    };
    const highGov = combinedModifier({ ...schools, trustGovernment: 1, trustPublicHealth: 0 }, 0);
    const lowGov = combinedModifier({ ...schools, trustGovernment: 0, trustPublicHealth: 1 }, 0);
    expect(highGov).toBeLessThan(lowGov);
  });
});
