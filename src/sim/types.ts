import type { CastDeathDecl, CastVoiceId } from "@/sim/model/cast";
import type { EventDocumentKind } from "@/sim/model/documents";

export type Level = 0 | 1 | 2;

/**
 * Pacing act of the event programme: Emergence (0), Detection (1),
 * First wave (2), Strain (3), Second wave (4), Endgame (5). Declared here
 * rather than in events.ts so EventRecord can carry it without a cycle.
 */
export type ActId = 0 | 1 | 2 | 3 | 4 | 5;

export type EventVoice = "isac" | "analyst" | "human";

export type PatchId = string;

export interface PatchNode {
  id: PatchId;
  name: string;
  parent: PatchId | null;
  children: PatchId[];
  population: number;
  geoKey?: string;
}

export interface PatchTree {
  nodes: Map<PatchId, PatchNode>;
  leaves: PatchId[];
  worldId: PatchId;
}

export interface PopulationRow {
  id: PatchId;
  name: string;
  population: number;
  geoKey?: string;
}

export interface Snapshot {
  day: number;
  patches: ReadonlyMap<PatchId, PatchEpi>;
  aggregates: ReadonlyMap<PatchId, PatchEpi>;
}

export interface DiseaseParams {
  r0: number;
  incubationDays: number;
  infectiousDays: number;
  cfr: number;
  cfrOverwhelmed: number;
  hospFraction: number;
  hospDays: number;
  capacityPer100k: number;
  initialImmuneFraction?: number;
  presymptomaticInfectiousness?: number;
  vaccineEfficacy?: number;
}

/** Compartment counts for one patch. `e` and `i` hold three progression stages each. */
export interface PatchEpi {
  s: number;
  e: number[];
  i: number[];
  h: number;
  r: number;
  d: number;
}

export type InterventionKind =
  | "isolation"
  | "ringVax"
  | "massVax"
  | "schoolClosure"
  | "workplace"
  | "masking"
  | "gatheringLimit"
  | "lockdown"
  | "curfew"
  | "travelDomestic"
  | "travelIntl"
  | "travelQuarantine"
  | "surge"
  | "bankHoliday"
  | "depositGuarantee"
  | "reassurance"
  | "guardDeployment"
  | "mandatoryVax"
  | "darkZone"
  | "utilityRepair"
  | "utilityRequisition"
  | "mutualAid";

export type DirectiveId =
  | "suspend-intl-travel"
  | "ground-domestic-travel"
  | "close-schools"
  | "close-workplaces"
  | "mask-up"
  | "isolate-cases"
  | "surge-beds"
  | "bank-holiday"
  | "guarantee-deposits"
  | "limit-gatherings"
  | "order-lockdown"
  | "impose-curfew"
  | "quarantine-arrivals"
  | "public-address"
  | "address-city-major"
  | "deploy-guard"
  | "federalize-the-guard"
  | "contract-the-line"
  | "renew-the-contract"
  | "lmb-runs-the-block"
  | "order-mandatory-vax"
  | "hold-the-cordon"
  | "guard-the-cordon"
  | "widen-the-cordon"
  | "withdraw-the-line"
  | "requisition-the-morgue"
  | "seal-the-morgue"
  | "open-the-morgue"
  | "expedite-burials"
  | "schools-as-wards"
  | "close-the-schools"
  | "hold-the-memorial"
  | "requisition-the-gym"
  | "recognise-the-union"
  | "requisition-the-transit"
  | "pay-the-morgue-staff"
  | "replace-the-morgue-staff"
  | "protect-the-nurse"
  | "name-the-nurse"
  | "close-the-market"
  | "guard-the-market"
  | "comply-with-the-court"
  | "defy-the-court"
  | "appeal-the-ruling"
  | "ignore-the-ruling"
  | "brief-the-press"
  | "restrict-the-press"
  | "embargo-the-count"
  | "publish-the-count"
  | "take-in-the-family"
  | "seal-the-building"
  | "test-the-block"
  | "guard-the-block"
  | "sign-the-compact"
  | "open-hotel-wards"
  | "fund-the-clinics"
  | "shelter-the-unsheltered"
  | "press-the-mint"
  | "suspend-the-rent"
  | "amnesty-the-checkpoints"
  | "share-the-doses"
  | "deputise-the-pharmacists"
  | "restore-the-water"
  | "open-the-emergency-courts"
  | "recall-the-guard"
  | "publish-the-ward-list"
  | "declare-dark-zone"
  | "send-supplies"
  | "pull-people-out"
  | "tighten-the-seal"
  | "look-away"
  | "dispatch-the-crews"
  | "requisition-the-generators"
  | "sign-the-mutual-aid"
  | "publish-the-weekly-count"
  | "hold-the-weekly-count"
  | "renew-the-morgue-contract"
  | "take-the-trailers"
  | "open-the-docket"
  | "seal-the-docket"
  | "keep-the-crews"
  | "pull-the-crews"
  | "keep-the-ward"
  | "consolidate-the-ward"
  | "open-the-exits"
  | "hold-the-exits"
  | "mandate-the-booster"
  | "end-the-campaign"
  | "end-the-emergency"
  | "extend-the-emergency";

