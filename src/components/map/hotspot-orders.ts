import { DIRECTIVES } from "@/sim/directives";
import type { DirectiveId, InterventionKind } from "@/sim/types";

/** Why a region's state called for an order. */
export type HotspotTrigger = "load" | "active" | "growth" | "mask";

export interface HotspotOrder {
  id: DirectiveId;
  reason: string;
  trigger: HotspotTrigger;
}

export interface HotspotOrderInput {
  /** Hospital load against effective beds; 1 is full. */
  pressure: number;
  active: number;
  /** Active cases over the population. */
  activeShare: number;
  rt: number;
  /** Regions growing in this view, and how many the view has. */
  growing: number;
  regions: number;
  /** Measures already in force: an order already standing is not offered again. */
  inForce: ReadonlySet<InterventionKind>;
}

export const MAX_HOTSPOT_ORDERS = 3;

const order = (id: DirectiveId, trigger: HotspotTrigger, reason: string): HotspotOrder => ({
  id,
  trigger,
  reason,
});

/**
 * The response orders that fit a region's state, drawn only from the orders
 * the event system already knows (DIRECTIVES). Priority is need: overwhelmed
 * wards, then heavy active cases, then broad growth, then a local rising Rt.
 */
export function hotspotOrders(input: HotspotOrderInput): HotspotOrder[] {
  const candidates: HotspotOrder[] = [];
  if (input.pressure >= 0.8) {
    candidates.push(order("surge-beds", "load", "Wards near capacity"));
  }
  if (input.activeShare >= 0.005 || input.active >= 1_000) {
    candidates.push(order("isolate-cases", "active", "Active cases high"));
  }
  const broad = input.regions > 0 && input.growing >= Math.max(2, Math.ceil(input.regions / 2));
  if (input.rt > 1 && broad) {
    candidates.push(order("ground-domestic-travel", "growth", "Growth broad across the view"));
  }
  if (input.rt > 1.1) {
    candidates.push(order("mask-up", "mask", "Rt above 1 here"));
  }
  const fresh = candidates.filter(
    (entry) => !input.inForce.has(DIRECTIVES[entry.id].intervention.kind),
  );
  return fresh.slice(0, MAX_HOTSPOT_ORDERS);
}
