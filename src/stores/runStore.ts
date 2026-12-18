/**
 * Run state: core game state managed by the engine and tracked in history.
 * This file exports the RunState interface and hooks for reading run state.
 */

import type { EventRecord, RunConfig, Level, PatchId } from "@/sim/types";
import type { UtilitiesReading } from "@/sim/utilities";
import { useSandbox } from "@/store/sandbox";
import { selectLastArrival, selectArchiveActivated, useCapacityPer100k, useUtilities as useUtilitiesInternal } from "@/store/sandbox";

export type { RunState, SandboxState } from "@/store/sandbox";

// Re-export SystemCallout and other types
export { SystemCallout } from "@/store/sandbox";

/**
 * Core run state hooks - direct state slices
 */
export const useRunConfig = () => useSandbox((s) => s.config);
export const useInitialConfig = () => useSandbox((s) => s.initialConfig);
export const useCast = () => useSandbox((s) => s.cast);
export const useEngine = () => useSandbox((s) => s.engine);
export const useHistory = () => useSandbox((s) => s.history);
export const useDay = () => useSandbox((s) => s.day);
export const useEvents = () => useSandbox((s) => s.events);
export const useResolutions = () => useSandbox((s) => s.resolutions);
export const useThreads = () => useSandbox((s) => s.threads);
export const useRumours = () => useSandbox((s) => s.rumours);
export const useLastStep = () => useSandbox((s) => s.lastStep);
export const useArrivalQueue = () => useSandbox((s) => s.arrivalQueue);
export const useRunEnd = () => useSandbox((s) => s.runEnd);
export const useVerdictOpen = () => useSandbox((s) => s.verdictOpen);

/**
 * Derived run state hooks
 */
export { useLastArrival, useArchiveActivated } from "@/store/sandbox";

export function useUtilities(): UtilitiesReading {
  return useUtilitiesInternal();
}

export { useCapacityPer100k } from "@/store/sandbox";
