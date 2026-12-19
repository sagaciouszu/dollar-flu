/**
 * Game flow actions: start, play, pause, step, hold, etc.
 * Exports React hooks that call useSandbox internally.
 */

import { useSandbox } from "@/store/sandbox";

// ============================================================================
// Playback controls
// ============================================================================

export const usePlay = () => useSandbox((s) => s.play);
export const usePause = () => useSandbox((s) => s.pause);
export const useSetSpeed = () => useSandbox((s) => s.setSpeed);
export const useSetAutoPause = () => useSandbox((s) => s.setAutoPause);
export const useSetAutoAdvance = () => useSandbox((s) => s.setAutoAdvance);
export const useHold = () => useSandbox((s) => s.hold);
export const useResolveAfterDecision = () => useSandbox((s) => s.resolveAfterDecision);

// ============================================================================
// Day stepping
// ============================================================================

export const useAdvanceToHorizon = () => useSandbox((s) => s.advanceToHorizon);
export const useStepOnce = () => useSandbox((s) => s.stepOnce);
export const useStepPrimary = () => useSandbox((s) => s.stepPrimary);
export const useSeek = () => useSandbox((s) => s.seek);
export const useAdvanceDays = () => useSandbox((s) => s.advanceDays);

// ============================================================================
// Report dialogs
// ============================================================================

export const useDismissStep = () => useSandbox((s) => s.dismissStep);
export const useRevealNext = () => useSandbox((s) => s.revealNext);
export const useRevealArrival = () => useSandbox((s) => s.revealArrival);
export const useDismissArrivals = () => useSandbox((s) => s.dismissArrivals);
export const useClearArrival = () => useSandbox((s) => s.clearArrival);

// ============================================================================
// Run end actions
// ============================================================================

export const useEndRun = () => useSandbox((s) => s.endRun);
export const useAbandonRun = () => useSandbox((s) => s.abandonRun);
export const useRewind = () => useSandbox((s) => s.rewind);
export const useOpenVerdict = () => useSandbox((s) => s.openVerdict);
export const useCloseVerdict = () => useSandbox((s) => s.closeVerdict);
export const useContinueAftermath = () => useSandbox((s) => s.continueAftermath);
export const useDismissPendingEnd = () => useSandbox((s) => s.dismissPendingEnd);

// ============================================================================
// Start action
// ============================================================================

export const useStart = () => useSandbox((s) => s.start);
