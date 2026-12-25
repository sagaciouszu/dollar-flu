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

/** localStorage key for the first-load briefing. */
export const BRIEFING_SEEN_KEY = "dollar-flu:briefing-seen";

/** The briefing opens itself once, on the first load. */
export function loadBriefingSeen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(BRIEFING_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Persist that the briefing was seen; storage failures only repeat it. */
export function saveBriefingSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  } catch {
    return;
  }
}

/** localStorage key for the opening-week desk slips. */
export const SLIPS_SEEN_KEY = "dollar-flu:slips-seen";

/** Which slips the player has already dismissed. A corrupt store reads empty. */
export function loadSlipsSeen(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SLIPS_SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set();
  }
}

/** Persist one dismissed slip; storage failures only repeat the tip. */
export function saveSlipSeen(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const all = loadSlipsSeen();
    all.add(id);
    window.localStorage.setItem(SLIPS_SEEN_KEY, JSON.stringify([...all]));
  } catch {
    return;
  }
}

/** localStorage key for the desk-line display preference. */
export const DESK_LINE_MODE_KEY = "dollar-flu:desk-line-mode";

/** How the desk lines name their three pages: marks, words, or both (the default). */
export type DeskLineMode = "both" | "words" | "marks";

/** The desk-line mode event, so mounted lines refresh when the setting changes. */
export const DESK_LINE_MODE_EVENT = "dollar-flu:desk-line-mode";

/** Read the desk-line mode, defaulting to both marks and words. */
export function loadDeskLineMode(): DeskLineMode {
  if (typeof window === "undefined") return "both";
  try {
    const raw = window.localStorage.getItem(DESK_LINE_MODE_KEY);
    return raw === "words" || raw === "marks" ? raw : "both";
  } catch {
    return "both";
  }
}

/** Persist the desk-line mode and notify mounted desk lines. */
export function saveDeskLineMode(mode: DeskLineMode): void {
  try {
    window.localStorage.setItem(DESK_LINE_MODE_KEY, mode);
  } catch {
    // Storage can be unavailable (private mode, quota); the choice just does not persist.
  }
  window.dispatchEvent(new Event(DESK_LINE_MODE_EVENT));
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

/** The player's text scale: the legibility step applied to every type size. */
export type TextScale = "default" | "large" | "larger";

/** Multipliers for the text scale; every step is >= 1 so no size falls under the 12px floor. */
export const TEXT_SCALE_FACTOR: Record<TextScale, number> = {
  default: 1,
  large: 1.125,
  larger: 1.25,
};

const TEXT_SCALES = Object.keys(TEXT_SCALE_FACTOR) as TextScale[];

/** The project's default: 100%, the player can step up in settings. */
export const DEFAULT_TEXT_SCALE: TextScale = "default";

/** The root attribute the CSS reads for the text scale. */
export const TEXT_SCALE_ATTRIBUTE = "data-text-scale";

/** localStorage key for the text scale preference. */
export const TEXT_SCALE_KEY = "dollar-flu:text-scale";

const isTextScale = (value: unknown): value is TextScale =>
  typeof value === "string" && TEXT_SCALES.includes(value as TextScale);

/** Read the text scale, falling back to the default when storage is empty or corrupt. */
export function loadTextScale(): TextScale {
  if (typeof window === "undefined") return "default";
  try {
    const raw = window.localStorage.getItem(TEXT_SCALE_KEY);
    return isTextScale(raw) ? raw : DEFAULT_TEXT_SCALE;
  } catch {
    return DEFAULT_TEXT_SCALE;
  }
}

/** Persist the text scale; storage failures leave the session's choice alone. */
export function saveTextScale(scale: TextScale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TEXT_SCALE_KEY, scale);
  } catch {
    // Storage can be unavailable (private mode, quota); the choice just does not persist.
  }
}

/** Apply the text scale to the document root, where the CSS type tokens read it. */
export function applyTextScale(
  scale: TextScale,
  root: HTMLElement | null = typeof document === "undefined" ? null : document.documentElement,
): void {
  if (!root) return;
  if (scale === "default") root.removeAttribute(TEXT_SCALE_ATTRIBUTE);
  else root.setAttribute(TEXT_SCALE_ATTRIBUTE, scale);
}
