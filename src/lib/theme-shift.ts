import type { ConditionId } from "@/lib/condition";

/**
 * The condition-driven SHD theme shift: Cold File at the ordinary watch,
 * Blackout at collapse, interpolated by where the run sits on the ladder.
 *
 * The palettes are the ones approved in the 2026-12-14 decisions (B · Cold
 * File and C · Blackout, prototyped in shift-concepts). Ordinary is cool
 * ground with brighter type; collapse is almost no light, ember orange and
 * red-forward danger. Both keep the SHD semantic contract: orange is you or
 * the active thing, red is danger, yellow caution, teal information, green
 * positive.
 */

/** Where each rung sits on the curve, 0 ordinary .. 1 collapse. */
export const CONDITION_SHIFT: Record<ConditionId, number> = {
  stable: 0,
  strained: 0.35,
  critical: 0.7,
  imminent: 0.9,
  collapsed: 1,
};

/** The ladder, ordinary first. The order the shift must never reverse. */
export const CONDITION_LADDER: readonly ConditionId[] = [
  "stable",
  "strained",
  "critical",
  "imminent",
  "collapsed",
];

export interface ShiftPalette {
  background: string;
  foreground: string;
  card: string;
  popover: string;
  primary: string;
  mutedForeground: string;
  border: string;
  destructive: string;
  warning: string;
  info: string;
  success: string;
}

export type ShiftToken = keyof ShiftPalette;

/** Ordinary watch · Cold File. */
export const COLD_FILE: ShiftPalette = {
  background: "#0a0d10",
  foreground: "#eef0ef",
  card: "#10151a",
  popover: "#151b21",
  primary: "#ff7a2f",
  mutedForeground: "rgba(238,240,239,.62)",
  border: "rgba(238,240,239,.13)",
  destructive: "#ff5a5a",
  warning: "#ffd640",
  info: "#4fd8d0",
  success: "#9ad65a",
};

/** Collapse · Blackout. */
export const BLACKOUT: ShiftPalette = {
  background: "#060708",
  foreground: "#cfcdc8",
  card: "#0c0e10",
  popover: "#101315",
  primary: "#ff8a3d",
  mutedForeground: "rgba(207,205,200,.55)",
  border: "rgba(207,205,200,.1)",
  destructive: "#ff3b3b",
  warning: "#f2c94c",
  info: "#2fb8ab",
  success: "#7ea83a",
};

export const SHIFT_TOKENS = Object.keys(COLD_FILE) as ShiftToken[];

/** The curve position for a condition, in [0, 1]. */
export function conditionShift(id: ConditionId): number {
  return CONDITION_SHIFT[id];
}

/** Keep a curve position inside its range; a non-number reads as ordinary. */
export function clampShift(t: number): number {
  if (Number.isNaN(t)) return 0;
  return Math.min(1, Math.max(0, t));
}

interface Channels {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB = /^rgba?\(\s*([0-9.]+)[\s,]+([0-9.]+)[\s,]+([0-9.]+)(?:\s*[,/]\s*([0-9.]+))?\s*\)$/i;

function channelsOf(value: string): Channels {
  const text = value.trim();
  const hex = HEX.exec(text);
  if (hex) {
    const digits = hex[1];
    const full =
      digits.length === 3
        ? digits
            .split("")
            .map((digit) => digit + digit)
            .join("")
        : digits;
    const n = Number.parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb = RGB.exec(text);
  if (!rgb) throw new Error(`Unsupported colour: ${value}`);
  return {
    r: Number(rgb[1]),
    g: Number(rgb[2]),
    b: Number(rgb[3]),
    a: rgb[4] === undefined ? 1 : Number(rgb[4]),
  };
}

function formatChannels({ r, g, b, a }: Channels): string {
  const alpha = Math.round(a * 1000) / 1000;
  const body = `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
  return alpha >= 1 ? `rgb(${body})` : `rgba(${body}, ${alpha})`;
}

/**
 * Linear blend between two colours, hex or rgb()/rgba(). Endpoints are
 * returned verbatim, so a palette read at 0 or 1 is exactly its source.
 */
export function mixColor(from: string, to: string, t: number): string {
  const amount = clampShift(t);
  if (amount === 0) return from;
  if (amount === 1) return to;
  const a = channelsOf(from);
  const b = channelsOf(to);
  const at = (x: number, y: number) => x + (y - x) * amount;
  return formatChannels({
    r: at(a.r, b.r),
    g: at(a.g, b.g),
    b: at(a.b, b.b),
    a: at(a.a, b.a),
  });
}

/** Every token of the shift palette at a curve position. */
export function shiftPalette(t: number): ShiftPalette {
  const amount = clampShift(t);
  const palette = {} as ShiftPalette;
  for (const token of SHIFT_TOKENS) {
    palette[token] = mixColor(COLD_FILE[token], BLACKOUT[token], amount);
  }
  return palette;
}

/** Red bleed alpha: quadratic, so the ground stays ordinary until late. */
export function shiftBleed(t: number): number {
  const amount = clampShift(t);
  return 0.22 * amount * amount;
}

/** Glow weight: linear from none to full. */
export function shiftGlow(t: number): number {
  return clampShift(t);
}
