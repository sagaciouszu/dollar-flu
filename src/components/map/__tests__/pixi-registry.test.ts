import { expect, it } from "vitest";
import { pruneStale } from "@/components/map/pixi/pixi-registry";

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
