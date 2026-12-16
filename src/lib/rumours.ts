import { draw } from "@/sim/rng";
import type { PatchId } from "@/sim/types";

/**
 * Rumours: unverified talk that can arise around a hot region. Every roll is
 * a pure hash of the run seed, the patch and the day, so the same run always
 * raises the same rumour with the same truth - never Math.random.
 */
export type RumourStatus = "open" | "verifying" | "verified" | "acted" | "ignored";
export type RumourChoice = "act" | "ignore";
export type RumourOutcomeId = "true-edge" | "false-cost" | "missed" | "nothing";
export type RumourStage =
  | "open"
  | "verifying"
  | "verified-true"
  | "verified-false"
  | "acted"
  | "ignored";

export interface RumourRecord {
  id: string;
  patch: PatchId;
  day: number;
  claim: string;
  truth: boolean;
  status: RumourStatus;
  /** Day the verification completes; set when the player asks for it. */
  verifyDay?: number;
  outcome?: RumourOutcomeId;
}

export interface RumourOutcome {
  id: RumourOutcomeId;
  label: string;
  /** Signed change to the named trust reservoir: positive is a gain. */
  trust: number;
  trustTarget: "government" | "publicHealth";
  /** Signed change to social strain. */
  strain: number;
}

/** How long a verification takes: two days of the outbreak run on. */
export const RUMOUR_VERIFY_DAYS = 2;

const CLAIMS: readonly string[] = [
  "Word at the water point: the queue itself is making people sick.",
  "A nurse says the ward count is higher than the board shows.",
  "Talk at the market: three households down with the same fever.",
  "A driver reports the checkpoint is turning away the sick.",
  "The vaccination site is said to be short of doses.",
];

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export function rumourId(patch: PatchId, day: number): string {
  return `rumour:${patch}:${day}`;
}

export interface RumourSeedInput {
  seed: number;
  patch: PatchId;
  day: number;
  /** Active cases over the population: hot ground talks more and lies less. */
  activeShare: number;
  /** Hospital load against beds. */
  pressure: number;
}

/**
 * The rumour unverified talk raises for a patch on a day, or null when the
 * talk dies. A hotter region raises one more often, and its rumour is more
 * likely true - but never certain.
 */
export function rumourFor(input: RumourSeedInput): RumourRecord | null {
  const heat = clamp01(input.activeShare / 0.01);
  const chance = Math.min(1, 0.35 + 0.5 * heat + 0.15 * clamp01(input.pressure));
  const roll = draw(input.seed, `rumour:${input.patch}`, input.day, 0);
  if (roll > chance) return null;
  const truthRoll = draw(input.seed, `rumour-truth:${input.patch}`, input.day, 1);
  const truth = truthRoll < 0.2 + 0.6 * heat;
  const claimRoll = draw(input.seed, `rumour-claim:${input.patch}`, input.day, 2);
  const claim = CLAIMS[Math.min(CLAIMS.length - 1, Math.floor(claimRoll * CLAIMS.length))];
  return {
    id: rumourId(input.patch, input.day),
    patch: input.patch,
    day: input.day,
    claim,
    truth,
    status: "open",
  };
}

/** What acting on or ignoring a rumour costs, decided by whether it was true. */
export function rumourOutcome(truth: boolean, choice: RumourChoice): RumourOutcome {
  if (choice === "act") {
    return truth
      ? {
          id: "true-edge",
          label: "Lead confirmed: trust up, strain eased",
          trust: 0.02,
          trustTarget: "publicHealth",
          strain: -2,
        }
      : {
          id: "false-cost",
          label: "False lead: trust paid for nothing",
          trust: -0.05,
          trustTarget: "government",
          strain: 4,
        };
  }
  return truth
    ? {
        id: "missed",
        label: "Signal missed: the hot spot gets worse",
        trust: -0.02,
        trustTarget: "government",
        strain: 4,
      }
    : {
        id: "nothing",
        label: "Noise: nothing happened",
        trust: 0,
        trustTarget: "government",
        strain: 0,
      };
}

/** Where a rumour stands today: a pending verification clears on its day. */
export function rumourStage(record: RumourRecord, day: number): RumourStage {
  if (record.status === "acted") return "acted";
  if (record.status === "ignored") return "ignored";
  if (record.status === "verifying") {
    if (record.verifyDay === undefined || day < record.verifyDay) return "verifying";
    return record.truth ? "verified-true" : "verified-false";
  }
  if (record.status === "verified") return record.truth ? "verified-true" : "verified-false";
  return "open";
}

/** A rumour still waiting on the player or on confirmation. */
export function rumourUnresolved(record: RumourRecord): boolean {
  return record.status === "open" || record.status === "verifying";
}
