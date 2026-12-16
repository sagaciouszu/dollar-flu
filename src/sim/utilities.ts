import type { EvidenceRef } from "@/sim/model/evidence";
import type { InterventionKind } from "@/sim/types";

export type UtilitySystemId = "power" | "heating" | "plumbing";
export type UtilityRung = "nominal" | "strained" | "failing" | "down";
export type UtilityCauseId = "demand" | "maintenance" | "distrust";

export const UTILITY_SYSTEMS: readonly UtilitySystemId[] = ["power", "heating", "plumbing"];

export const UTILITY_SYSTEM_LABELS: Record<UtilitySystemId, string> = {
  power: "Power",
  heating: "Heating",
  plumbing: "Plumbing",
};

export const UTILITY_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "Utilities model, 2026-12-15",
  note: "Transposed from the cash-pressure model in src/sim/money.ts: acute demand takes the deaths weight, deferred maintenance takes the strain weight, distrust keeps its own. Audited the nine reports in docs/research on 2026-12-16: none holds a grid, water or heat outage statistic, only the canon rolling blackout that made the Dark Zone, so every magnitude is a design placeholder. The qualitative ordering follows COL-ANL-029 (power most immediate, heating upkeep-bound, water hospital-bound) and the timing follows the decision-window contract in balance-utilities-2026-12-15.md; a future anchor needs real outage or hospital-generator reliability data, which this repo does not have.",
};

export const UTILITY_PRESSURE_WEIGHTS = { demand: 0.5, maintenance: 0.3, distrust: 0.2 } as const;

export const UTILITY_RUNG_THRESHOLDS = { strained: 0.7, failing: 0.4, down: 0.15 } as const;

export const UTILITY_PRESSURE_FLOOR = 0.35;

export const UTILITY_DECAY_PER_DAY = 0.05;

export const UTILITY_RECOVERY_PER_DAY = 0.015;

export const UTILITY_MAINTENANCE_GAIN_PER_DAY = 0.003;

export const UTILITY_MAINTENANCE_REPAIR_PER_DAY = 0.012;

export const UTILITY_ACTIVE_PRESSURE_SCALE = 5;

export const UTILITY_RELIEF_CAP = 0.5;

export const UTILITY_RELIEF_CREDIT: Partial<Record<InterventionKind, number>> = {
  utilityRepair: 0.3,
  utilityRequisition: 0.35,
  mutualAid: 0.2,
};

export const UTILITY_REPAIR_PER_DAY: Partial<Record<InterventionKind, number>> = {
  utilityRepair: 0.018,
  mutualAid: 0.01,
};

export const UTILITY_REQUISITION_RESERVE_DAYS = 30;

export const UTILITY_REQUISITION_RESERVE_PER_DAY = 0.018;

export const UTILITY_CONTACT_AT_FULL: Record<UtilitySystemId, number> = {
  power: 0.12,
  heating: 0.1,
  plumbing: 0.06,
};

export const UTILITY_CAPACITY_AT_FULL = 0.1;

export const UTILITY_DEMAND_WEIGHTS: Record<
  UtilitySystemId,
  { load: number; active: number; deaths: number }
> = {
  power: { load: 0.6, active: 0.4, deaths: 0 },
  heating: { load: 0.3, active: 0.2, deaths: 0.3 },
  plumbing: { load: 0.5, active: 0.5, deaths: 0 },
};

export const UTILITY_RUNG_WORDS: Record<UtilityRung, string> = {
  nominal: "NOMINAL",
  strained: "STRAINED",
  failing: "FAILING",
  down: "DOWN",
};

export const UTILITY_RUNG_GLYPHS: Record<UtilityRung, string> = {
  nominal: "●",
  strained: "◐",
  failing: "▲",
  down: "■",
};

export const UTILITY_CAUSE_WORDS: Record<UtilityCauseId, string> = {
  demand: "DEMAND",
  maintenance: "DEFERRED UPKEEP",
  distrust: "DISTRUST",
};

const RUNG_ORDER: Record<UtilityRung, number> = { nominal: 0, strained: 1, failing: 2, down: 3 };

const clamp01 = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

export function utilityDeathsShare(usDeaths: number): number {
  return clamp01(Math.log10(Math.max(0, usDeaths) + 1) / 6);
}

export interface UtilityDemandInput {
  hospitalLoad: number;
  activeShare: number;
  deathsShare: number;
}

export function utilityDemand(system: UtilitySystemId, input: UtilityDemandInput): number {
  const weights = UTILITY_DEMAND_WEIGHTS[system];
  return clamp01(
    weights.load * clamp01(input.hospitalLoad) +
      weights.active * clamp01(input.activeShare * UTILITY_ACTIVE_PRESSURE_SCALE) +
      weights.deaths * clamp01(input.deathsShare),
  );
}

