import { expect, it, vi } from "vitest";
import { pixiEnabled } from "@/components/map/pixi/pixi-flag";

it("defaults to Pixi when WebGL exists, honours ?renderer=svg, and falls back without WebGL", () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  window.history.replaceState(null, "", "/");
  expect(pixiEnabled()).toBe(true);
  window.history.replaceState(null, "", "/?renderer=svg");
  expect(pixiEnabled()).toBe(false);
  window.history.replaceState(null, "", "/?renderer=pixi");
  expect(pixiEnabled()).toBe(true);
  spy.mockReturnValue(null);
  window.history.replaceState(null, "", "/");
  expect(pixiEnabled()).toBe(false);
  spy.mockRestore();
});
