import type { ChoicePreview } from "@/lib/choice";
import type { EvidenceRef } from "@/sim/model/evidence";
import type { InterventionKind } from "@/sim/types";
import { utilityDeathsShare } from "@/sim/utilities";

/**
 * The civilian books: what the outbreak and the orders are doing to the city
 * that is not a hospital. Five domains, each a 0-1 disruption level moved
 * day by day by the state the engine already holds - trust, strain, case
 * load, deaths, active measures, utility rungs and the player's placed
 * dispatch tokens. Nothing here is free-floating: every term is derived,
 * and every magnitude is a design placeholder marked in the provenance
 * block below, the way the utilities model marks its own.
 */

export type CivilianDomainId = "transport" | "logistics" | "unrest" | "financial" | "vip";

export const CIVILIAN_DOMAINS: readonly CivilianDomainId[] = [
  "transport",
  "logistics",
  "unrest",
  "financial",
  "vip",
];

export const CIVILIAN_DOMAIN_LABELS: Record<CivilianDomainId, string> = {
  transport: "Transport",
  logistics: "Logistics",
  unrest: "Unrest",
  financial: "Financial",
  vip: "Exec & Juris",
};

export const CIVILIAN_IMPACT_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "Civilian impact model, 2026-12-29",
  note: "Transposed from the utilities model's pressure ladder: a weighted term score per domain, a relief credit from orders and tokens, and a level that walks toward the score. Audited docs/research on 2026-12-29: none holds road, transit, supply-chain, unemployment or executive-compliance figures for an outbreak city, so every weight, rate and cap below is a design placeholder. The qualitative ordering follows the repo's own civic models - unrest.ts (strain and distrust lead, density and events follow), condition.ts (load, trust, strain bands) and the measure registry's travel and contact strengths. A future anchor needs real mobility, supply or employment data, which this repo does not have.",
};

/** Daily rate the disruption level walks toward the pressure score. */
export const CIVILIAN_LEVEL_RATE_PER_DAY = 0.12;

/** Rung edges on the 0-1 disruption level: steady, uneasy, strained, breaking. */
export const CIVILIAN_RUNG_THRESHOLDS = { uneasy: 0.15, strained: 0.4, breaking: 0.7 } as const;

export type CivilianRung = "steady" | "uneasy" | "strained" | "breaking";

export const CIVILIAN_RUNG_WORDS: Record<CivilianRung, string> = {
  steady: "STEADY",
  uneasy: "UNEASY",
  strained: "STRAINED",
  breaking: "BREAKING",
};

/** The same glyph family as the civil-order scale in lib/unrest.ts. */
export const CIVILIAN_RUNG_GLYPHS: Record<CivilianRung, string> = {
  steady: "\u25CB",
  uneasy: "\u25C7",
  strained: "\u25B2",
  breaking: "\u25A0",
};

const RUNG_ORDER: Record<CivilianRung, number> = {
  steady: 0,
  uneasy: 1,
  strained: 2,
  breaking: 3,
};

// --- Transport -----------------------------------------------------------------

export const TRANSPORT_WEIGHTS = { road: 0.4, transit: 0.35, avoidance: 0.25 } as const;

/**
 * How far road and transit run down at a full transport disruption, as a
 * share of the travel scale the mandated measures leave running.
 */
export const TRANSPORT_REDUCTION_AT_FULL = 0.35;

// --- Unrest --------------------------------------------------------------------

/** Panic buying and street disturbance add contacts at a full unrest level. */
export const UNREST_CONTACT_AT_FULL = 0.18;

// --- Financial -----------------------------------------------------------------

/**
 * How much of a measure's effect financial distress wears off at a full
 * level: unpaid workers cannot hold a distancing rule.
 */
export const COMPLIANCE_LOSS_AT_FULL = 0.25;

// --- Dispatch tokens -----------------------------------------------------------

export type DispatchTokenKind = "checkpoint" | "supplyDepot" | "awareness" | "financialRelief";

