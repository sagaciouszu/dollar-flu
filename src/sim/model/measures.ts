import type { EvidenceRef } from "@/sim/model/evidence";
import type { InterventionKind } from "@/sim/types";

export type MeasureFamily = "containment" | "treatment" | "surveillance" | "logistics" | "finance";

export interface MeasureRung {
  label: string;
  strength: number;
  evidence: EvidenceRef;
}

export interface MeasureDef {
  kind: InterventionKind;
  label: string;
  family: MeasureFamily;
  contactAtFull: number;
  fatigueHalfLifeDays: number;
  adherenceCurve?: "decay" | "ramp" | "flat";
  rungs?: MeasureRung[];
  evidence: EvidenceRef;
}

/**
 * Single authority for measure constants. Contact reduction at full strength
 * calibrated from the NPI evidence in .research/human-behaviour.md: schools +
 * universities closed cut Rt by 38% [16-54], non-essential business closure
 * 27%, mask efficacy ~40% for wearers with mandates cutting incidence 29-43%,
 * and the common bundle cut Rt by 77% [67-85]. At full strength the measures
 * below multiply to about a 78% reduction, matching that bundle.
 *
 * Adherence half-life: high-cost distancing measures decay; masks and one-off
 * vaccination hold. Derived from lockdown mobility losing ~30% of its effect
 * per 4 weeks, i.e. a half-life of ~54 days.
 */
export const MEASURES: Record<InterventionKind, MeasureDef> = {
  isolation: {
    kind: "isolation",
    label: "Isolation",
    family: "containment",
    contactAtFull: 0.25,
    fatigueHalfLifeDays: 54,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "Separate known cases and their contacts so they cannot pass the virus on.",
    },
  },
  ringVax: {
    kind: "ringVax",
    label: "Ring vaccination",
    family: "treatment",
    contactAtFull: 0.15,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "Vaccinate contacts around each known case; one-off vaccination holds.",
    },
  },
  massVax: {
    kind: "massVax",
    label: "Mass vaccination",
    family: "treatment",
    contactAtFull: 0.35,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "Vaccinate the general population at scale; one-off vaccination holds.",
    },
  },
  schoolClosure: {
    kind: "schoolClosure",
    label: "School closures",
    family: "containment",
    contactAtFull: 0.38,
    fatigueHalfLifeDays: 54,
    evidence: {
      provenance: "research",
      confidence: "high",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "38% Rt reduction (schools + universities closed) [16-54].",
    },
  },
  workplace: {
    kind: "workplace",
    label: "Workplace distancing",
    family: "containment",
    contactAtFull: 0.22,
    fatigueHalfLifeDays: 45,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "18% for high-risk businesses, 27% for most non-essential ones.",
    },
  },
  masking: {
    kind: "masking",
    label: "Masking & caution",
    family: "containment",
    contactAtFull: 0.3,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    adherenceCurve: "ramp",
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "~40% wearer efficacy; mandates cut 8-week incidence 29-43%. Mask wearing rose while distancing fell (05 3.1).",
    },
  },
  travelDomestic: {
    kind: "travelDomestic",
    label: "Domestic travel limits",
    family: "containment",
    contactAtFull: 0,
    fatigueHalfLifeDays: 54,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (travel)",
      note: "No direct contact effect; slows spread to new cities on the travel stage.",
    },
  },
  travelIntl: {
    kind: "travelIntl",
    label: "International travel limits",
    family: "containment",
    contactAtFull: 0,
    fatigueHalfLifeDays: 54,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (travel)",
      note: "No direct contact effect; slows seeding of new countries on the travel stage.",
    },
  },
  surge: {
    kind: "surge",
    label: "Hospital surge",
    family: "treatment",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: ".research/human-behaviour.md (NPI evidence)",
      note: "Add beds, staff and equipment so hospitals cope for longer; no contact effect.",
    },
  },
  bankHoliday: {
    kind: "bankHoliday",
    label: "Bank holiday",
    family: "finance",
    contactAtFull: 0.08,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: ".research/human-behaviour.md (1933 bank holiday; Greece 2015)",
      note: "Mostly narrative: branches, queues and armoured carriers. Kept weak on purpose.",
    },
  },
  depositGuarantee: {
    kind: "depositGuarantee",
    label: "Deposit guarantee",
    family: "finance",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "research",
      confidence: "low",
      source: ".research/human-behaviour.md (banking cascade)",
      note: "Confidence only; it has no direct contact effect.",
    },
  },
};

export const MODIFIER_STRENGTHS: Record<InterventionKind, number> = Object.fromEntries(
  Object.entries(MEASURES).map(([kind, def]) => [kind, def.contactAtFull]),
) as Record<InterventionKind, number>;

export const FATIGUE_HALF_LIFE_DAYS: Partial<Record<InterventionKind, number>> = Object.fromEntries(
  Object.entries(MEASURES).map(([kind, def]) => [kind, def.fatigueHalfLifeDays]),
) as Partial<Record<InterventionKind, number>>;
