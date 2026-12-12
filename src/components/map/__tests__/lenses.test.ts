import { describe, expect, it } from "vitest";
import { prevalenceColor, rampColor } from "@/components/map/colors";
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
});
