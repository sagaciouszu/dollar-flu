import type { EventSeverity } from "@/sim/types";

export const pad2 = (n: number): string => String(n).padStart(2, "0");
export const pad3 = (n: number): string => String(n).padStart(3, "0");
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

/** The short patch code a patch id carries: US-NY-NYC-QN -> QN. */
export function patchCode(patch: string | undefined): string {
  if (!patch) return "NYC";
  const parts = patch.split("-");
  return parts[parts.length - 1] ?? "NYC";
}