/**
 * How hard a measure presses on daily life, separate from its strength.
 * restriction 0-5 (R0-R5), enforcement 0-3, legality 0-3 (3 = vulnerable to
 * court invalidation), coverage 0-1 share of the population under it.
 * Absent means today's behaviour exactly: no strain, base fatigue half-life.
 */
export interface SeverityProfile {
  restriction: 0 | 1 | 2 | 3 | 4 | 5;
  enforcement: 0 | 1 | 2 | 3;
  legality: 0 | 1 | 2 | 3;
  coverage: number;
}

export interface Intervention {
  kind: InterventionKind;
  startDay: number;
  endDay?: number;
  strength: number;
  severity?: SeverityProfile;
}

export type AutoResponse = "off" | "standard" | "aggressive";

export interface RunConfig {
  seed: number;
  startDate: string;
  params: DiseaseParams;
  interventions: Intervention[];
  autoResponse: AutoResponse;
  initialInfections: number;
  seedLocation: PatchId | null;
  responseLagDays: number;
  panicBehavior: boolean;
  trust?: number;
  trustGovernment?: number;
  trustPublicHealth?: number;
  strain?: number;
  vaccineDoses?: number;
  /**
   * Cash/fomite route amplification for the disease step. Defaults to 0
   * (off, so existing runs are unchanged); the canon preset sets 100.
   */
  cashRouteMultiplier?: number;
  adherenceDecay?: boolean;
  /**
   * Dispatch tokens standing on the day of the run, applied to the
   * civilian-impact model: checkpoint/supplyDepot/awareness/financialRelief.
   */
  dispatchTokens?: ReadonlyArray<{
    id: string;
    kind: "checkpoint" | "supplyDepot" | "awareness" | "financialRelief";
    boro: string;
    placedDay: number;
    x: number;
    y: number;
  }>;
  /**
   * Where a vaccine's efficacy is credited. "susceptibility" (default)
   * removes vaccine kinds from the bundle and protects individuals instead;
   * "contact" scales their contact modifier inside the bundle cap, kept for
   * comparison. Not part of a share code.
   */
  vaccineChannel?: "contact" | "susceptibility";
  story?: StoryId;
  script?: ScriptedBeat[];
}

export type EventSeverity = "info" | "warning" | "danger" | "success";

export type StoryId = "canon" | "containment";

export interface ScriptedBeat {
  id: string;
  day: number;
  level: Level;
  patch?: PatchId;
  title: string;
  body: string;
  lore?: string;
  severity: EventSeverity;
  topic?: string;
  chapter?: string;
  actions?: DirectiveId[];
}

export type EventNature = "scripted" | "emergent" | "responsive";

export interface EventStat {
  label: string;
  value: string;
}

export interface EventMeasureEffect {
  kind: InterventionKind;
  strength: number;
  days: number;
}

export interface EventEffects {
  trustGovernment?: number;
  trustPublicHealth?: number;
  measure?: EventMeasureEffect;
  params?: Partial<DiseaseParams>;
}

export interface EventRecord {
  id: string;
  day: number;
  hour?: number;
  level: Level;
  patch?: PatchId;
  poi?: string;
  title: string;
  body: string;
  severity: EventSeverity;
  stats?: EventStat[];
  nature?: EventNature;
  repeatKey?: string;
  lore?: string;
  topic?: string;
  chapter?: string;
  archiveId?: string;
  deadlineDays?: number;
  related?: string[];
  actions?: DirectiveId[];
  effects?: EventEffects;
  instanceKey?: string;
  invalidatesInstance?: boolean;
  /** Pacing act of the event programme; metadata only, never serialised. */
  act?: ActId;
  voice?: EventVoice;
  attribution?: string;
  document?: EventDocumentKind;
  castVoice?: CastVoiceId;
  castDeath?: CastDeathDecl;
}
