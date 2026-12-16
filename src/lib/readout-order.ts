/**
 * The one scan order of the watch desk. Placement and emphasis both follow it:
 * the condition and the clock lead, the open file is the work, its orders are
 * the next thing the eye needs, then the tape's history, the scope's context
 * and finally the instrument rail's detail.
 */
export const READOUT_ORDER = ["condition", "file", "orders", "tape", "scope", "status"] as const;

export type ReadoutStop = (typeof READOUT_ORDER)[number];

/** The text tier each stop may use: 1 primary, 2 secondary, 3 meta. */
export const READOUT_TIER: Record<ReadoutStop, 1 | 2 | 3> = {
  condition: 1,
  file: 1,
  orders: 2,
  tape: 3,
  scope: 3,
  status: 3,
};

/** Position of a stop in the scan, 1-based; 0 when it is not part of the order. */
export function scanPosition(stop: ReadoutStop): number {
  return READOUT_ORDER.indexOf(stop) + 1;
}
