import type { EvidenceRef } from "@/sim/model/evidence";
import type { InterventionKind, SeverityProfile } from "@/sim/types";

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
  travelAtFull?: number;
  fatigueHalfLifeDays: number;
  adherenceCurve?: "decay" | "ramp" | "flat";
  /**
   * The severity of the act itself, when the kind is coercive. An order
   * inherits this unless it declares its own profile, so the same act costs the
   * same however it reached the player.
   */
  severity?: SeverityProfile;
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
      note: "Vaccinate the general population at scale; one-off vaccination holds.",
    },
  },
  mandatoryVax: {
    kind: "mandatoryVax",
    label: "Mandatory inoculation",
    family: "treatment",
    contactAtFull: 0.3,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
      note: "Compulsory coverage removes susceptibility by force. A separate 30% contact cut that stacks with mass vaccination; refusal and evasion persist.",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
      note: "~40% wearer efficacy; mandates cut 8-week incidence 29-43%. Mask wearing rose while distancing fell (05 3.1).",
    },
  },
  // Rung semantics: contactAtFull is the kind's ceiling (its strongest rung
  // effect) and a rung's strength is its effect as a share of that ceiling, so
  // strength x contactAtFull reproduces the rung effect from the design doc.
  gatheringLimit: {
    kind: "gatheringLimit",
    label: "Gathering limits",
    family: "containment",
    contactAtFull: 0.42,
    fatigueHalfLifeDays: 54,
    rungs: [
      {
        label: "Gatherings ≤ 1,000",
        strength: 0.23 / 0.42,
        evidence: {
          provenance: "research",
          confidence: "medium",
          source: "docs/research/pandemic-measures/02-npi-effectiveness.md §5.3",
          note: "Brauner dose-response: 23% Rt reduction at gatherings <= 1000.",
        },
      },
      {
        label: "Gatherings ≤ 100",
        strength: 0.34 / 0.42,
        evidence: {
          provenance: "research",
          confidence: "medium",
          source: "docs/research/pandemic-measures/02-npi-effectiveness.md §5.3",
          note: "Brauner dose-response: 34% Rt reduction at gatherings <= 100.",
        },
      },
      {
        label: "Gatherings ≤ 10",
        strength: 1,
        evidence: {
          provenance: "research",
          confidence: "medium",
          source: "docs/research/pandemic-measures/02-npi-effectiveness.md §5.3",
          note: "Brauner dose-response: 42% Rt reduction at gatherings <= 10.",
        },
      },
    ],
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md §5.3",
      note: "Dose-response peaks at 42% for gatherings <= 10; that peak is the ceiling.",
    },
  },
  lockdown: {
    kind: "lockdown",
    label: "Lockdown",
    family: "containment",
    contactAtFull: 0.55,
    fatigueHalfLifeDays: 45,
    rungs: [
      {
        label: "Stay-at-home",
        strength: 0.13 / 0.55,
        evidence: {
          provenance: "research",
          confidence: "medium",
          source: "docs/research/pandemic-measures/02-npi-effectiveness.md §5.6",
          note: "Brauner stay-at-home orders: 13% additional Rt reduction [-5 to 31%].",
        },
      },
      {
        label: "R2 area cordon",
        strength: 0.45 / 0.55,
        evidence: {
          provenance: "placeholder",
          confidence: "low",
          source: "docs/research/pandemic-measures/06-severe-reactions.md §5.7",
          note: "Placeholder severity calibration (not an estimate): R2 effect 0.45.",
        },
      },
      {
        label: "R3 hard lockdown",
        strength: 1,
        evidence: {
          provenance: "placeholder",
          confidence: "low",
          source: "docs/research/pandemic-measures/06-severe-reactions.md §5.7",
          note: "Placeholder severity calibration (not an estimate): R3 effect 0.55.",
        },
      },
    ],
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "docs/research/pandemic-measures/06-severe-reactions.md §5.7",
      note: "Placeholder/low retained after the 2026-12-10 balance pass: corpus estimates disagree by definition (US lockdown 54.4% [44.7-62.7], Flaxman 81% [75-87] critiqued as not identifiable, Brauner additional stay-at-home 13% [-5 to 31%], the last carried by rung 1). 0.55 sits at the US central estimate; no single central estimate exists for the R3 rung definition.",
    },
  },
  curfew: {
    kind: "curfew",
    label: "Curfew",
    family: "containment",
    contactAtFull: 0.08,
    fatigueHalfLifeDays: 30,
    rungs: [
      {
        label: "Night curfew",
        strength: 1,
        evidence: {
          provenance: "research",
          confidence: "low",
          source: "docs/research/pandemic-measures/04-mobility-travel.md §3.2",
          note: "Night-curfew evaluations are mixed (Hamburg positive, Hesse null); 0.08 is the modest central value.",
        },
      },
    ],
    evidence: {
      provenance: "research",
      confidence: "low",
      source: "docs/research/pandemic-measures/04-mobility-travel.md §3.2",
      note: "Modest contact effect; the 30-day half-life follows the game-mapping proposal.",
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
      source: "docs/research/pandemic-measures/04-mobility-travel.md",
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
      source: "docs/research/pandemic-measures/04-mobility-travel.md",
      note: "No direct contact effect; slows seeding of new countries on the travel stage.",
    },
  },
  travelQuarantine: {
    kind: "travelQuarantine",
    label: "Arrival quarantine",
    family: "containment",
    contactAtFull: 0,
    travelAtFull: 0.8,
    fatigueHalfLifeDays: 54,
    rungs: [
      {
        label: "Arrivals held",
        strength: 1,
        evidence: {
          provenance: "research",
          confidence: "medium",
          source: "docs/research/pandemic-measures/04-mobility-travel.md §3.3",
          note: "Arrivals held in quarantine act on the travel stage (0.8 at full strength), not on local contacts.",
        },
      },
    ],
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: "docs/research/pandemic-measures/04-mobility-travel.md §3.3",
      note: "Travel-stage measure with travelAtFull 0.8 and no direct contact effect.",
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
      source: "docs/research/pandemic-measures/02-npi-effectiveness.md",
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
      source: "docs/research/pandemic-measures/05-civic-response.md",
      note: "Mostly narrative: branches, queues and armoured carriers. Kept weak on purpose. Retained as placeholder after the 2026-12-10 balance pass: the corpus gives confidence-event evidence (1933 hoarding +33%) but no contact-reduction estimate for a bank holiday; 08-game-mapping §2 keeps the current value.",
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
      source: "docs/research/pandemic-measures/05-civic-response.md",
      note: "Confidence only; it has no direct contact effect.",
    },
  },
  guardDeployment: {
    kind: "guardDeployment",
    label: "Guard deployment",
    family: "containment",
    contactAtFull: 0.05,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    severity: { restriction: 3, enforcement: 1, legality: 2, coverage: 0.5 },
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "06-severe-reactions.md (enforcement and strain)",
      note: "Troops on the street suppress unrest and add strain every day; it is never lifted.",
    },
  },
  darkZone: {
    kind: "darkZone",
    label: "Dark Zone",
    family: "containment",
    contactAtFull: 0.5,
    travelAtFull: 0.9,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "06-severe-reactions.md (enforcement and strain)",
      note: "A cordon that never comes down: contacts inside the line halve, travel in and out nearly stops, and the strain of holding it accrues every day. Placeholder calibration for the permanent order.",
    },
  },
  reassurance: {
    kind: "reassurance",
    label: "Public address",
    family: "surveillance",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "05-civic-response.md (trust as the compliance lever)",
      note: "No contact effect by design: it buys legitimacy and eases strain, nothing else.",
    },
  },
  utilityRepair: {
    kind: "utilityRepair",
    label: "Utility repair",
    family: "logistics",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "Utilities model, 2026-12-15",
      note: "No contact effect by design: crews restore grid integrity, which lowers the failure-driven contact and capacity penalties. The order is priced in strain and a small trust move.",
    },
  },
  utilityRequisition: {
    kind: "utilityRequisition",
    label: "Emergency requisition",
    family: "logistics",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "Utilities model, 2026-12-15",
      note: "No contact effect by design: generators and fuel relieve grid pressure while the order runs. Paid for in trust and strain because the plant is taken rather than borrowed.",
    },
  },
  mutualAid: {
    kind: "mutualAid",
    label: "Mutual-aid compact",
    family: "logistics",
    contactAtFull: 0,
    fatigueHalfLifeDays: Number.POSITIVE_INFINITY,
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: "Utilities model, 2026-12-15",
      note: "No contact effect by design: outside crews share the load across all three systems for longer than a repair, and the compact itself is a visible cost.",
    },
  },
};

export const MODIFIER_STRENGTHS: Record<InterventionKind, number> = Object.fromEntries(
  Object.entries(MEASURES).map(([kind, def]) => [kind, def.contactAtFull]),
) as Record<InterventionKind, number>;

export const FATIGUE_HALF_LIFE_DAYS: Partial<Record<InterventionKind, number>> = Object.fromEntries(
  Object.entries(MEASURES).map(([kind, def]) => [kind, def.fatigueHalfLifeDays]),
) as Partial<Record<InterventionKind, number>>;
