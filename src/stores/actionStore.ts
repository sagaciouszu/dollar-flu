/**
 * Game flow actions: start, play, pause, step, hold, etc.
 * This file exports game flow actions from the main sandbox store.
 */

import type { RunConfig, RunEndReason, Speed, StepCause, DirectiveId, PatchId, Level, DiseaseParams, InterventionKind, EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import type { SandboxState, BranchDef, AutoResponse } from "@/store/sandbox";

export type { SandboxState } from "@/store/sandbox";

/**
 * Playback controls
 */
export const useStart = () => useSandbox((s) => s.start);
export const usePlay = () => useSandbox((s) => s.play);
export const usePause = () => useSandbox((s) => s.pause);
export const useSetSpeed = () => useSandbox((s) => s.setSpeed);
export const useSetAutoPause = () => useSandbox((s) => s.setAutoPause);
export const useSetAutoAdvance = () => useSandbox((s) => s.setAutoAdvance);
export const useHold = () => useSandbox((s) => s.hold);
export const useResolveAfterDecision = () => useSandbox((s) => s.resolveAfterDecision);

/**
 * Day stepping
 */
export const useAdvanceToHorizon = () => useSandbox((s) => s.advanceToHorizon);
export const useStepOnce = () => useSandbox((s) => s.stepOnce);
export const useStepPrimary = () => useSandbox((s) => s.stepPrimary);
export const useSeek = () => useSandbox((s) => s.seek);
export const useAdvanceDays = () => useSandbox((s) => s.advanceDays);

/**
 * Report dialogs
 */
export const useDismissStep = () => useSandbox((s) => s.dismissStep);
export const useRevealNext = () => useSandbox((s) => s.revealNext);
export const useRevealArrival = () => useSandbox((s) => s.revealArrival);
export const useDismissArrivals = () => useSandbox((s) => s.dismissArrivals);
export const useClearArrival = () => useSandbox((s) => s.clearArrival);

/**
 * Run end actions
 */
export const useEndRun = () => useSandbox((s) => s.endRun);
export const useAbandonRun = () => useSandbox((s) => s.abandonRun);
export const useRewind = () => useSandbox((s) => s.rewind);
export const useOpenVerdict = () => useSandbox((s) => s.openVerdict);
export const useCloseVerdict = () => useSandbox((s) => s.closeVerdict);
export const useContinueAftermath = () => useSandbox((s) => s.continueAftermath);
export const useDismissPendingEnd = () => useSandbox((s) => s.dismissPendingEnd);

/**
 * Dossier/order actions
 */
export const useFocusEvent = () => useSandbox((s) => s.focusEvent);
export const useOpenDossier = () => useSandbox((s) => s.openDossier);
export const useCloseDossier = () => useSandbox((s) => s.closeDossier);
export const useSelectOrder = () => useSandbox((s) => s.selectOrder);
export const useIssueDirective = () => useSandbox((s) => s.issueDirective);

/**
 * Archive actions
 */
export const useOpenArchive = () => useSandbox((s) => s.openArchive);
export const useCloseArchive = () => useSandbox((s) => s.closeArchive);

/**
 * Rail actions
 */
export const useSetRailTab = () => useSandbox((s) => s.setRailTab);
export const useBumpBudget = () => useSandbox((s) => s.bumpBudget);

/**
 * Dialog actions
 */
export const useSetKeycapSheetOpen = () => useSandbox((s) => s.setKeycapSheetOpen);
export const useOpenBriefing = () => useSandbox((s) => s.openBriefing);
export const useCloseBriefing = () => useSandbox((s) => s.closeBriefing);

/**
 * Measure actions
 */
export const useSetInterventionStrength = () => useSandbox((s) => s.setInterventionStrength);
export const useSetLevel = () => useSandbox((s) => s.setLevel);
export const useSelectPatch = () => useSandbox((s) => s.selectPatch);
export const useSetParam = () => useSandbox((s) => s.setParam);
export const useToggleIntervention = () => useSandbox((s) => s.toggleIntervention);

/**
 * Thread actions (private - used internally)
 */
export const useHoldEvent = () => useSandbox((s) => s.holdEvent);
export const useRaiseRumour = () => useSandbox((s) => s.raiseRumour);
export const useActOnRumour = () => useSandbox((s) => s.actOnRumour);
export const useVerifyRumour = () => useSandbox((s) => s.verifyRumour);
export const useIgnoreRumour = () => useSandbox((s) => s.ignoreRumour);
export const useRecordThread = () => useSandbox((s) => s.recordThread);
export const useRenegotiatePromise = () => useSandbox((s) => s.renegotiatePromise);
export const useSettlePromise = () => useSandbox((s) => s.settlePromise);
export const useSetAutoResponse = () => useSandbox((s) => s.setAutoResponse);

/**
 * Comparison actions
 */
export const useSetCompare = () => useSandbox((s) => s.setCompare);
export const useClearCompare = () => useSandbox((s) => s.clearCompare);
