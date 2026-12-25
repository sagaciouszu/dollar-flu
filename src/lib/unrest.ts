import { GUARD_UNREST_FRICTION, guardStageOf, guardSuppression } from "@/sim/guard";

/** The four-step civil-order scale, shared by the map lens and the status rail. */
export type UnrestId = "calm" | "watch" | "protest" | "riot";

export interface UnrestInput {
  /** Accumulated social strain, 0-100+. */
  strain: number;
  /** Government trust, 0-1. */
  trustGovernment: number;
  /** Active cases as a share of the patch population, 0-1. */
  activeShare: number;
  /** Unrest-linked transmissions in this patch recently. */
  recentEvents?: number;
  /** Guard deployment strength, 0-1: the street is suppressed by the stage, not the cause. */
  guardStrength?: number;
}

export interface UnrestState {
  id: UnrestId;
  label: string;
  glyph: string;
  score: number;
}

/** Band edges on the 0-1 score. Placeholder tuning for the balance sweep. */
export const UNREST_BANDS = { watch: 0.35, protest: 0.55, riot: 0.75 } as const;

const META: Record<UnrestId, { label: string; glyph: string }> = {
  calm: { label: "Calm", glyph: "○" },
  watch: { label: "Watch", glyph: "◇" },
  protest: { label: "Protest", glyph: "▲" },
  riot: { label: "Riot", glyph: "■" },
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Derived civil unrest for a place. It is never stored: the same inputs
 * always give the same reading, so a share code needs no extra state.
 * Strain and distrust carry most of the weight; case density and recent
 * unrest add the rest. Troops suppress the street score but not the cause -
 * the strain and distrust they create come back through the other terms.
 */
export function unrestOf(input: UnrestInput): UnrestState {
  const strain = clamp01(input.strain / 100);
  const distrust = clamp01(1 - input.trustGovernment);
  const density = clamp01(input.activeShare * 50);
  const events = clamp01((input.recentEvents ?? 0) / 4);
  const raw = 0.4 * strain + 0.4 * distrust + 0.15 * density + 0.05 * events;
  // Troops buy real calm on the street, by rung: the full 0.35 only at the
  // LMB stage, 0.55 of it for the JTF (see GUARD_SUPPRESSION). Concave so each
  // rung has to sell its own increment instead of rung 1 buying all the calm.
  // Each rung also brings its own pressure (GUARD_UNREST_FRICTION): the
  // grievance compounds with the stage while the suppression increment
  // shrinks, so past the JTF a hotter street can read worse under a heavier
  // line than under a lighter one. The weights are a proposed shape, not
  // swept numbers.
  const stage = guardStageOf(input.guardStrength ?? 0);
  const friction = stage === null ? { multiplier: 0, base: 0 } : GUARD_UNREST_FRICTION[stage];
  const score = clamp01(
    raw * (1 + friction.multiplier) +
      friction.base -
      0.35 * guardSuppression(input.guardStrength ?? 0),
  );
  const id: UnrestId =
    score >= UNREST_BANDS.riot
      ? "riot"
      : score >= UNREST_BANDS.protest
        ? "protest"
        : score >= UNREST_BANDS.watch
          ? "watch"
          : "calm";
  return { id, score, ...META[id] };
}