export const DISPATCH_TOKEN_KINDS: readonly DispatchTokenKind[] = [
  "checkpoint",
  "supplyDepot",
  "awareness",
  "financialRelief",
];

export const DISPATCH_TOKEN_LABELS: Record<DispatchTokenKind, string> = {
  checkpoint: "Checkpoint",
  supplyDepot: "Supply depot",
  awareness: "Awareness campaign",
  financialRelief: "Financial relief",
};

export const DISPATCH_TOKEN_DURATION_DAYS = 14;

/** Per-domain ceiling on token relief, so a scatter of tokens cannot zero a book. */
export const DISPATCH_TOKEN_RELIEF_CAP = 0.5;

/**
 * What one token relieves per day while it stands, by domain. A checkpoint
 * calms the street but slows the roads - the trade is intentional.
 */
export const DISPATCH_TOKEN_CREDIT: Record<
  DispatchTokenKind,
  Partial<Record<CivilianDomainId, number>>
> = {
  checkpoint: { unrest: 0.08, transport: -0.04 },
  supplyDepot: { logistics: 0.1, unrest: 0.03 },
  awareness: { unrest: 0.06, vip: 0.06 },
  financialRelief: { financial: 0.1, unrest: 0.03 },
};

export interface DispatchTokenPlacement {
  id: string;
  kind: DispatchTokenKind;
  /** Borough code the token sits on: MN, BK, QN, BX or SI. */
  boro: string;
  placedDay: number;
  /** X coordinate in projected map space (pixels), grid-snapped. */
  x: number;
  /** Y coordinate in projected map space (pixels), grid-snapped. */
  y: number;
}

const clamp01 = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

export function civilianRung(level: number): CivilianRung {
  const value = clamp01(level);
  if (value >= CIVILIAN_RUNG_THRESHOLDS.breaking) return "breaking";
  if (value >= CIVILIAN_RUNG_THRESHOLDS.strained) return "strained";
  if (value >= CIVILIAN_RUNG_THRESHOLDS.uneasy) return "uneasy";
  return "steady";
}

export function civilianRungAtLeast(rung: CivilianRung, target: CivilianRung): boolean {
  return RUNG_ORDER[rung] >= RUNG_ORDER[target];
}

// --- Per-domain pressure -------------------------------------------------------

export interface CivilianStepInput {
  day: number;
  /** Government trust reservoir, 0-1. */
  trust: number;
  /** Social strain, 0-100. */
  strain: number;
  /** Active cases as a share of the watched population. */
  activeShare: number;
  /** Cumulative US deaths. */
  usDeaths: number;
  /** Hospital load: beds demanded over beds staffed, can exceed 1. */
  hospitalLoad: number;
  /** Kinds of measures active today. */
  kinds: readonly InterventionKind[];
  /** The power grid's stress, 0-1, from the utilities books. */
  powerStress: number;
  /** Dispatch tokens standing today. */
  tokens?: readonly DispatchTokenPlacement[];
}

export interface CivilianDomainState {
  /** Disruption level 0-1: 0 is a city running normally, 1 is broken. */
  level: number;
  pressure: number;
  terms: Record<string, number>;
  relief: number;
}

export interface CivilianImpactState {
  day: number;
  domains: Record<CivilianDomainId, CivilianDomainState>;
}

const INITIAL_DOMAIN: CivilianDomainState = {
  level: 0,
  pressure: 0,
  terms: {},
  relief: 0,
};

export function initialCivilianImpact(): CivilianImpactState {
  const domains = {} as Record<CivilianDomainId, CivilianDomainState>;
  for (const id of CIVILIAN_DOMAINS) domains[id] = { ...INITIAL_DOMAIN, terms: {} };
  return { day: 0, domains };
}

const hasKind = (kinds: readonly InterventionKind[], kind: InterventionKind): number =>
  kinds.includes(kind) ? 1 : 0;

