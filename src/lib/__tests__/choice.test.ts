import { describe, expect, it } from "vitest";
import { choiceLint, previewDirective, rtPreview, STANDING_ORDERS } from "@/lib/choice";
import type { DarkZoneReading } from "@/lib/dark-zone";
import { emptyEpi } from "@/sim/aggregate";
import { DEFAULT_EVENTS } from "@/sim/events";
import { PRESETS } from "@/sim/presets";

it("previews effect, cost and forecast for a measure", () => {
  const preview = previewDirective("close-schools", PRESETS.canon);
  expect(preview.effect).toMatch(/contact/i);
  expect(preview.cost).toMatch(/trust/i);
  expect(preview.forecast).toMatch(/half-life/i);
  expect(preview.permanent).toBe(false);
});

it("marks a standing order permanent", () => {
  expect(STANDING_ORDERS.has("order-lockdown")).toBe(true);
  expect(previewDirective("order-lockdown", PRESETS.canon).permanent).toBe(true);
});

it("hold-to-confirms the inoculation mandate as a standing order", () => {
  expect(STANDING_ORDERS.has("order-mandatory-vax")).toBe(true);
  expect(previewDirective("order-mandatory-vax", PRESETS.canon).permanent).toBe(true);
});

it("hold-to-confirms the Dark Zone as a standing order", () => {
  expect(STANDING_ORDERS.has("declare-dark-zone")).toBe(true);
  const preview = previewDirective("declare-dark-zone", PRESETS.canon);
  expect(preview.permanent).toBe(true);
  expect(preview.effect).toMatch(/travel/i);
  expect(preview.effect).toMatch(/contact/i);
});

it("disables an extraction the Dark Zone cannot pay for", () => {
  const books = (supplies: number): DarkZoneReading => ({
    rung: "holding",
    line: "",
    travelLeak: 0,
    contamination: 0,
    supplies,
    gate: "sealed",
    gateWord: "SEALED",
  });
  expect(previewDirective("pull-people-out", PRESETS.canon, books(0)).disabledReason).toMatch(
    /supplies/i,
  );
  // One banked supply is still too poor: an extraction spends three.
  expect(previewDirective("pull-people-out", PRESETS.canon, books(1)).disabledReason).toMatch(
    /supplies/i,
  );
  expect(previewDirective("pull-people-out", PRESETS.canon, books(3)).disabledReason).toBeNull();
  // A caller that does not know the books makes no promise either way.
  expect(previewDirective("pull-people-out", PRESETS.canon).disabledReason).toBeNull();
  // No cordon standing is the same as zero supplies for an extraction.
  expect(previewDirective("pull-people-out", PRESETS.canon, null).disabledReason).toMatch(
    /supplies/i,
  );
});

describe("rtPreview", () => {
  const state = { ...emptyEpi(), s: 900_000 };

  it("projects the exact immediate Rt move of a contact order", () => {
    const rt = rtPreview("close-schools", PRESETS.canon, 0, state, 1_000_000);
    expect(rt).not.toBeNull();
    expect(rt?.after).toBeLessThan(rt?.before ?? 0);
  });

  it("declines an Rt promise where the order carries no contact effect", () => {
    expect(rtPreview("suspend-intl-travel", PRESETS.canon, 0, state, 1_000_000)).toBeNull();
    expect(rtPreview("surge-beds", PRESETS.canon, 0, state, 1_000_000)).toBeNull();
  });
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
