import { beforeEach, expect, it, vi } from "vitest";
import { pixiEnabled, resetWebglCache } from "@/components/map/pixi/pixi-flag";

beforeEach(() => {
  resetWebglCache();
});

it("draws with WebGL and shows the notice without it", () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  expect(pixiEnabled()).toBe(true);
  spy.mockReturnValue(null);
  resetWebglCache();
  expect(pixiEnabled()).toBe(false);
  spy.mockRestore();
});

it("treats a throwing context probe as no WebGL", () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
    throw new Error("no context");
  });
  expect(pixiEnabled()).toBe(false);
  spy.mockRestore();
});

it("probes WebGL once, not on every render", () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  expect(pixiEnabled()).toBe(true);
  expect(pixiEnabled()).toBe(true);
  expect(spy).toHaveBeenCalledTimes(1);
  spy.mockRestore();
});