/** 1 when the kind is standing today, else 0: the kinds list is deduped upstream. */
function kindStrength(kinds: readonly InterventionKind[], kind: InterventionKind): number {
  return hasKind(kinds, kind);
}

/**
 * Relief credited to a domain today: mutual-aid style orders plus the
 * standing dispatch tokens, summed then capped. A token can also press a
 * domain (negative credit, the checkpoint's road friction).
 */
export function civilianRelief(
  domain: CivilianDomainId,
  kinds: readonly InterventionKind[],
  tokens: readonly DispatchTokenPlacement[] = [],
): number {
  let relief = 0;
  if (domain === "logistics") relief += 0.2 * hasKind(kinds, "mutualAid");
  if (domain === "financial") relief += 0.15 * hasKind(kinds, "depositGuarantee");
  if (domain === "unrest" || domain === "vip") relief += 0.1 * hasKind(kinds, "reassurance");
  for (const token of tokens) {
    relief += DISPATCH_TOKEN_CREDIT[token.kind]?.[domain] ?? 0;
  }
  return Math.min(DISPATCH_TOKEN_RELIEF_CAP, relief);
}

/** The weighted pressure terms for one domain, before relief. */
export function civilianPressureTerms(
  domain: CivilianDomainId,
  input: CivilianStepInput,
): Record<string, number> {
  const distrust = 1 - clamp01(input.trust);
  const strain = clamp01(input.strain / 100);
  const deathsShare = utilityDeathsShare(input.usDeaths);
  const load = clamp01(input.hospitalLoad);
  const density = clamp01(input.activeShare * 50);
  switch (domain) {
    case "transport":
      return {
        road: clamp01(
          0.5 * kindStrength(input.kinds, "lockdown") +
            0.3 * kindStrength(input.kinds, "curfew") +
            0.2 * input.powerStress,
        ),
        transit: clamp01(
          0.4 * kindStrength(input.kinds, "travelDomestic") +
            0.3 * kindStrength(input.kinds, "lockdown") +
            0.3 * input.powerStress,
        ),
        avoidance: clamp01(0.6 * deathsShare + 0.25 * distrust + 0.15 * load),
      };
    case "logistics":
      return {
        supply: clamp01(0.4 * kindStrength(input.kinds, "lockdown") + 0.3 * density + 0.3 * load),
        ppe: clamp01(0.5 * load + 0.3 * strain + 0.2 * density),
        cash: clamp01(0.5 * deathsShare + 0.3 * load + 0.2 * strain),
      };
    case "unrest":
      return {
        panic: clamp01(0.5 * density + 0.3 * distrust + 0.2 * load),
        disturbance: clamp01(0.45 * strain + 0.35 * distrust + 0.2 * density),
        rumour: clamp01(0.5 * distrust + 0.5 * deathsShare),
      };
    case "financial":
      return {
        unemployment: clamp01(
          0.4 * kindStrength(input.kinds, "workplace") +
            0.3 * kindStrength(input.kinds, "schoolClosure") +
            0.3 * density,
        ),
        closure: clamp01(
          0.4 * kindStrength(input.kinds, "lockdown") +
            0.3 * kindStrength(input.kinds, "workplace") +
            0.3 * deathsShare,
        ),
        arrears: clamp01(0.4 * strain + 0.3 * distrust + 0.3 * density),
      };
    case "vip":
      return {
        compliance: clamp01(0.5 * distrust + 0.3 * strain + 0.2 * load),
        sharing: clamp01(0.6 * distrust + 0.2 * strain + 0.2 * load),
        media: clamp01(0.5 * distrust + 0.5 * deathsShare),
      };
  }
}

const DOMAIN_WEIGHTS: Record<CivilianDomainId, Record<string, number>> = {
  transport: TRANSPORT_WEIGHTS,
  logistics: { supply: 0.4, ppe: 0.35, cash: 0.25 },
  unrest: { panic: 0.3, disturbance: 0.45, rumour: 0.25 },
  financial: { unemployment: 0.4, closure: 0.35, arrears: 0.25 },
  vip: { compliance: 0.4, sharing: 0.3, media: 0.3 },
};

