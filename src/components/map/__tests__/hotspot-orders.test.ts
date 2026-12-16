import { describe, expect, it } from "vitest";
import {
  type HotspotOrderInput,
  hotspotOrders,
  MAX_HOTSPOT_ORDERS,
} from "@/components/map/hotspot-orders";
import { DIRECTIVES } from "@/sim/directives";
import type { InterventionKind } from "@/sim/types";

const base: HotspotOrderInput = {
  pressure: 0,
  active: 0,
  activeShare: 0,
  rt: 0.8,
  growing: 0,
  regions: 10,
  inForce: new Set<InterventionKind>(),
};

const ids = (input: Partial<HotspotOrderInput>) =>
  hotspotOrders({ ...base, ...input }).map((entry) => entry.id);

describe("hotspotOrders", () => {
  it("surges beds first when the wards are near capacity", () => {
    expect(ids({ pressure: 0.9 })).toEqual(["surge-beds"]);
    expect(ids({ pressure: 1.4 })).toEqual(["surge-beds"]);
  });

  it("isolates cases when active cases are high", () => {
    expect(ids({ activeShare: 0.01 })).toEqual(["isolate-cases"]);
    expect(ids({ active: 2_000 })).toEqual(["isolate-cases"]);
  });

  it("limits travel only when growth is broad, not for one hot region", () => {
    expect(ids({ rt: 1.2, growing: 6, regions: 10 })).toEqual([
      "ground-domestic-travel",
      "mask-up",
    ]);
    expect(ids({ rt: 1.2, growing: 1, regions: 10 })).toEqual(["mask-up"]);
    expect(ids({ rt: 0.9, growing: 6, regions: 10 })).toEqual([]);
  });

  it("does not offer a measure already in force", () => {
    expect(ids({ pressure: 1.2, inForce: new Set<InterventionKind>(["surge"]) })).toEqual([]);
    expect(
      ids({
        pressure: 1.2,
        activeShare: 0.02,
        inForce: new Set<InterventionKind>(["surge"]),
      }),
    ).toEqual(["isolate-cases"]);
  });

  it("returns nothing when every fitting measure is already in force", () => {
    const orders = hotspotOrders({
      ...base,
      pressure: 1.2,
      inForce: new Set<InterventionKind>(["surge"]),
    });
    expect(orders).toEqual([]);
  });

  it("never exceeds the cap and only names real directives", () => {
    const orders = hotspotOrders({
      ...base,
      pressure: 1,
      activeShare: 0.02,
      rt: 1.4,
      growing: 9,
    });
    expect(orders.length).toBeLessThanOrEqual(MAX_HOTSPOT_ORDERS);
    for (const entry of orders) {
      expect(DIRECTIVES[entry.id]).toBeDefined();
      expect(entry.reason.length).toBeGreaterThan(0);
    }
  });
});
