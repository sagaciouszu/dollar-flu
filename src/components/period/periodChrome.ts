import { SEVERITY_META } from "@/components/shd/kit/severity";
import type { EventSeverity } from "@/sim/types";

export const pad2 = (n: number): string => String(n).padStart(2, "0");
export const pad3 = (n: number): string => String(n).padStart(3, "0");
// One severity language, derived from the kit's map so the desk and the feed
// can never drift (they had: "Priority" vs "WARNING", and a diamond vs a dot).
const SEVERITY_IDS: EventSeverity[] = ["info", "warning", "danger", "success"];

export const SEV_GLYPH: Record<EventSeverity, string> = Object.fromEntries(
  SEVERITY_IDS.map((id) => [id, SEVERITY_META[id].glyph]),
) as Record<EventSeverity, string>;

export const SEV_WORD: Record<EventSeverity, string> = Object.fromEntries(
  SEVERITY_IDS.map((id) => [id, SEVERITY_META[id].word]),
) as Record<EventSeverity, string>;

/** The short patch code a patch id carries: US-NY-NYC-QN -> QN. */
export function patchCode(patch: string | undefined): string {
  if (!patch) return "NYC";
  const parts = patch.split("-");
  return parts[parts.length - 1] ?? "NYC";
}
