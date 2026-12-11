import type { Tone } from "@/components/shd/kit/StatLine";
import type { EventSeverity } from "@/sim/types";

/**
 * One status language for the whole terminal: the event feed, map pins, the
 * legend, the debug log and the KPI chips all read from this table, so the
 * SHD semantics never drift between surfaces.
 */
export type StatusKind = "nominal" | "alert" | "critical" | "standby";

export interface StatusEntry {
  label: string;
  glyph: string;
  /** CSS color used by SVG fills and text. */
  color: string;
  /** Terminal tag shown by StatusBadge. */
  tag: string;
}

export const STATUS: Record<StatusKind, StatusEntry> = {
  nominal: { label: "Nominal", glyph: "●", color: "var(--info)", tag: "NOMINAL" },
  alert: { label: "Alert", glyph: "▲", color: "var(--warning)", tag: "ALERT" },
  critical: { label: "Critical", glyph: "■", color: "var(--destructive)", tag: "CRITICAL" },
  standby: { label: "Standby", glyph: "○", color: "var(--muted-foreground)", tag: "STANDBY" },
};

/** Outbreak events: hostile conditions are critical, caution is an alert. */
export function statusOfSeverity(severity: EventSeverity): StatusKind {
  switch (severity) {
    case "danger":
      return "critical";
    case "warning":
      return "alert";
    case "info":
    case "success":
      return "nominal";
    default:
      return "standby";
  }
}

/** Statuses `statusOfLoad` can return — `standby` is unreachable for load. */
export type LoadStatusKind = Extract<StatusKind, "nominal" | "alert" | "critical">;

export interface LoadStatusEntry {
  tone: Tone;
  label: string;
}

/**
 * Tone and label per hospital-load status, shared by every readout that
 * grades bed load so the classification cannot drift between surfaces.
 */
export const LOAD_STATUS: Record<LoadStatusKind, LoadStatusEntry> = {
  nominal: { tone: "default", label: "Within capacity" },
  alert: { tone: "warning", label: "Near capacity" },
  critical: { tone: "danger", label: "Over capacity" },
};

/** Hospital load: 1 is full, above it care is overwhelmed. */
export function statusOfLoad(load: number): LoadStatusKind {
  if (load > 1) return "critical";
  if (load >= 0.8) return "alert";
  return "nominal";
}