export function civilianPressureScore(
  domain: CivilianDomainId,
  terms: Record<string, number>,
  relief: number,
): number {
  const weights = DOMAIN_WEIGHTS[domain];
  let raw = 0;
  for (const [name, value] of Object.entries(weights)) {
    raw += value * clamp01(terms[name] ?? 0);
  }
  return clamp01(raw - clamp01(relief));
}

export function civilianCauseOfTerms(
  domain: CivilianDomainId,
  terms: Record<string, number>,
): string {
  const weights = DOMAIN_WEIGHTS[domain];
  let cause = Object.keys(weights)[0] ?? "";
  for (const name of Object.keys(weights)) {
    if ((terms[name] ?? 0) > (terms[cause] ?? 0)) cause = name;
  }
  return cause;
}

export function advanceCivilianImpact(
  state: CivilianImpactState,
  input: CivilianStepInput,
): CivilianImpactState {
  const tokens = (input.tokens ?? []).filter(
    (token) =>
      token.placedDay <= input.day &&
      token.placedDay <= 365 &&
      input.day < token.placedDay + DISPATCH_TOKEN_DURATION_DAYS,
  );
  const domains = {} as Record<CivilianDomainId, CivilianDomainState>;
  for (const id of CIVILIAN_DOMAINS) {
    const before = state.domains[id];
    const terms = civilianPressureTerms(id, input);
    const relief = civilianRelief(id, input.kinds, tokens);
    const pressure = civilianPressureScore(id, terms, relief);
    const level = clamp01(before.level + CIVILIAN_LEVEL_RATE_PER_DAY * (pressure - before.level));
    domains[id] = { level, pressure, terms, relief };
  }
  return { day: input.day, domains };
}

// --- Multipliers ---------------------------------------------------------------

/**
 * The travel scale's civilian share: 1 while the roads run, down to
 * 1 - TRANSPORT_REDUCTION_AT_FULL at a full transport disruption.
 */
export function civilianTransportScale(state: CivilianImpactState): number {
  return 1 - TRANSPORT_REDUCTION_AT_FULL * clamp01(state.domains.transport.level);
}

/**
 * The contact multiplier from unrest: panic buying and street disturbance
 * put people back on the street. 1 while the city is steady, up to
 * 1 + UNREST_CONTACT_AT_FULL at a full unrest level.
 */
export function civilianContactMultiplier(state: CivilianImpactState): number {
  return 1 + UNREST_CONTACT_AT_FULL * clamp01(state.domains.unrest.level);
}

/**
 * The compliance share: financial distress wears a measure's effect down.
 * 1 while the books hold, down to 1 - COMPLIANCE_LOSS_AT_FULL at a full
 * financial disruption.
 */
export function civilianComplianceMultiplier(state: CivilianImpactState): number {
  return 1 - COMPLIANCE_LOSS_AT_FULL * clamp01(state.domains.financial.level);
}

// --- Reading for the UI --------------------------------------------------------

const CAUSE_WORDS: Record<CivilianDomainId, Record<string, string>> = {
  transport: { road: "ROAD CLOSURES", transit: "TRANSIT CUTS", avoidance: "ROUTE AVOIDANCE" },
  logistics: { supply: "SUPPLY DELAY", ppe: "PPE SHORTFALL", cash: "CASH SHIFT" },
  unrest: { panic: "PANIC BUYING", disturbance: "DISTURBANCE", rumour: "RUMOUR" },
  financial: { unemployment: "UNEMPLOYMENT", closure: "BUSINESS CLOSURE", arrears: "ARREARS" },
  vip: { compliance: "EXEC COMPLIANCE", sharing: "JURISDICTION SHARING", media: "MEDIA EFFECT" },
};

export interface CivilianDomainReading extends CivilianDomainState {
  id: CivilianDomainId;
  label: string;
  rung: CivilianRung;
  rungWord: string;
  glyph: string;
  cause: string;
  causeWord: string;
  causeLine: string;
  line: string;
}

