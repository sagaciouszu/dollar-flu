import type { EventSeverity } from "@/sim/types";

export const pad2 = (n: number): string => String(n).padStart(2, "0");
export const pad3 = (n: number): string => String(n).padStart(3, "0");
export const num = (n: number): string => new Intl.NumberFormat("en-US").format(Math.round(n));

export const SEV_GLYPH: Record<EventSeverity, string> = {
  info: "●",
  warning: "▲",
  danger: "■",
  success: "◆",
};

export const SEV_WORD: Record<EventSeverity, string> = {
  info: "Information",
  warning: "Priority",
  danger: "Critical",
  success: "Resolved",
};

/** The severity's stamp word: a return is stamped by its mail, not its weight. */
export function stampWord(severity: EventSeverity, isReturn: boolean): string {
  if (isReturn) return "Return";
  return severity === "danger" ? "Incoming" : severity === "success" ? "Filed" : "Incoming";
}

/** A stable control number from an event's own id, never random. */
export function controlNumber(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `SHD-${String(h % 100000).padStart(5, "0")}`;
}

/** The 11x11 print block: finder corners plus a deterministic field. */
export function qrCells(seed: string): string[] {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells: string[] = [];
  for (let y = 0; y < 11; y += 1) {
    for (let x = 0; x < 11; x += 1) {
      const finder = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7);
      h = (h * 1103515245 + 12345) >>> 0;
      cells.push(finder || (h >>> 16) % 3 === 0 ? "on" : "");
    }
  }
  return cells;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** The run's calendar date for a day offset from its start date. */
export function dateFor(startDate: string, day: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return dateFormatter.format(date).toUpperCase();
}

/** The short patch code a patch id carries: US-NY-NYC-QN -> QN. */
export function patchCode(patch: string | undefined): string {
  if (!patch) return "NYC";
  const parts = patch.split("-");
  return parts[parts.length - 1] ?? "NYC";
}
