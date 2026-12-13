import { beforeEach, describe, expect, it } from "vitest";
import {
  AUTO_ADVANCE_KEY,
  loadAutoAdvance,
  loadInterruptBudget,
  saveAutoAdvance,
  saveInterruptBudget,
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
