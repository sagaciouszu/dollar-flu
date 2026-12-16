/**
 * The one scan order of the watch desk. Placement and emphasis both follow it:
 * the open file is the work, its orders are the next thing the eye needs, the
 * condition and clock answer them, and the systems, tape and scope stay quiet
 * detail underneath.
 */
export const READOUT_ORDER = ["file", "orders", "condition", "status", "tape", "scope"] as const;

export type ReadoutStop = (typeof READOUT_ORDER)[number];

/** The text tier each stop may use: 1 primary, 2 secondary, 3 meta. */
export const READOUT_TIER: Record<ReadoutStop, 1 | 2 | 3> = {
  file: 1,
  orders: 2,
  condition: 2,
  status: 3,
  tape: 3,
  scope: 3,
};

/** Position of a stop in the scan, 1-based; 0 when it is not part of the order. */
export function scanPosition(stop: ReadoutStop): number {
  return READOUT_ORDER.indexOf(stop) + 1;
}
