import { describe, expect, it } from "vitest";
import { prevalenceColor, prevalenceT, rampColor } from "@/components/map/colors";
import { lensCriticalFor, lensFillFor } from "@/components/map/lens-fill";
import { lensColor, lensDef, lensValue, MAP_LENSES } from "@/components/map/lenses";

const INPUT = {
  active: 500,
  hospitalized: 250,
  capacity: 1_000,
  population: 100_000,
  trust: 0.4,
  recoveredShare: 0.25,
};

describe("lensValue", () => {
  it("reads each lens from existing state, never invented data", () => {
    // Infection is the active share per 100k.
    expect(lensValue("infection", INPUT)).toBeCloseTo(500, 6);
    // Capacity is hospital load against beds.
    expect(lensValue("capacity", INPUT)).toBeCloseTo(0.25, 6);
    // Compliance is trust.
    expect(lensValue("compliance", INPUT)).toBe(0.4);
    // Vaccine is the WORLD recovered share.
    expect(lensValue("vaccine", INPUT)).toBe(0.25);
  });

  it("returns zero load when a region has no beds", () => {
    expect(lensValue("capacity", { ...INPUT, capacity: 0 })).toBe(0);
  });

  it("returns zero infection per 100k for an empty population", () => {
    expect(lensValue("infection", { ...INPUT, population: 0 })).toBe(0);
  });

  it("clamps the share lenses to 0..1", () => {
    expect(lensValue("compliance", { ...INPUT, trust: 2 })).toBe(1);
    expect(lensValue("compliance", { ...INPUT, trust: -1 })).toBe(0);
    expect(lensValue("vaccine", { ...INPUT, recoveredShare: 1.5 })).toBe(1);
    expect(lensValue("vaccine", { ...INPUT, recoveredShare: -0.5 })).toBe(0);
  });
});

describe("prevalence heat ramp", () => {
  it("is a continuous log ramp, clamped to its ends", () => {
    expect(prevalenceT(0)).toBe(0);
    expect(prevalenceT(-50)).toBe(0);
    expect(prevalenceT(10_000)).toBe(1);
    expect(prevalenceT(1_000_000)).toBe(1);
  });

  it("rises monotonically with active cases per 100k", () => {
    const stops = [0, 1, 10, 100, 1_000, 5_000, 10_000];
    for (let index = 1; index < stops.length; index++) {
      expect(prevalenceT(stops[index])).toBeGreaterThan(prevalenceT(stops[index - 1]));
    }
  });

  it("paints exactly where the ramp says", () => {
    for (const value of [0, 7, 250, 4_000, 20_000]) {
      expect(prevalenceColor(value)).toBe(rampColor(prevalenceT(value)));
    }
  });

  it("marks critical patches at the lens threshold, never colour alone", () => {
    const input = {
      lens: "infection" as const,
      capacityPer100k: 0,
      trust: 0.5,
      recoveredShare: 0,
      strain: 0,
      militarized: false,
    };
    const critical = lensCriticalFor(input);
    const state = { s: 0, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
    expect(critical("a", state, 100_000)).toBe(false);
    // 5,000 per 100k: 5,000 active cases in a 100,000-person patch.
    expect(critical("a", { ...state, i: [4_999, 0, 0] }, 100_000)).toBe(false);
    expect(critical("a", { ...state, i: [5_000, 0, 0] }, 100_000)).toBe(true);
    expect(
      lensCriticalFor({ ...input, lens: "capacity", capacityPer100k: 100 })(
        "a",
        { ...state, h: 99 },
        100_000,
      ),
    ).toBe(false);
    expect(
      lensCriticalFor({ ...input, lens: "capacity", capacityPer100k: 100 })(
        "a",
        { ...state, h: 100 },
        100_000,
      ),
    ).toBe(true);
    // A lens with no critical band never rings.
    expect(lensCriticalFor({ ...input, lens: "vaccine" })("a", state, 100_000)).toBe(false);
  });

  it("keeps the fill per patch: two regions, two values", () => {
    const fill = lensFillFor({
      lens: "infection",
      capacityPer100k: 0,
      trust: 0.5,
      recoveredShare: 0,
      strain: 0,
      militarized: false,
    });
    const state = { s: 0, e: [0, 0, 0], i: [0, 0, 0], h: 0, r: 0, d: 0 };
    const quiet = fill("quiet", { ...state, i: [1, 0, 0] }, 100_000);
    const hot = fill("hot", { ...state, i: [900, 0, 0] }, 100_000);
    expect(quiet).not.toBe(hot);
    expect(hot).toBe(prevalenceColor(900));
  });
});

describe("lensColor", () => {
  it("keeps the prevalence ramp for infection", () => {
    expect(lensColor("infection", 100)).toBe(prevalenceColor(100));
  });

  it("paints capacity linearly to 150% load", () => {
    expect(lensColor("capacity", 0.75)).toBe(rampColor(0.5, "red"));
    expect(lensColor("capacity", 1.5)).toBe(rampColor(1, "red"));
    // Over 150% saturates rather than wrapping the ramp.
    expect(lensColor("capacity", 3)).toBe(rampColor(1, "red"));
  });

  it("paints compliance and vaccine on the share ramp", () => {
    expect(lensColor("compliance", 0.4)).toBe(rampColor(0.4, "teal"));
    expect(lensColor("vaccine", 0.25)).toBe(rampColor(0.25, "green"));
  });
});

describe("MAP_LENSES", () => {
  it("defines one lens at a time with a legend each", () => {
    expect(MAP_LENSES.map((entry) => entry.id)).toEqual([
      "infection",
      "capacity",
      "compliance",
      "unrest",
      "vaccine",
    ]);
    for (const entry of MAP_LENSES) {
      expect(entry.stops.length).toBeGreaterThan(1);
      expect(lensDef(entry.id)).toBe(entry);
    }
  });

  it("keys the infection ramp with ascending numeric stops", () => {
    const infection = lensDef("infection");
    expect(infection.title).toBe("Active per 100k");
    const values = infection.stops.map((stop) => stop.value);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values.length).toBeGreaterThanOrEqual(5);
    expect(infection.criticalAt).toBe(5_000);
  });
});
