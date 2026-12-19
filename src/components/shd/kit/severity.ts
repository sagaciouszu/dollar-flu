import type { EventSeverity } from "@/sim/types";

/**
 * The one severity language: glyph, word, rail and text tone. The feed, the
 * inbox, the arrival beat, the dossier and the desk file all read it, so a
 * severity is never called one thing in the feed and another on the file.
 * The success glyph is a diamond so it can never be confused with info.
 */
export const SEVERITY_META: Record<
  EventSeverity,
  { glyph: string; word: string; rail: string; text: string }
> = {
  info: { glyph: "●", word: "INFO", rail: "bg-info", text: "text-info" },
  warning: { glyph: "▲", word: "WARNING", rail: "bg-warning", text: "text-warning" },
  danger: { glyph: "■", word: "DANGER", rail: "bg-destructive", text: "text-destructive" },
  success: { glyph: "◆", word: "SUCCESS", rail: "bg-success", text: "text-success" },
};
