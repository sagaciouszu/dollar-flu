import { describe, expect, it } from "vitest";
import { drawableScale, pruneStale } from "@/components/map/pixi/pixi-registry";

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
