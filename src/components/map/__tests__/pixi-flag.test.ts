import { beforeEach, expect, it, vi } from "vitest";
import { pixiEnabled, resetWebglCache } from "@/components/map/pixi/pixi-flag";

beforeEach(() => {
  resetWebglCache();
  window.history.replaceState(null, "", "/");
});

it("defaults to Pixi when WebGL exists, honours ?renderer=svg, and falls back without WebGL", () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  expect(pixiEnabled()).toBe(true);
  window.history.replaceState(null, "", "/?renderer=svg");
  expect(pixiEnabled()).toBe(false);
  window.history.replaceState(null, "", "/?renderer=pixi");
  expect(pixiEnabled()).toBe(true);
  spy.mockReturnValue(null);
  resetWebglCache();
  window.history.replaceState(null, "", "/");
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
