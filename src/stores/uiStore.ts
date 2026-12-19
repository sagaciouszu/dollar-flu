/**
 * UI state types: playback controls, dialogs, and UI-only flags.
 * Defines Speed and RailTab types for UI state management.
 */

/** Playback speed: days per step (1, 4, 16, or 64). */
export type Speed = 1 | 4 | 16 | 64;

/** Tab identifier for the dossier rail interface. */
export type RailTab = "inbox" | "log" | "archive";

/** Utility readings from the engine. */
export interface UtilitiesReading {
  integrity: number;
  pressure: number;
  theCause: string | null;
  failureMultiplier: number;
  capacityMultiplier: number;
}

// Re-export types that uiStore needs from sim/types
export type { Level, PatchId, RunConfig } from "@/sim/types";
