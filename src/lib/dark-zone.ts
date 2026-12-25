/**
 * The Dark Zone's own books, the minimal adopted model:
 * contamination rises with the outbreak inside and falls with supplies,
 * the gate is sealed or open to supply runs only - a slapdash quarantine
 * that keeps people in; it never opens for passage out - and the zone can
 * be lost or stabilised. Pure state - the caller decides
 * how orders and events map onto it, and nothing here touches the engine.
 */
export type DarkZoneGate = "sealed" | "supply";

export interface DarkZoneState {
  /** 0-100: the pressure inside the cordon. */
  contamination: number;
  /** 0-10: what the zone can still spend. */
  supplies: number;
  gate: DarkZoneGate;
  /** Consecutive days at or under the stabilisation line. */
  stableDays: number;
  lost: boolean;
  stabilised: boolean;
}

export const DARK_ZONE = {
  /** Contamination per 10k active inside per day. */
  perActive: 1,
  /** A day inside the zone always costs at least this. */
  minRise: 0.2,
  /** Supplies delivered by one order. */
  supplyDelivery: 2,
  /** Supplies lost to a day of looking away: checkpoint stock spoils
   * unmanaged at the line. */
  neglectDrain: 1,
  /** Contamination removed by one supply spent. */
  supplyEffect: 4,
  /** Contamination removed by one extraction. */
  extractEffect: 3,
  /** Supplies one extraction spends. Deliberately dear: pulling people out
   * is a rare run, not a routine door. */
  extractCost: 3,
  /** At or under this for stableDaysToHold days the zone stabilises. */
  stableLine: 20,
  stableDaysToHold: 10,
  /** Travel leak by gate state (share of travel still running). */
  leak: { sealed: 0, supply: 0.05 } as const,
} as const;

/** How long a lost zone spills into the boroughs around it. */
export const DARK_ZONE_LOST_DAYS = 30;

/** The contact multiplier around a lost zone. */
export const DARK_ZONE_LOST_CONTACT = 1.2;

/**
 * The contact factor a lost zone spills for its first month. The engine keeps
 * one contact modifier for the whole estimate, so this is applied there; the
 * cordon's own cut still outweighs it.
 */
export function lostZoneSpill(lostDays: number): number {
  return lostDays > 0 && lostDays <= DARK_ZONE_LOST_DAYS ? DARK_ZONE_LOST_CONTACT : 1;
}

export function initialDarkZone(): DarkZoneState {
  return {
    contamination: 0,
    supplies: 0,
    gate: "sealed",
    stableDays: 0,
    lost: false,
    stabilised: false,
  };
}

export interface DarkZoneInput {
  /** Active cases inside the zone's patch today. */
  activeInside: number;
  sendSupplies?: boolean;
  /** Pull people out: spends three supplies. */
  extract?: boolean;
  /** Look away for a day: banked supplies spoil at the checkpoint. */
  neglect?: boolean;
  /** Hold the line: no change except the day's own rise. */
  hold?: boolean;
  /** The gate state after today's orders. */
  gate?: DarkZoneGate;
}

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value));

export function advanceDarkZone(state: DarkZoneState, input: DarkZoneInput): DarkZoneState {
  if (state.lost) return state;
  const gate = input.gate ?? state.gate;
  let supplies = Math.min(10, state.supplies + (input.sendSupplies ? DARK_ZONE.supplyDelivery : 0));
  if (input.neglect) supplies = Math.max(0, supplies - DARK_ZONE.neglectDrain);
  let contamination =
    state.contamination +
    Math.max(DARK_ZONE.minRise, (input.activeInside / 10_000) * DARK_ZONE.perActive);
  if (input.extract && supplies >= DARK_ZONE.extractCost) {
    supplies -= DARK_ZONE.extractCost;
    contamination -= DARK_ZONE.extractEffect;
  }
  if (input.sendSupplies && supplies >= 1) {
    supplies -= 1;
    contamination -= DARK_ZONE.supplyEffect;
  }
  contamination = clamp(contamination, 0, 100);
  const lost = contamination >= 100;
  const stableDays = contamination <= DARK_ZONE.stableLine && !lost ? state.stableDays + 1 : 0;
  return {
    contamination,
    supplies,
    gate,
    stableDays,
    lost,
    // Stability is the current books, not a latch on the best day the zone
    // ever had: contamination above the line resets stableDays, so the rung
    // and the cordon's strain discount cannot outlive the calm that earned them.
    stabilised: !lost && stableDays >= DARK_ZONE.stableDaysToHold,
  };
}

export type DarkZoneRung = "holding" | "strained" | "critical" | "stable" | "lost";

export interface DarkZoneReading {
  rung: DarkZoneRung;
  line: string;
  travelLeak: number;
  /** The rounded book values, for compact surfaces (the systems strip). */
  contamination: number;
  supplies: number;
  gate: DarkZoneGate;
  gateWord: string;
}

const GATE_WORD: Record<DarkZoneGate, string> = {
  sealed: "SEALED",
  supply: "SUPPLY ONLY",
};

export function darkZoneReading(state: DarkZoneState): DarkZoneReading {
  // The bands come first: a zone that was stabilised and is now at 99 is
  // critical, not stable.
  const rung: DarkZoneRung = state.lost
    ? "lost"
    : state.contamination >= 70
      ? "critical"
      : state.contamination >= 40
        ? "strained"
        : state.stabilised
          ? "stable"
          : "holding";
  return {
    rung,
    line: `DARK ZONE · CONTAMINATION ${Math.round(state.contamination)} · SUPPLIES ${state.supplies.toFixed(1)} · GATE ${GATE_WORD[state.gate]}`,
    travelLeak: DARK_ZONE.leak[state.gate],
    contamination: Math.round(state.contamination),
    supplies: state.supplies,
    gate: state.gate,
    gateWord: GATE_WORD[state.gate],
  };
}
