export type Level = 0 | 1 | 2;

/**
 * Pacing act of the event programme: Emergence (0), Detection (1),
 * First wave (2), Strain (3), Second wave (4), Endgame (5). Declared here
 * rather than in events.ts so EventRecord can carry it without a cycle.
 */
export type ActId = 0 | 1 | 2 | 3 | 4 | 5;

/** Register of an event body: ISAC machine status, SHD analyst, or a human document. */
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
  /** Share of the population starting in recovered. Defaults to 0. */
  initialImmuneFraction?: number;
  /** Relative infectiousness of E stages. Defaults to 0. */
  presymptomaticInfectiousness?: number;
  /** Scaling on massVax/ringVax effective strength. Defaults to 1. */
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
  | "guardDeployment";

/** A spectator directive the agency can issue in response to the outbreak. */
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
  | "deploy-guard";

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
  /** Bank holidays and cash controls are temporary; omit for open-ended measures. */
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
  /** Public trust in institutions (0-1); scales adherence. Defaults to 0.5. */
  trust?: number;
  /** Trust in government (0-1); scales contact-measure adherence. Falls back to trust. */
  trustGovernment?: number;
  /** Trust in public-health authorities (0-1); scales medical adherence. Falls back to trust. */
  trustPublicHealth?: number;
  /** Accumulated social strain from sustained restrictions. Defaults to 0. */
  strain?: number;
  /**
   * Vaccine doses available for ring/mass vaccination. Defaults to Infinity.
   * Reserved for Plan 3: not yet consumed by the engine; it will cap mass and
   * ring vaccination strength when wired up.
   */
  vaccineDoses?: number;
  /**
   * Cash/fomite route amplification for the disease step. Defaults to 0
   * (off, so existing runs are unchanged); the canon preset sets 100.
   */
  cashRouteMultiplier?: number;
  /** Turn off the measure-specific adherence decay. Defaults to on. */
  adherenceDecay?: boolean;
  /** Story track for the deterministic arc. Defaults to "canon". */
  story?: StoryId;
  /** Authored beats; when present they replace the selected track's beats. */
  script?: ScriptedBeat[];
}

export type EventSeverity = "info" | "warning" | "danger" | "success";

export type StoryId = "canon" | "containment";

/** One authored story beat, serialized in the run config and share codes. */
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

/** Where an event comes from: the script, the unfolding model, or the spectator's responses. */
export type EventNature = "scripted" | "emergent" | "responsive";

export interface EventStat {
  label: string;
  value: string;
}

/** A measure the engine enacts (replacing any active entry of its kind) when an event fires. */
export interface EventMeasureEffect {
  kind: InterventionKind;
  strength: number;
  /** Duration in days from the firing day; the enacted entry ends after it. */
  days: number;
}

/** Side effects applied by the engine when an event fires. */
export interface EventEffects {
  /** Delta applied to government trust (clamped 0-1 by the engine). */
  trustGovernment?: number;
  /** Delta applied to public-health trust (clamped 0-1 by the engine). */
  trustPublicHealth?: number;
  /** Measure enacted for `days`, replacing any active entry of the same kind. */
  measure?: EventMeasureEffect;
}

export interface EventRecord {
  id: string;
  day: number;
  level: Level;
  patch?: PatchId;
  poi?: string;
  title: string;
  body: string;
  severity: EventSeverity;
  stats?: EventStat[];
  nature?: EventNature;
  /** Unique per firing of a repeating event, e.g. `bank-run:3`. */
  repeatKey?: string;
  /** Analyst-facing context carried from the event def for the dossier. */
  lore?: string;
  topic?: string;
  chapter?: string;
  /** Archive entry (GP-<chapter>-<nn>) this record links to, when authored. */
  archiveId?: string;
  /** Additional related archive entry ids. */
  related?: string[];
  actions?: DirectiveId[];
  /** Effects the engine applied when this record fired. */
  effects?: EventEffects;
  /** Per-instance key (e.g. kind:startDay) for multi-instance events. */
  instanceKey?: string;
  /** The engine removed the firing instance's intervention entry. */
  invalidatesInstance?: boolean;
  /** Pacing act of the event programme; metadata only, never serialised. */
  act?: ActId;
  /** Register of the body text, carried from the event def. */
  voice?: EventVoice;
  /** Named in-world source for long or quoted copy, carried from the event def. */
  attribution?: string;
}
