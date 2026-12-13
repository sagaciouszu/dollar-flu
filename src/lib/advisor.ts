import type { CashPressure } from "@/sim/money";

/** One system's first appearance, explained once per run by the desk voice. */
export interface Intro {
  id: "strain" | "cash";
  text: string;
  tone: "info" | "warning";
}

/** The one-time lines, in the order they are allowed to speak. */
export const INTROS: readonly Intro[] = [
  {
    id: "strain",
    text: "Strain: the price of order. Enforcement adds it, reassurance eases it, and it decays slowly once measures lift.",
    tone: "warning",
  },
  {
    id: "cash",
    text: "Cash regime: this disease travels on money. A bank holiday or a deposit guarantee calms it.",
    tone: "info",
  },
] as const;

export interface IntroRead {
  strain: number;
  cash: CashPressure;
}

/**
 * The first system that has just become real and has never spoken, or null.
 * Staged: one at a time, only once, and only when the value is no longer a
 * default, so a new player meets each pressure when it matters.
 */
export function firstIntro(read: IntroRead, introduced: ReadonlySet<string>): Intro | null {
  for (const intro of INTROS) {
    if (introduced.has(intro.id)) continue;
    if (intro.id === "strain" && read.strain > 0) return intro;
    if (intro.id === "cash" && read.cash !== "normal") return intro;
  }
  return null;
}
