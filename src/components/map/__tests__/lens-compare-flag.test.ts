import { afterEach, describe, expect, it } from "vitest";
import { lensCompareEnabled, resetLensCompareCache } from "@/components/map/lens-compare-flag";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  resetLensCompareCache();
});

describe("lensCompareEnabled", () => {
  it("is off by default", () => {
    expect(lensCompareEnabled()).toBe(false);
  });

  it("turns on with the query flag", () => {
    window.history.replaceState(null, "", "/?lensCompare=1");
    resetLensCompareCache();
    expect(lensCompareEnabled()).toBe(true);
  });

  it("ignores any other value", () => {
    window.history.replaceState(null, "", "/?lensCompare=0");
    resetLensCompareCache();
    expect(lensCompareEnabled()).toBe(false);
  });
});
