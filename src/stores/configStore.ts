/**
 * Config and preset actions: applyPreset, loadScenario, share, etc.
 * This file exports config-related actions and hooks from the sandbox store.
 */

import type { RunConfig, PresetId, ScenarioLike, Partial } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import type { SandboxState, BranchDef, AutoResponse } from "@/store/sandbox";

export type { SandboxState } from "@/store/sandbox";

/**
 * Run config state
 */
export const useRunConfig = () => useSandbox((s) => s.config);

/**
 * Preset actions
 */
export const useApplyPreset = () => useSandbox((s) => s.applyPreset);
export const usePresetId = () => useSandbox((s) => s.presetId);

/**
 * Scenario loading
 */
export const useLoadScenario = () => useSandbox((s) => s.loadScenario);
export const useUpdateConfig = () => useSandbox((s) => s.updateConfig);

/**
 * Config update actions
 */
export const useSetInterventionStrength = () => useSandbox((s) => s.setInterventionStrength);
export const useSetLevel = () => useSandbox((s) => s.setLevel);
export const useSelectPatch = () => useSandbox((s) => s.selectPatch);
export const useSetParam = () => useSandbox((s) => s.setParam);
export const useToggleIntervention = () => useSandbox((s) => s.toggleIntervention);
export const useSetAutoResponse = () => useSandbox((s) => s.setAutoResponse);

/**
 * Share/compare actions
 */
export const useSetCompare = () => useSandbox((s) => s.setCompare);
export const useClearCompare = () => useSandbox((s) => s.clearCompare);
export const useDetectedDay = () => useSandbox((s) => s.detectedDay);
