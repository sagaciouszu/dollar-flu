import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AUTO_ADVANCE_KEY,
  applyTextScale,
  DESK_LINE_MODE_KEY,
  loadAutoAdvance,
  loadDeskLineMode,
  loadInterruptBudget,
  loadTextScale,
  saveAutoAdvance,
  saveDeskLineMode,
  saveInterruptBudget,
  saveTextScale,
  TEXT_SCALE_FACTOR,
  TEXT_SCALE_KEY,
} from "@/lib/settings";
import { DEFAULT_INTERRUPT_BUDGET } from "@/lib/triage";

const KEY = "dollar-flu:interrupt-budget";

beforeEach(() => {
  window.localStorage.clear();
});

describe("interrupt budget settings", () => {
  it("returns defaults when nothing is stored", () => {
    expect(loadInterruptBudget()).toEqual(DEFAULT_INTERRUPT_BUDGET);
  });
  it("round-trips a saved budget", () => {
    const budget = { ...DEFAULT_INTERRUPT_BUDGET, money: true, decision: false };
    saveInterruptBudget(budget);
    expect(loadInterruptBudget()).toEqual(budget);
  });
  it("falls back to defaults on corrupt JSON", () => {
    window.localStorage.setItem(KEY, "{not json");
    expect(loadInterruptBudget()).toEqual(DEFAULT_INTERRUPT_BUDGET);
  });
  it("falls back to defaults when the stored shape is invalid", () => {
    window.localStorage.setItem(KEY, JSON.stringify({ decision: "yes", money: true }));
    expect(loadInterruptBudget()).toEqual(DEFAULT_INTERRUPT_BUDGET);
  });
  it("ignores unknown keys in a valid budget", () => {
    const budget = { ...DEFAULT_INTERRUPT_BUDGET, travel: true };
    window.localStorage.setItem(KEY, JSON.stringify({ ...budget, futureCategory: true }));
    expect(loadInterruptBudget()).toEqual(budget);
  });
});

describe("text scale settings", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-text-scale");
  });
  it("defaults to the 100% scale when nothing is stored", () => {
    expect(loadTextScale()).toBe("default");
  });
  it("round-trips every scale step", () => {
    for (const scale of ["large", "larger", "default"] as const) {
      saveTextScale(scale);
      expect(loadTextScale()).toBe(scale);
    }
  });
  it("treats an unrecognised stored value as the default", () => {
    window.localStorage.setItem(TEXT_SCALE_KEY, "enormous");
    expect(loadTextScale()).toBe("default");
  });
  it("applies the scale as a root attribute and clears it at the default", () => {
    applyTextScale("larger");
    expect(document.documentElement.getAttribute("data-text-scale")).toBe("larger");
    applyTextScale("default");
    expect(document.documentElement.hasAttribute("data-text-scale")).toBe(false);
  });
  it("never scales type below its floor", () => {
    for (const factor of Object.values(TEXT_SCALE_FACTOR)) expect(factor).toBeGreaterThanOrEqual(1);
  });
});

describe("auto-advance settings", () => {
  it("defaults on when nothing is stored", () => {
    expect(loadAutoAdvance()).toBe(true);
  });
  it("round-trips both values", () => {
    saveAutoAdvance(false);
    expect(loadAutoAdvance()).toBe(false);
    saveAutoAdvance(true);
    expect(loadAutoAdvance()).toBe(true);
  });
  it("treats an unrecognised stored value as the default", () => {
    window.localStorage.setItem(AUTO_ADVANCE_KEY, "maybe");
    expect(loadAutoAdvance()).toBe(true);
  });
});

describe("desk-line mode settings", () => {
  it("defaults to both marks and words when nothing is stored", () => {
    expect(loadDeskLineMode()).toBe("both");
  });
  it("round-trips every mode", () => {
    for (const mode of ["words", "marks", "both"] as const) {
      saveDeskLineMode(mode);
      expect(loadDeskLineMode()).toBe(mode);
    }
  });
  it("treats an unrecognised stored value as both", () => {
    window.localStorage.setItem(DESK_LINE_MODE_KEY, "glyphs");
    expect(loadDeskLineMode()).toBe("both");
  });
});