export interface UtilityPressureInput {
  demand: number;
  maintenance: number;
  distrust: number;
  relief?: number;
}

export interface UtilityPressureTerms {
  demand: number;
  maintenance: number;
  distrust: number;
  relief: number;
}

export function utilityPressureTerms(input: UtilityPressureInput): UtilityPressureTerms {
  return {
    demand: UTILITY_PRESSURE_WEIGHTS.demand * clamp01(input.demand),
    maintenance: UTILITY_PRESSURE_WEIGHTS.maintenance * clamp01(input.maintenance),
    distrust: UTILITY_PRESSURE_WEIGHTS.distrust * clamp01(input.distrust),
    relief: clamp01(input.relief ?? 0),
  };
}

export function utilityPressureScore(input: UtilityPressureInput): number {
  const terms = utilityPressureTerms(input);
  return clamp01(terms.demand + terms.maintenance + terms.distrust - terms.relief);
}

export function utilityCauseOfTerms(
  terms: Pick<UtilityPressureTerms, "demand" | "maintenance" | "distrust">,
): UtilityCauseId {
  if (terms.demand >= terms.maintenance && terms.demand >= terms.distrust) return "demand";
  if (terms.maintenance >= terms.distrust) return "maintenance";
  return "distrust";
}

export function utilityCause(input: UtilityPressureInput): UtilityCauseId {
  return utilityCauseOfTerms(utilityPressureTerms(input));
}

export function utilityRung(integrity: number): UtilityRung {
  const value = clamp01(integrity);
  if (value < UTILITY_RUNG_THRESHOLDS.down) return "down";
  if (value < UTILITY_RUNG_THRESHOLDS.failing) return "failing";
  if (value < UTILITY_RUNG_THRESHOLDS.strained) return "strained";
  return "nominal";
}

export function utilityRungAtLeast(rung: UtilityRung, target: UtilityRung): boolean {
  return RUNG_ORDER[rung] >= RUNG_ORDER[target];
}

export function utilityStress(integrity: number): number {
  return clamp01((1 - clamp01(integrity)) / (1 - UTILITY_RUNG_THRESHOLDS.down));
}

export function utilityRelief(kinds: readonly InterventionKind[]): number {
  let relief = 0;
  for (const kind of kinds) relief += UTILITY_RELIEF_CREDIT[kind] ?? 0;
  return Math.min(UTILITY_RELIEF_CAP, relief);
}

export function utilityRepairRate(kinds: readonly InterventionKind[]): number {
  let rate = 0;
  for (const kind of kinds) rate += UTILITY_REPAIR_PER_DAY[kind] ?? 0;
  return rate;
}

export interface UtilitySystemState {
  integrity: number;
  maintenance: number;
  pressure: number;
  terms: UtilityPressureTerms;
  warned: boolean;
  failed: boolean;
  recoveredOn: number | null;
}

export interface UtilitiesState {
  day: number;
  reserveUntil: number;
  systems: Record<UtilitySystemId, UtilitySystemState>;
}

const INITIAL_SYSTEM: UtilitySystemState = {
  integrity: 1,
  maintenance: 0,
  pressure: 0,
  terms: { demand: 0, maintenance: 0, distrust: 0, relief: 0 },
  warned: false,
  failed: false,
  recoveredOn: null,
};

export function initialUtilities(): UtilitiesState {
  return {
    day: 0,
    reserveUntil: 0,
    systems: {
      power: { ...INITIAL_SYSTEM, terms: { ...INITIAL_SYSTEM.terms } },
      heating: { ...INITIAL_SYSTEM, terms: { ...INITIAL_SYSTEM.terms } },
      plumbing: { ...INITIAL_SYSTEM, terms: { ...INITIAL_SYSTEM.terms } },
    },
  };
}

export interface UtilityStepInput {
  day: number;
  hospitalLoad: number;
  activeShare: number;
  usDeaths: number;
  trust: number;
  strain: number;
  kinds: readonly InterventionKind[];
}

