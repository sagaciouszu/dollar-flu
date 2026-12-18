/**
 * UI state and flags: playing, speed, autoplay, archive, briefing, etc.
 * This file exports UI-related state and actions and hooks.
 */

import type { Speed, PatchId, Level } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import type { SandboxState, RailTab, DirectiveId } from "@/store/sandbox";

export type { SandboxState } from "@/store/sandbox";

/**
 * Playback state - these are direct state slices
 */
export const usePlaying = () => useSandbox((s) => s.playing);
export const useSpeed = () => useSandbox((s) => s.speed) as Speed;
export const useAutoPause = () => useSandbox((s) => s.autoPause);
export const useAutoAdvance = () => useSandbox((s) => s.autoAdvance);
export const useHeld = () => useSandbox((s) => s.held);

/**
 * Run state that affects UI
 */
export const useLevel = () => useSandbox((s) => s.level) as Level;
export const useSelectedPatch = () => useSandbox((s) => s.selectedPatch) as PatchId | null;
export const useDetectedDay = () => useSandbox((s) => s.detectedDay);
export const usePresetId = () => useSandbox((s) => s.presetId);

/**
 * Dossier/order state
 */
export const useFocusedEvent = () => useSandbox((s) => s.focusedEvent);
export const useDossierEvent = () => useSandbox((s) => s.dossierEvent);
export const useSelectedOrder = () => useSandbox((s) => s.selectedOrder) as DirectiveId | null;
export const useArchiveActivated = () => useSandbox((s) => s.archiveOpen);

/**
 * Rail and navigation state
 */
export const useRailTab = () => useSandbox((s) => s.railTab) as RailTab;
export const useBudgetRevision = () => useSandbox((s) => s.budgetRevision);

/**
 * Dialog state
 */
export const useBriefingOpen = () => useSandbox((s) => s.briefingOpen);
export const useKeycapSheetOpen = () => useSandbox((s) => s.keycapSheetOpen);
export const useArchiveEntry = () => useSandbox((s) => s.archiveEntry);

/**
 * Compare mode state
 */
export const useCompare = () => useSandbox((s) => s.compare);
