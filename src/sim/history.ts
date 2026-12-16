import { AGGREGATE_IDS } from "@/sim/aggregate";
import { HORIZON_DAYS } from "@/sim/interventions";
import type { PatchEpi, PatchId, Snapshot } from "@/sim/types";

const FIELDS = 10; // s, e0-e2, i0-i2, h, r, d

function writeEpi(target: Float64Array, offset: number, state: PatchEpi): void {
  target[offset] = state.s;
  target[offset + 1] = state.e[0];
  target[offset + 2] = state.e[1];
  target[offset + 3] = state.e[2];
  target[offset + 4] = state.i[0];
  target[offset + 5] = state.i[1];
  target[offset + 6] = state.i[2];
  target[offset + 7] = state.h;
  target[offset + 8] = state.r;
  target[offset + 9] = state.d;
}

function readEpi(source: Float64Array, offset: number): PatchEpi {
  return {
    s: source[offset],
    e: [source[offset + 1], source[offset + 2], source[offset + 3]],
    i: [source[offset + 4], source[offset + 5], source[offset + 6]],
    h: source[offset + 7],
    r: source[offset + 8],
    d: source[offset + 9],
  };
}

/**
 * Bounded per-day snapshot store for timeline scrubbing and charts.
 * Frames are columnar Float64Arrays (~20 KB/day for the full tree), so a
 * year-long run costs tens of MB at worst, not hundreds. Old frames are
 * dropped once maxDays is exceeded.
 */
export class History {
  readonly leafIds: PatchId[];
  private readonly maxDays: number;
  private readonly frames = new Map<number, Float64Array>();
  private order: number[] = [];

  constructor(leafIds: PatchId[], maxDays = HORIZON_DAYS) {
    this.leafIds = leafIds;
    this.maxDays = maxDays;
  }

  record(day: number, snapshot: Snapshot): void {
    if (this.frames.has(day)) return;
    const ids = [...this.leafIds, ...AGGREGATE_IDS];
    const frame = new Float64Array(ids.length * FIELDS);
    for (let index = 0; index < ids.length; index++) {
      const id = ids[index];
      const state = snapshot.patches.get(id) ?? snapshot.aggregates.get(id);
      if (state) writeEpi(frame, index * FIELDS, state);
    }
    this.frames.set(day, frame);
    this.order.push(day);
    while (this.order.length > this.maxDays) {
      const oldest = this.order.shift();
      if (oldest !== undefined) this.frames.delete(oldest);
    }
  }

  at(day: number): Snapshot | null {
    const frame = this.frames.get(day);
    if (!frame) return null;
    const patches = new Map<PatchId, PatchEpi>();
    for (let index = 0; index < this.leafIds.length; index++) {
      patches.set(this.leafIds[index], readEpi(frame, index * FIELDS));
    }
    const aggregates = new Map<PatchId, PatchEpi>();
    for (let index = 0; index < AGGREGATE_IDS.length; index++) {
      aggregates.set(AGGREGATE_IDS[index], readEpi(frame, (this.leafIds.length + index) * FIELDS));
    }
    return { day, patches, aggregates };
  }

  get days(): number[] {
    return [...this.order];
  }
}
