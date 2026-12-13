import { DEFAULT_INTERRUPT_BUDGET, type InterruptBudget } from "@/lib/triage";

/** localStorage key for the player-owned interruption budget. */
export const INTERRUPT_BUDGET_KEY = "dollar-flu:interrupt-budget";

const CATEGORIES = Object.keys(DEFAULT_INTERRUPT_BUDGET) as (keyof InterruptBudget)[];

/** A stored value is a budget only when every category is a boolean. */
const isBudget = (value: unknown): value is InterruptBudget => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return CATEGORIES.every((category) => typeof record[category] === "boolean");
};

/**
 * Read the interruption budget, falling back to the defaults when storage is
 * unavailable, empty or corrupt. Unknown keys in a valid record are dropped.
 */
export function loadInterruptBudget(): InterruptBudget {
  if (typeof window === "undefined") return { ...DEFAULT_INTERRUPT_BUDGET };
  try {
    const raw = window.localStorage.getItem(INTERRUPT_BUDGET_KEY);
    if (!raw) return { ...DEFAULT_INTERRUPT_BUDGET };
    const parsed: unknown = JSON.parse(raw);
    if (!isBudget(parsed)) return { ...DEFAULT_INTERRUPT_BUDGET };
    const budget = { ...DEFAULT_INTERRUPT_BUDGET };
    for (const category of CATEGORIES) budget[category] = parsed[category];
    return budget;
  } catch {
    return { ...DEFAULT_INTERRUPT_BUDGET };
  }
}

/** Persist the interruption budget; storage failures leave the run untouched. */
export function saveInterruptBudget(budget: InterruptBudget): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INTERRUPT_BUDGET_KEY, JSON.stringify(budget));
  } catch {
    // Storage can be unavailable (private mode, quota); the budget just does not persist.
  }
}

/** localStorage key for the post-decision auto-advance preference. */
export const AUTO_ADVANCE_KEY = "dollar-flu:auto-advance";

/** One day resolves after an order or a hold unless the player held the clock. */
export function loadAutoAdvance(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(AUTO_ADVANCE_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Persist the auto-advance choice; storage failures leave the session choice alone. */
export function saveAutoAdvance(autoAdvance: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTO_ADVANCE_KEY, autoAdvance ? "1" : "0");
  } catch {
    // Storage can be unavailable (private mode, quota); the choice just does not persist.
  }
}

/** localStorage key for the sound-cue preference. */
export const MUTED_KEY = "dollar-flu:muted";

/** Sound cues are on unless the player turned them off. */
export function loadMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Persist the mute; storage failures leave the session's choice alone. */
export function saveMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
  } catch {
    // Storage can be unavailable (private mode, quota); the choice just does not persist.
  }
}