export function advanceUtilities(state: UtilitiesState, input: UtilityStepInput): UtilitiesState {
  const relief = utilityRelief(input.kinds);
  const repair = utilityRepairRate(input.kinds);
  const reserveUntil = input.kinds.includes("utilityRequisition")
    ? Math.max(state.reserveUntil, input.day + 1 + UTILITY_REQUISITION_RESERVE_DAYS)
    : state.reserveUntil;
  const reserve = input.day < reserveUntil ? UTILITY_REQUISITION_RESERVE_PER_DAY : 0;
  const upkeep =
    repair > 0
      ? -UTILITY_MAINTENANCE_REPAIR_PER_DAY
      : UTILITY_MAINTENANCE_GAIN_PER_DAY * (0.25 + clamp01(input.strain / 100));
  const distrust = 1 - clamp01(input.trust);
  const deathsShare = utilityDeathsShare(input.usDeaths);
  const systems = {} as Record<UtilitySystemId, UtilitySystemState>;
  for (const id of UTILITY_SYSTEMS) {
    const before = state.systems[id];
    const maintenance = clamp01(before.maintenance + upkeep);
    const demand = utilityDemand(id, {
      hospitalLoad: input.hospitalLoad,
      activeShare: input.activeShare,
      deathsShare,
    });
    const terms = utilityPressureTerms({ demand, maintenance, distrust, relief });
    const pressure = clamp01(terms.demand + terms.maintenance + terms.distrust - terms.relief);
    const above = Math.max(0, pressure - UTILITY_PRESSURE_FLOOR);
    const below = Math.max(0, UTILITY_PRESSURE_FLOOR - pressure);
    const rungBefore = utilityRung(before.integrity);
    const integrity = clamp01(
      before.integrity -
        UTILITY_DECAY_PER_DAY * above +
        UTILITY_RECOVERY_PER_DAY * below +
        repair +
        (rungBefore === "nominal" ? 0 : reserve),
    );
    const rung = utilityRung(integrity);
    const warned = before.warned || rung === "failing" || rung === "down";
    const failed = before.failed || rung === "down";
    let recoveredOn = before.recoveredOn;
    if (rung !== "failing" && rung !== "down" && recoveredOn === null && before.warned) {
      recoveredOn = input.day;
    }
    if (rung === "failing" || rung === "down") recoveredOn = null;
    systems[id] = { integrity, maintenance, pressure, terms, warned, failed, recoveredOn };
  }
  return { day: input.day, reserveUntil, systems };
}

export function utilityContactMultiplier(state: UtilitiesState): number {
  let multiplier = 1;
  for (const id of UTILITY_SYSTEMS) {
    multiplier *= 1 + UTILITY_CONTACT_AT_FULL[id] * utilityStress(state.systems[id].integrity);
  }
  return multiplier;
}

export function utilityCapacityMultiplier(state: UtilitiesState): number {
  return 1 - UTILITY_CAPACITY_AT_FULL * utilityStress(state.systems.plumbing.integrity);
}

export interface UtilitySystemReading extends UtilitySystemState {
  id: UtilitySystemId;
  label: string;
  rung: UtilityRung;
  rungWord: string;
  glyph: string;
  cause: UtilityCauseId;
  causeLine: string;
  isacLine: string;
}

export interface UtilitiesReading {
  day: number;
  systems: Record<UtilitySystemId, UtilitySystemReading>;
  worst: UtilitySystemId;
  rung: UtilityRung;
  contactMultiplier: number;
  capacityMultiplier: number;
  isacLine: string;
}

function worstUtility(systems: Record<UtilitySystemId, UtilitySystemReading>): UtilitySystemId {
  let worst: UtilitySystemId = UTILITY_SYSTEMS[0];
  for (const id of UTILITY_SYSTEMS) {
    if (RUNG_ORDER[systems[id].rung] > RUNG_ORDER[systems[worst].rung]) worst = id;
  }
  return worst;
}

function causeValue(terms: UtilityPressureTerms, cause: UtilityCauseId): number {
  return cause === "demand"
    ? terms.demand
    : cause === "maintenance"
      ? terms.maintenance
      : terms.distrust;
}

export function utilitiesReading(state: UtilitiesState): UtilitiesReading {
  const systems = {} as Record<UtilitySystemId, UtilitySystemReading>;
  for (const id of UTILITY_SYSTEMS) {
    const system = state.systems[id];
    const rung = utilityRung(system.integrity);
    const cause = utilityCauseOfTerms(system.terms);
    const label = UTILITY_SYSTEM_LABELS[id];
    const causeWord = UTILITY_CAUSE_WORDS[cause];
    systems[id] = {
      ...system,
      id,
      label,
      rung,
      rungWord: UTILITY_RUNG_WORDS[rung],
      glyph: UTILITY_RUNG_GLYPHS[rung],
      cause,
      causeLine: `${causeWord} LEADS · ${causeValue(system.terms, cause).toFixed(2)}`,
      isacLine: `${label.toUpperCase()} // ${UTILITY_RUNG_WORDS[rung]} · ${causeWord} LEADS · ${system.integrity.toFixed(2)}`,
    };
  }
  const worst = worstUtility(systems);
  return {
    day: state.day,
    systems,
    worst,
    rung: systems[worst].rung,
    contactMultiplier: utilityContactMultiplier(state),
    capacityMultiplier: utilityCapacityMultiplier(state),
    isacLine: systems[worst].isacLine,
  };
}
