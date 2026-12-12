import { describe, expect, it } from "vitest";
import { choiceLint, previewDirective, STANDING_ORDERS } from "@/lib/choice";
import { DEFAULT_EVENTS } from "@/sim/events";
import { PRESETS } from "@/sim/presets";

it("previews effect, cost and forecast for a measure", () => {
  const preview = previewDirective("close-schools", PRESETS.canon);
  expect(preview.effect).toMatch(/contact/i);
  expect(preview.cost).toMatch(/trust/i);
  expect(preview.forecast).toMatch(/days?/i);
  expect(preview.permanent).toBe(false);
});

it("marks a standing order permanent", () => {
  expect(STANDING_ORDERS.has("order-lockdown")).toBe(true);
  expect(previewDirective("order-lockdown", PRESETS.canon).permanent).toBe(true);
});

it("rejects a time-wasting action", () => {
  expect(choiceLint(["mask-up"])).toEqual([]);
});

describe("choiceLint", () => {
  it("rejects an empty choice list", () => {
    expect(choiceLint([])).not.toEqual([]);
  });

  it("rejects a duplicate action", () => {
    expect(choiceLint(["mask-up", "mask-up"]).length).toBeGreaterThan(0);
  });

  it("passes every action in the event registry", () => {
    const withActions = DEFAULT_EVENTS.filter(
      (event) => event.actions !== undefined && event.actions.length > 0,
    );
    expect(withActions.length).toBeGreaterThan(0);
    for (const event of withActions) {
      expect(choiceLint(event.actions ?? []), event.id).toEqual([]);
    }
  });
});
