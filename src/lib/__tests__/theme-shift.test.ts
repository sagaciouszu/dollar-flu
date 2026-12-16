import { describe, expect, it } from "vitest";
import {
  BLACKOUT,
  COLD_FILE,
  CONDITION_LADDER,
  CONDITION_SHIFT,
  clampShift,
  conditionShift,
  mixColor,
  SHIFT_TOKENS,
  shiftBleed,
  shiftGlow,
  shiftPalette,
} from "@/lib/theme-shift";

interface Channels {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parse(value: string): Channels {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb =
    /^rgba?\(\s*([0-9.]+)[\s,]+([0-9.]+)[\s,]+([0-9.]+)(?:\s*[,/]\s*([0-9.]+))?\s*\)$/i.exec(
      value.trim(),
    );
  if (!rgb) throw new Error(`test parser cannot read ${value}`);
  return {
    r: Number(rgb[1]),
    g: Number(rgb[2]),
    b: Number(rgb[3]),
    a: rgb[4] === undefined ? 1 : Number(rgb[4]),
  };
}

const channels = (value: Channels): number[] => [value.r, value.g, value.b, value.a];

describe("condition curve", () => {
  it("maps every rung and nothing else", () => {
    const ids = Object.keys(CONDITION_SHIFT).sort();
    expect(ids).toEqual([...CONDITION_LADDER].sort());
    for (const id of CONDITION_LADDER) {
      expect(conditionShift(id)).toBe(CONDITION_SHIFT[id]);
    }
  });

  it("runs from ordinary to collapse without ever reversing", () => {
    expect(conditionShift("stable")).toBe(0);
    expect(conditionShift("collapsed")).toBe(1);
    let previous = -1;
    for (const id of CONDITION_LADDER) {
      const t = conditionShift(id);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
      expect(t).toBeGreaterThan(previous);
      previous = t;
    }
  });

  it("keeps every curve position inside its range", () => {
    expect(clampShift(-0.4)).toBe(0);
    expect(clampShift(1.4)).toBe(1);
    expect(clampShift(Number.NaN)).toBe(0);
    expect(clampShift(0.35)).toBe(0.35);
  });
});

describe("shift palette", () => {
  it("declares the same tokens in both palettes", () => {
    expect(Object.keys(COLD_FILE).sort()).toEqual(Object.keys(BLACKOUT).sort());
    expect([...SHIFT_TOKENS].sort()).toEqual(Object.keys(COLD_FILE).sort());
  });

  it("is exactly Cold File at 0 and exactly Blackout at 1", () => {
    expect(shiftPalette(0)).toEqual(COLD_FILE);
    expect(shiftPalette(1)).toEqual(BLACKOUT);
  });

  it("clamps outside the curve", () => {
    expect(shiftPalette(-1)).toEqual(COLD_FILE);
    expect(shiftPalette(2)).toEqual(BLACKOUT);
  });

  it("defines every token at every rung", () => {
    for (const id of CONDITION_LADDER) {
      const palette = shiftPalette(conditionShift(id));
      expect(Object.keys(palette).sort()).toEqual([...SHIFT_TOKENS].sort());
      for (const token of SHIFT_TOKENS) {
        expect(typeof palette[token]).toBe("string");
        expect(palette[token].length).toBeGreaterThan(0);
        expect(() => parse(palette[token])).not.toThrow();
      }
    }
  });

  it("moves every channel monotonically from ordinary to collapse", () => {
    for (const token of SHIFT_TOKENS) {
      const from = channels(parse(COLD_FILE[token]));
      const to = channels(parse(BLACKOUT[token]));
      let previous = from;
      for (let step = 1; step <= 100; step += 1) {
        const current = channels(parse(shiftPalette(step / 100)[token]));
        current.forEach((value, index) => {
          const start = from[index];
          const end = to[index];
          expect(value).toBeGreaterThanOrEqual(Math.min(start, end));
          expect(value).toBeLessThanOrEqual(Math.max(start, end));
          if (end > start) expect(value).toBeGreaterThanOrEqual(previous[index]);
          if (end < start) expect(value).toBeLessThanOrEqual(previous[index]);
          if (end === start) expect(value).toBe(start);
        });
        previous = current;
      }
      expect(previous).toEqual(to);
    }
  });

  it("blends hex and alpha colours, keeping the endpoints verbatim", () => {
    expect(mixColor("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixColor("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixColor("#000000", "#ffffff", 0.5)).toBe("rgb(128, 128, 128)");
    expect(mixColor("rgba(0,0,0,0)", "rgba(10,10,10,1)", 0.5)).toBe("rgba(5, 5, 5, 0.5)");
  });

  it("refuses a colour it cannot read", () => {
    expect(() => mixColor("not-a-colour", "#ffffff", 0.5)).toThrow(/Unsupported colour/);
  });
});

describe("bleed and glow", () => {
  it("starts at nothing and grows with the condition", () => {
    expect(shiftBleed(0)).toBe(0);
    expect(shiftGlow(0)).toBe(0);
    expect(shiftBleed(1)).toBeCloseTo(0.22);
    expect(shiftGlow(1)).toBe(1);
    let bleed = 0;
    let glow = 0;
    for (let step = 1; step <= 100; step += 1) {
      const t = step / 100;
      expect(shiftBleed(t)).toBeGreaterThanOrEqual(bleed);
      expect(shiftGlow(t)).toBeGreaterThanOrEqual(glow);
      bleed = shiftBleed(t);
      glow = shiftGlow(t);
    }
  });

  it("clamps outside the curve", () => {
    expect(shiftBleed(-1)).toBe(0);
    expect(shiftBleed(2)).toBeCloseTo(0.22);
    expect(shiftGlow(2)).toBe(1);
  });
});
