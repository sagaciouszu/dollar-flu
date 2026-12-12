import type { Tone } from "@/components/shd/kit";
import type { CashPressure } from "@/sim/money";

/**
 * The condition ladder: one UI-derived read of how close the run is to
 * collapse, from capacity, trust, strain and the cash regime. Pure and
 * deterministic - no engine state is changed here.
 */
export type ConditionId = "stable" | "strained" | "critical" | "imminent" | "collapsed";

export interface ConditionInput {
  hospitalLoad: number;
  trustGovernment: number;
  trustPublicHealth: number;
  strain: number;
  cash: CashPressure;
  deaths: number;
  deathsYesterday: number;
  loadYesterday: number | null;
}

export interface ConditionState {
  id: ConditionId;
  label: string;
  glyph: string;
  tone: Tone;
  cause: string | null;
  daysToFailure: number | null;
}

/**
 * Placeholder thresholds for the balance pass: each dimension is graded at
 * strained / critical / collapsed, and a projected crossing within
 * `imminentDays` lifts the ladder to imminent.
 */
export const CONDITION_THRESHOLDS = {
  hospitalLoad: { strained: 0.8, critical: 1, collapsed: 1.5 },
  trust: { strained: 0.4, critical: 0.25, collapsed: 0.1 },
  strain: { strained: 30, critical: 60, collapsed: 90 },
  imminentDays: 3,
} as const;

/** Daily trust decay assumed when no trust history is available. */
export const TRUST_DECAY_PER_DAY = 0.02;
/** Daily strain growth assumed when no strain history is available. */
export const STRAIN_DECAY_PER_DAY = 5;

/** Names used for the causing dimension in the instrument and banner. */
export const CONDITION_CAUSES = {
  hospitalLoad: "HOSPITAL CAPACITY",
  trustGovernment: "GOVERNMENT CONFIDENCE",
  trustPublicHealth: "PUBLIC-HEALTH CONFIDENCE",
  strain: "SOCIAL STRAIN",
  cash: "CASH PRESSURE",
} as const;

export const CONDITION_META: Record<ConditionId, { label: string; glyph: string; tone: Tone }> = {
  stable: { label: "STABLE", glyph: "●", tone: "default" },
  strained: { label: "STRAINED", glyph: "▲", tone: "warning" },
  critical: { label: "CRITICAL", glyph: "■", tone: "danger" },
  imminent: { label: "COLLAPSE IMMINENT", glyph: "◈", tone: "danger" },
  collapsed: { label: "COLLAPSED", glyph: "✖", tone: "danger" },
};

/** One graded dimension: current band (0 ok .. 3 collapsed) and days to its critical threshold. */
interface Dimension {
  label: string;
  level: number;
  days: number;
}

/** Absorbs float noise so 2.0000000000000004 still rounds up to 2 days. */
const EPSILON = 1e-9;

interface BandThresholds {
  strained: number;
  critical: number;
  collapsed: number;
}

/** Grade a value where higher is worse (load, strain). */
function bandHigh(value: number, thresholds: BandThresholds): number {
  if (value >= thresholds.collapsed) return 3;
  if (value >= thresholds.critical) return 2;
  if (value >= thresholds.strained) return 1;
  return 0;
}

/** Grade a value where lower is worse (trust). */
function bandLow(value: number, thresholds: BandThresholds): number {
  if (value <= thresholds.collapsed) return 3;
  if (value <= thresholds.critical) return 2;
  if (value <= thresholds.strained) return 1;
  return 0;
}

/** Days until a rising value crosses its threshold; Infinity once crossed or flat. */
function daysRising(value: number, threshold: number, delta: number): number {
  const remaining = threshold - value;
  if (remaining <= 0 || delta <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.ceil(remaining / delta - EPSILON));
}

/** Days until a falling value crosses its threshold; Infinity once crossed or flat. */
function daysFalling(value: number, threshold: number, decay: number): number {
  const remaining = value - threshold;
  if (remaining <= 0 || decay <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.ceil(remaining / decay - EPSILON));
}

/** The next worse failure threshold: collapsed once critical, otherwise critical. */
function nextThreshold(level: number, thresholds: BandThresholds): number {
  return level >= 2 ? thresholds.collapsed : thresholds.critical;
}

function dimensionsOf(input: ConditionInput): Dimension[] {
  const thresholds = CONDITION_THRESHOLDS;
  const trust = Math.min(input.trustGovernment, input.trustPublicHealth);
  const trustLabel =
    input.trustPublicHealth <= input.trustGovernment
      ? CONDITION_CAUSES.trustPublicHealth
      : CONDITION_CAUSES.trustGovernment;
  const loadLevel = bandHigh(input.hospitalLoad, thresholds.hospitalLoad);
  const trustLevel = bandLow(trust, thresholds.trust);
  const strainLevel = bandHigh(input.strain, thresholds.strain);

  return [
    {
      label: CONDITION_CAUSES.hospitalLoad,
      level: loadLevel,
      days:
        input.loadYesterday === null
          ? Number.POSITIVE_INFINITY
          : daysRising(
              input.hospitalLoad,
              nextThreshold(loadLevel, thresholds.hospitalLoad),
              input.hospitalLoad - input.loadYesterday,
            ),
    },
    {
      label: trustLabel,
      level: trustLevel,
      days: daysFalling(trust, nextThreshold(trustLevel, thresholds.trust), TRUST_DECAY_PER_DAY),
    },
    {
      label: CONDITION_CAUSES.strain,
      level: strainLevel,
      days: daysRising(
        input.strain,
        nextThreshold(strainLevel, thresholds.strain),
        STRAIN_DECAY_PER_DAY,
      ),
    },
    {
      label: CONDITION_CAUSES.cash,
      level: input.cash === "run" ? 2 : input.cash === "hoarding" ? 1 : 0,
      days: Number.POSITIVE_INFINITY,
    },
  ];
}

/**
 * The dimension that names the cause: the soonest projected crossing for
 * imminent, otherwise the highest current band; ties keep the earlier
 * dimension in capacity -> trust -> strain -> cash order.
 */
function worstDimension(dimensions: Dimension[], id: ConditionId): Dimension {
  return dimensions.reduce((worst, dimension) => {
    if (id === "imminent" && dimension.days !== worst.days) {
      return dimension.days < worst.days ? dimension : worst;
    }
    return dimension.level > worst.level ? dimension : worst;
  });
}

export function conditionOf(input: ConditionInput): ConditionState {
  const dimensions = dimensionsOf(input);
  const daysToFailure = Math.min(...dimensions.map((dimension) => dimension.days));
  const collapsed = dimensions.some((dimension) => dimension.level >= 3);
  const imminent = !collapsed && daysToFailure <= CONDITION_THRESHOLDS.imminentDays;
  const critical = dimensions.some((dimension) => dimension.level >= 2);
  const strained = dimensions.some((dimension) => dimension.level >= 1);

  let id: ConditionId = "stable";
  if (collapsed) id = "collapsed";
  else if (imminent) id = "imminent";
  else if (critical) id = "critical";
  else if (strained) id = "strained";

  const meta = CONDITION_META[id];
  const worst = id === "stable" || id === "strained" ? null : worstDimension(dimensions, id);

  return {
    id,
    label: meta.label,
    glyph: meta.glyph,
    tone: meta.tone,
    cause: worst?.label ?? null,
    daysToFailure: id === "imminent" ? daysToFailure : null,
  };
}
