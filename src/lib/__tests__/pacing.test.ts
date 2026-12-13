import { describe, expect, it } from "vitest";
import { ACT_ZERO_WINDOW, cadenceFor, horizonJumpDays, inActZero } from "@/lib/pacing";

describe("inActZero", () => {
  it("covers days 0 through 7 only", () => {
    expect(inActZero(0)).toBe(true);
    expect(inActZero(7)).toBe(true);
    expect(inActZero(8)).toBe(false);
  });

  it("rejects negative and non-finite days", () => {
    expect(inActZero(-1)).toBe(false);
    expect(inActZero(Number.NaN)).toBe(false);
    expect(inActZero(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("declares the window the design names", () => {
    expect(ACT_ZERO_WINDOW).toEqual({
      firstDay: 0,
      lastDay: 7,
      beatCap: 1,
      firstDecisionByDay: 3,
    });
  });
});

describe("cadenceFor", () => {
  it("never returns less than one beat", () => {
    expect(cadenceFor(0, 30)).toBe(1);
    expect(cadenceFor(-100, 30)).toBe(1);
    expect(cadenceFor(Number.NaN, 30)).toBe(1);
  });

  it("adds a beat at 990 and 9990 active", () => {
    expect(cadenceFor(989, 30)).toBe(1);
    expect(cadenceFor(990, 30)).toBe(2);
    expect(cadenceFor(9989, 30)).toBe(2);
    expect(cadenceFor(9990, 30)).toBe(3);
  });

  it("caps at three however large the outbreak", () => {
    expect(cadenceFor(10_000_000, 30)).toBe(3);
    expect(cadenceFor(Number.POSITIVE_INFINITY, 30)).toBe(3);
  });

  it("stays at one beat through the act-0 window", () => {
    expect(cadenceFor(10_000_000, 0)).toBe(1);
    expect(cadenceFor(10_000_000, 7)).toBe(1);
    expect(cadenceFor(10_000_000, 8)).toBe(3);
  });
});

describe("horizonJumpDays", () => {
  it("offers nothing while an arrival is queued", () => {
    expect(horizonJumpDays({ queued: 1, nextDays: 30 })).toBeNull();
  });

  it("offers nothing when the next horizon is near", () => {
    expect(horizonJumpDays({ queued: 0, nextDays: 2 })).toBeNull();
  });

  it("offers nothing without a next horizon", () => {
    expect(horizonJumpDays({ queued: 0, nextDays: null })).toBeNull();
  });

  it("offers the horizon when the queue is clear and it is far", () => {
    expect(horizonJumpDays({ queued: 0, nextDays: 3 })).toBe(3);
    expect(horizonJumpDays({ queued: 0, nextDays: 40 })).toBe(40);
  });
});
