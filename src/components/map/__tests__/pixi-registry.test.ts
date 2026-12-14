import { describe, expect, it } from "vitest";
import {
  CACHE_GPU_CAP_BYTES,
  cacheBytes,
  cacheResolution,
  drawableScale,
  pruneStale,
  zoomBucket,
} from "@/components/map/pixi/pixi-registry";

it("destroys and drops entries that are no longer live", () => {
  const destroyed: string[] = [];
  const make = (id: string) => ({ destroy: () => destroyed.push(id) });
  const registry = new Map([
    ["a", make("a")],
    ["b", make("b")],
    ["c", make("c")],
  ]);
  pruneStale(registry, new Set(["b"]));
  expect([...registry.keys()]).toEqual(["b"]);
  expect(destroyed.sort()).toEqual(["a", "c"]);
});

describe("zoomBucket", () => {
  it("rounds to half steps so a cached layer re-bakes rarely", () => {
    expect(zoomBucket(1)).toBe(1);
    expect(zoomBucket(1.2)).toBe(1);
    expect(zoomBucket(1.3)).toBe(1.5);
    expect(zoomBucket(2)).toBe(2);
    expect(zoomBucket(0.4)).toBe(1);
  });

  it("bakes at the shown scale, capped by the GPU budget", () => {
    // One texel per screen pixel: fit 0.6 at the bucket.
    expect(cacheResolution(2, 0.6, 960, 540)).toBeCloseTo(1.2);
    expect(cacheResolution(4, 0.6, 960, 540)).toBeCloseTo(2.4);
    // 32 MiB over a 960x540 frame caps at about 4, so bucket 8 does not bake at 8.
    const cap = Math.sqrt(CACHE_GPU_CAP_BYTES / (960 * 540 * 4));
    expect(cacheResolution(8, 0.6, 960, 540)).toBeCloseTo(cap);
    expect(cacheBytes(960, 540, cap)).toBeLessThanOrEqual(CACHE_GPU_CAP_BYTES + 1e-6);
    // Never below one texel per unit, and a retina bake wants twice as many.
    expect(cacheResolution(1, 0.2, 960, 540)).toBe(1);
    expect(cacheResolution(2, 0.6, 960, 540, 2)).toBeCloseTo(2.4);
  });
});

describe("drawableScale", () => {
  it("passes a finite positive scale through untouched", () => {
    expect(drawableScale(1)).toBe(1);
    expect(drawableScale(0.35)).toBe(0.35);
    expect(drawableScale(8)).toBe(8);
  });

  it("returns zero for a scale that cannot be drawn with", () => {
    for (const scale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(drawableScale(scale)).toBe(0);
    }
  });
});
