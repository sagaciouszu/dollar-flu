/**
 * Facade module for sandbox store exports.
 * Re-exports from the modular stores for backwards compatibility.
 */

export type { UtilitiesReading } from "@/sim/utilities";
export type {
  DirectiveRecord,
  HoldResolution,
  OrderResolution,
  Resolution,
  SandboxState,
  ScenarioLike,
  StepCause,
  StepDelta,
  SystemCallout,
} from "@/stores/runStore";
export {
  createSandboxStore,
  HOLD_STRAIN_COST,
  HOLD_TRUST_COST,
  handledEventIds,
  ordersOf,
  PATCH_TREE,
  PERMANENT_KINDS,
  resolutionOf,
  selectArchiveActivated,
  selectLastArrival,
  useArchiveActivated,
  useCapacityPer100k,
  useCivilianImpact,
  useDarkZone,
  useLastArrival,
  useSandbox,
  useUtilities,
} from "@/stores/runStore";
// Re-export types that need to be available
export type { RailTab, Speed } from "@/stores/uiStore";
