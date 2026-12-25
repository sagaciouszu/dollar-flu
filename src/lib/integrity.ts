import { guardStageOf } from "@/sim/guard";

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export type IntegrityBand = "firm" | "strained" | "loose" | "agenda";

export interface CommandIntegrity {
  /** 0-100: how much of the force still answers to the desk. */
  value: number;
  band: IntegrityBand;
  word: string;
}

/**
 * Band edges on the 0-100 readout. At "loose" the Guard starts deciding for
 * itself; at "agenda" it decides against the desk's record. The events read
 * the same edges, so the meter and the story cannot disagree.
 */
export const INTEGRITY_BANDS = { firm: 70, strained: 45, loose: 25 } as const;

const WORD: Record<IntegrityBand, string> = {
  firm: "FIRM",
  strained: "STRAINED",
  loose: "LOOSE",
  agenda: "OWN AGENDA",
};

/**
 * The desk's hold on the Guard, derived so it can be shown and argued with.
 * Three drags, each proposed rather than swept:
 * - strain: an exhausted chain decides at the checkpoint;
 * - low trust: the force stops believing the desk's orders are the winning side;
 * - the stage itself: a contractor answers to a contract, the battalion to itself.
 * No hidden meter: this value is what the command strip prints and what the
 * autonomy events read.
 */
export function commandIntegrityOf(input: {
  strain: number;
  trustGovernment: number;
  guardStrength: number;
}): CommandIntegrity {
  const stage = guardStageOf(input.guardStrength) ?? 0;
  const strainHit = clamp01(input.strain / 100) * 45;
  const trustHit = (1 - clamp01(input.trustGovernment)) * 35;
  const stageHit = stage * 5;
  const value = Math.round(Math.min(100, Math.max(0, 100 - strainHit - trustHit - stageHit)));
  const band: IntegrityBand =
    value < INTEGRITY_BANDS.loose
      ? "agenda"
      : value < INTEGRITY_BANDS.strained
        ? "loose"
        : value < INTEGRITY_BANDS.firm
          ? "strained"
          : "firm";
  return { value, band, word: WORD[band] };
}
