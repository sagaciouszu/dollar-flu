import { beforeEach, expect, it } from "vitest";
import { clearPixiDebug, dumpPixiDebug, pixiDebug } from "@/lib/pixi-debug";

beforeEach(() => clearPixiDebug());

it("records diagnostics that survive a read", () => {
  pixiDebug("app:create", { width: 100 });
  pixiDebug("app:ready");
  const entries = dumpPixiDebug();
  expect(entries.length).toBeGreaterThanOrEqual(2);
  expect(entries.at(-1)?.kind).toBe("app:ready");
});

it("clears the buffer", () => {
  pixiDebug("x");
  clearPixiDebug();
  expect(dumpPixiDebug()).toHaveLength(0);
});

it("never throws on corrupt storage", () => {
  localStorage.setItem("dollar-flu:pixi-debug", "{oops");
  expect(() => pixiDebug("y")).not.toThrow();
  expect(() => dumpPixiDebug()).not.toThrow();
});
