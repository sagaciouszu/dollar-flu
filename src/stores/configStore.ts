/**
 * Config types and helpers for preset and scenario management.
 */

import type { RunConfig } from "@/sim/types";

// Re-export ScenarioLike from runStore
export type { ScenarioLike } from "./runStore";
export type { SandboxState } from "./runStore";

/**
 * Share code for an entire config.
 */
export interface ShareCode {
  version: "1";
  config: RunConfig;
  effects: ReadonlySet<string>;
}

// Re-export config-related types
export type { AutoResponse } from "@/sim/types";
export type { PresetId } from "@/sim/presets";
export type { BranchDef } from "@/lib/threads";