export interface CivilianImpactReading {
  day: number;
  domains: Record<CivilianDomainId, CivilianDomainReading>;
  worst: CivilianDomainId;
  rung: CivilianRung;
  transportScale: number;
  contactMultiplier: number;
  complianceMultiplier: number;
  line: string;
}

function worstDomain(domains: Record<CivilianDomainId, CivilianDomainReading>): CivilianDomainId {
  let worst: CivilianDomainId = CIVILIAN_DOMAINS[0];
  for (const id of CIVILIAN_DOMAINS) {
    if (domains[id].level > domains[worst].level) worst = id;
  }
  return worst;
}

export function civilianImpactReading(state: CivilianImpactState): CivilianImpactReading {
  const domains = {} as Record<CivilianDomainId, CivilianDomainReading>;
  for (const id of CIVILIAN_DOMAINS) {
    const domain = state.domains[id];
    const rung = civilianRung(domain.level);
    const cause = civilianCauseOfTerms(id, domain.terms);
    const label = CIVILIAN_DOMAIN_LABELS[id];
    const causeWord = CAUSE_WORDS[id][cause] ?? cause.toUpperCase();
    const lead = domain.terms[cause] ?? 0;
    domains[id] = {
      ...domain,
      id,
      label,
      rung,
      rungWord: CIVILIAN_RUNG_WORDS[rung],
      glyph: CIVILIAN_RUNG_GLYPHS[rung],
      cause,
      causeWord,
      causeLine: causeWord + " LEADS \u00b7 " + lead.toFixed(2),
      line:
        label.toUpperCase() +
        " // " +
        CIVILIAN_RUNG_WORDS[rung] +
        " \u00b7 " +
        causeWord +
        " LEADS \u00b7 " +
        domain.level.toFixed(2),
    };
  }
  const worst = worstDomain(domains);
  return {
    day: state.day,
    domains,
    worst,
    rung: domains[worst].rung,
    transportScale: civilianTransportScale(state),
    contactMultiplier: civilianContactMultiplier(state),
    complianceMultiplier: civilianComplianceMultiplier(state),
    line: domains[worst].line,
  };
}

// --- Token preview -------------------------------------------------------------

const percent = (share: number): number => Math.max(0, Math.round(share * 100));

/**
 * What one token would do before it is placed, in the order-preview anatomy
 * the dossier already renders (ChoicePreview). The effect line reads the
 * same token-credit table the advance function pays, so the preview cannot
 * promise something the books do not deliver.
 */
export function previewTokenPlacement(
  kind: DispatchTokenKind,
  tokens: readonly DispatchTokenPlacement[],
  day: number,
): ChoicePreview {
  const credit = DISPATCH_TOKEN_CREDIT[kind];
  const parts: string[] = [];
  for (const [domain, value] of Object.entries(credit)) {
    if (value === undefined || value === 0) continue;
    const word = CIVILIAN_DOMAIN_LABELS[domain as CivilianDomainId].toUpperCase();
    parts.push(
      value > 0
        ? word + " RELIEF +" + percent(value) + "%"
        : word + " FRICTION +" + percent(-value) + "%",
    );
  }
  const standing = tokens.filter(
    (token) => token.kind === kind && day < token.placedDay + DISPATCH_TOKEN_DURATION_DAYS,
  ).length;
  return {
    directiveId: `dispatch-token:${kind}` as ChoicePreview["directiveId"],
    label: `${DISPATCH_TOKEN_LABELS[kind]} \u00b7 ${DISPATCH_TOKEN_DURATION_DAYS}D`,
    effect: parts.length > 0 ? parts.join(" // ") : "NO DIRECT CIVILIAN EFFECT",
    cost: "NO COST",
    forecast: standing > 0 ? `STANDING \u00b7 ${standing} ALREADY OUT` : "IMMEDIATE",
    permanent: false,
    disabledReason: null,
  };
}
