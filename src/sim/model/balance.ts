import { SURGE_CAPACITY_MULTIPLIER } from "@/sim/capacity";
import { DIRECTIVES, directiveCost } from "@/sim/directives";
import { CFR_RAMP_FULL, CFR_RAMP_START } from "@/sim/disease";
import { PANIC_CONTACT_CAP, PANIC_DEATH_SCALE } from "@/sim/engine";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import {
  ADHERENCE_FLOOR,
  BUNDLE_REDUCTION_CAP,
  TRUST_SCALE_MAX,
  TRUST_SCALE_MIN,
  VACCINE_ARC_CEILING,
  VACCINE_PROVISIONAL_EFFICACY,
} from "@/sim/interventions";
import type { EvidenceRef } from "@/sim/model/evidence";
import { MEASURES } from "@/sim/model/measures";
import {
  CASH_FOMITE_K,
  CASH_PRESSURE_THRESHOLDS,
  CASH_RELIEF_CREDIT,
  DEATHS_WEIGHT,
  DISTRUST_WEIGHT,
  MONEY_EVIDENCE,
  STRAIN_SATURATION,
  STRAIN_WEIGHT,
} from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import {
  HOLD_STRAIN_COST,
  HOLD_TRUST_COST,
  SEVERITY_EVIDENCE,
  SEVERITY_FATIGUE_HALF_LIFE_R3,
  SEVERITY_FATIGUE_HALF_LIFE_R45,
  STRAIN_DECAY_PER_DAY,
  TRUST_DRIFT_PER_DAY,
} from "@/sim/severity";
import {
  TRAVEL_CALIBRATION,
  TRAVEL_REDUCTION_CAPS,
  TRAVEL_SCALE,
  VOLUNTARY_TRAVEL_DROP,
} from "@/sim/travel";
import {
  UTILITY_CAPACITY_AT_FULL,
  UTILITY_CONTACT_AT_FULL,
  UTILITY_DECAY_PER_DAY,
  UTILITY_EVIDENCE,
  UTILITY_MAINTENANCE_GAIN_PER_DAY,
  UTILITY_PRESSURE_FLOOR,
  UTILITY_PRESSURE_WEIGHTS,
  UTILITY_RECOVERY_PER_DAY,
  UTILITY_RELIEF_CAP,
  UTILITY_RELIEF_CREDIT,
  UTILITY_REQUISITION_RESERVE_DAYS,
  UTILITY_REQUISITION_RESERVE_PER_DAY,
  UTILITY_RUNG_THRESHOLDS,
} from "@/sim/utilities";

export interface BalanceRow {
  id: string;
  value: number | string;
  unit: string;
  evidence: EvidenceRef;
}

const PLACEHOLDER: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source: "No research number in the corpus; calibrate before release",
};

const DECISION_EVIDENCE: EvidenceRef = {
  provenance: "placeholder",
  confidence: "low",
  source:
    "Decision-order values in src/sim/directives.ts; the corpus has no per-order split. Swept in docs/research/balance-2026-12-13.md",
};

/** Known anchors for preset parameters; everything else is a placeholder. */
const CAPACITY_EVIDENCE: EvidenceRef = {
  provenance: "research",
  confidence: "low",
  source:
    "US staffed hospital beds 269/100k (01-existing-evidence, High); 250 retained as the rounded cross-level scenario capacity (08-game-mapping keep)",
};

const PRESET_EVIDENCE: Record<string, EvidenceRef> = {
  "canon.incubationDays": {
    provenance: "canon",
    confidence: "high",
    source: "Green Poison dossier: 7-day incubation",
  },
  "canon.cfr": {
    provenance: "canon",
    confidence: "high",
    source: "Green Poison dossier: 80-90% intended mortality",
  },
  "smallpox-realistic.r0": {
    provenance: "research",
    confidence: "high",
    source: "Variola major R0 4.5 (3.5-6.0)",
  },
  "smallpox-realistic.cfr": {
    provenance: "research",
    confidence: "high",
    source: "Variola major CFR ~30% (20-50%)",
  },
  "smallpox-realistic.hospDays": {
    provenance: "research",
    confidence: "medium",
    source: "Smallpox clinical course",
  },
  "extrapolated.r0": {
    provenance: "research",
    confidence: "medium",
    source: "Variola major R0 4.5 (3.5-6.0); extrapolated is the smallpox-family preset",
  },
  "extrapolated.cfr": {
    provenance: "research",
    confidence: "medium",
    source:
      "30% fatality defines the extrapolated preset and matches Variola major CFR ~30% (20-50%)",
  },
  "canon.hospDays": {
    provenance: "research",
    confidence: "low",
    source:
      "00-green-poison §9: the research doc proposes 10 days for canon (canon course runs to weeks)",
  },
  "canon.initialImmuneFraction": {
    provenance: "canon",
    confidence: "medium",
    source: "Wiki: 5% of the population is genetically immune (00-green-poison §2)",
  },
  "canon.presymptomaticInfectiousness": {
    provenance: "canon",
    confidence: "medium",
    source:
      "Canon: Green Poison is infectious during incubation; 0.3 is the share of symptomatic infectiousness credited before symptoms",
  },
  "canon.vaccineEfficacy": {
    provenance: "canon",
    confidence: "high",
    source:
      "Canon: mass vaccination from existing smallpox stockpiles did not work (00-green-poison §2)",
  },
  "extrapolated.capacityPer100k": CAPACITY_EVIDENCE,
  "canon.capacityPer100k": CAPACITY_EVIDENCE,
  "smallpox-realistic.capacityPer100k": CAPACITY_EVIDENCE,
  "mild.capacityPer100k": CAPACITY_EVIDENCE,
};

/** Presets that spread BASE inherit EXTRAPOLATED_PARAMS, so they share its evidence. */
for (const presetId of ["no-response", "aggressive", "voluntary", "cordon", "border-only"]) {
  for (const [key, evidence] of Object.entries(PRESET_EVIDENCE)) {
    if (key.startsWith("extrapolated.")) {
      PRESET_EVIDENCE[`${presetId}.${key.slice("extrapolated.".length)}`] = evidence;
    }
  }
}

export function balanceRows(): BalanceRow[] {
  const rows: BalanceRow[] = [];
  rows.push({
    id: "vaccine.arc.ceiling",
    value: VACCINE_ARC_CEILING,
    unit: "efficacy credited by the retrial (fraction)",
    evidence: {
      provenance: "placeholder",
      confidence: "low",
      source: `Chosen ceiling, 2026-12-14: partial efficacy keeps the vaccine question open. ${VACCINE_ARC_CEILING} clears the protects gate without reaching the ${BUNDLE_REDUCTION_CAP} NPI bundle cap; the low-trust readout credits a provisional ${VACCINE_PROVISIONAL_EFFICACY}. Tune with playtest.`,
    },
  });
  for (const def of Object.values(MEASURES)) {
    rows.push({
      id: `measure.${def.kind}.contact`,
      value: def.contactAtFull,
      unit: "contact reduction at full strength",
      evidence: def.evidence,
    });
    rows.push({
      id: `measure.${def.kind}.fatigue`,
      // Non-finite half-lives serialize as "none": JSON would turn Infinity
      // into null in the copied table.
      value: Number.isFinite(def.fatigueHalfLifeDays) ? def.fatigueHalfLifeDays : "none",
      unit: "days (adherence half-life)",
      evidence: def.evidence,
    });
    if (def.travelAtFull !== undefined) {
      rows.push({
        id: `measure.${def.kind}.travel`,
        value: def.travelAtFull,
        unit: "travel-stage reduction at full strength",
        evidence: def.evidence,
      });
    }
    for (const rung of def.rungs ?? []) {
      rows.push({
        id: `measure.${def.kind}.rung.${rung.label}`,
        value: rung.strength,
        unit: "strength share of the ceiling",
        evidence: rung.evidence,
      });
    }
  }
  for (const [presetId, preset] of Object.entries(PRESETS)) {
    for (const [key, value] of Object.entries(preset.params)) {
      if (typeof value !== "number") continue;
      rows.push({
        id: `preset.${presetId}.${key}`,
        value,
        unit: "disease parameter",
        evidence: PRESET_EVIDENCE[`${presetId}.${key}`] ?? PLACEHOLDER,
      });
    }
    if (preset.cashRouteMultiplier !== undefined) {
      rows.push({
        id: `preset.${presetId}.cashRouteMultiplier`,
        value: preset.cashRouteMultiplier,
        unit: "fomite amplification over the realistic route",
        evidence: {
          provenance: "canon",
          confidence: "low",
          source:
            "Green Poison money vector; the scale is fiction. 400 measured 2026-12-19: ~15% of active cases by D120 vs 1-5% at 100 (docs/research/design-iteration-numbers.md §2)",
        },
      });
    }
  }
  for (const level of [0, 1, 2] as const) {
    const calibration = TRAVEL_CALIBRATION[level];
    rows.push({
      id: `travel.calibration.level${level}.distanceExponent`,
      value: calibration.distanceExponent,
      unit: "gravity distance-decay exponent",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "TRAVEL_CALIBRATION in src/sim/travel.ts (world 1.0, US 1.5, NYC 2.0); air-gentler-than-commuting ordering per 04-mobility-travel, exact exponents are design choices",
      },
    });
    rows.push({
      id: `travel.calibration.level${level}.minDistanceKm`,
      value: calibration.minDistanceKm,
      unit: "km distance floor",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "TRAVEL_CALIBRATION in src/sim/travel.ts (2 km floor at level 2 keeps borough pairs distinct); modelling floor, no corpus number",
      },
    });
  }
  rows.push(
    {
      id: "travel.cap.border",
      value: TRAVEL_REDUCTION_CAPS.border,
      unit: "max travel reduction from a border closure at full strength",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "TRAVEL_REDUCTION_CAPS in src/sim/travel.ts; corpus gives border-closure Rt -0.62, not a travel cap (04-mobility-travel)",
      },
    },
    {
      id: "travel.cap.lockdown",
      value: TRAVEL_REDUCTION_CAPS.lockdown,
      unit: "max travel reduction from domestic movement limits at full strength",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "TRAVEL_REDUCTION_CAPS in src/sim/travel.ts; set near the 2020 mobility trough without treating a border measure as a lockdown",
      },
    },
    {
      id: "travel.voluntaryDrop",
      value: VOLUNTARY_TRAVEL_DROP,
      unit: "travel fall at full hospital load from voluntary response alone",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "voluntaryTravelScale in src/sim/travel.ts; corpus shows voluntary falls of 30-68% but no hospital-load elasticity (04-mobility-travel §4)",
      },
    },
  );
  const sharedTuning: Array<[string, number, string, string]> = [
    [
      "capacity.surgeMultiplier",
      SURGE_CAPACITY_MULTIPLIER,
      "beds multiplier at full surge",
      "surgedCapacityPer100k in src/sim/capacity.ts; 08-game-mapping keeps the 1.5x surge",
    ],
    [
      "cfr.ramp.start",
      CFR_RAMP_START,
      "hospital load where the CFR starts to rise",
      "cfrAtLoad in src/sim/disease.ts; no corpus number for the ramp shape",
    ],
    [
      "cfr.ramp.full",
      CFR_RAMP_FULL,
      "hospital load at the overwhelmed CFR",
      "cfrAtLoad in src/sim/disease.ts; no corpus number for the ramp shape",
    ],
    [
      "decision.hold.trust",
      HOLD_TRUST_COST,
      "government trust lost by holding an event",
      "HOLD_TRUST_COST in src/sim/severity.ts; holding is a priced decision, not a free skip",
    ],
    [
      "decision.hold.strain",
      HOLD_STRAIN_COST,
      "strain added by holding an event",
      "HOLD_STRAIN_COST in src/sim/severity.ts; holding is a priced decision, not a free skip",
    ],
    [
      "strain.decayPerDay",
      STRAIN_DECAY_PER_DAY,
      "strain lost per day",
      "STRAIN_DECAY_PER_DAY in src/sim/severity.ts",
    ],
    [
      "trust.driftPerDay",
      TRUST_DRIFT_PER_DAY,
      "government trust lost per day per unit strain",
      "TRUST_DRIFT_PER_DAY in src/sim/severity.ts; also drifts at half this rate under hospital overload",
    ],
    [
      "panic.contactCap",
      PANIC_CONTACT_CAP,
      "max contact reduction from voluntary panic",
      "panicModifier in src/sim/engine.ts; placeholder behavioural cap",
    ],
    [
      "panic.deathScale",
      PANIC_DEATH_SCALE,
      "contact reduction per unit US death share",
      "panicModifier in src/sim/engine.ts; placeholder behavioural scale",
    ],
  ];
  for (const [id, value, unit, source] of sharedTuning) {
    rows.push({
      id,
      value,
      unit,
      evidence: { provenance: "placeholder", confidence: "low", source },
    });
  }
  for (const level of [0, 1, 2] as const) {
    rows.push({
      id: `travel.dailyTravelers.level${level}`,
      value: TRAVEL_SCALE[level],
      unit: "daily travellers modelled",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source:
          "TRAVEL_SCALE in src/sim/travel.ts (world air, US domestic, NYC metro); the scale is a design choice, no corpus number",
      },
    });
  }
  rows.push({
    id: "bundle.reductionCap",
    value: BUNDLE_REDUCTION_CAP,
    unit: "max contact reduction of a full measure bundle",
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: "NPI bundle evidence: common bundle cut Rt by 77% [67-85]",
    },
  });
  rows.push(
    {
      id: "cash.threshold.hoarding",
      value: CASH_PRESSURE_THRESHOLDS.hoarding,
      unit: "cash-pressure score threshold for hoarding",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.threshold.run",
      value: CASH_PRESSURE_THRESHOLDS.run,
      unit: "cash-pressure score threshold for a run",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.fomiteK",
      value: CASH_FOMITE_K,
      unit: "daily fomite probability per susceptible at multiplier/factor 1",
      evidence: MONEY_EVIDENCE,
    },
  );
  rows.push(
    {
      id: "cash.weight.deaths",
      value: DEATHS_WEIGHT,
      unit: "share of the cash-pressure score from log-scaled US deaths",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.weight.distrust",
      value: DISTRUST_WEIGHT,
      unit: "share of the cash-pressure score from distrust (1 - trust)",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.weight.strain",
      value: STRAIN_WEIGHT,
      unit: "share of the cash-pressure score from accumulated strain",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.strainSaturation",
      value: STRAIN_SATURATION,
      unit: "strain level at which the strain component saturates",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "cash.reliefCredit",
      value: CASH_RELIEF_CREDIT,
      unit: "score credit from an active deposit guarantee or bank holiday",
      evidence: MONEY_EVIDENCE,
    },
    {
      id: "severity.fatigueHalfLife.r3",
      value: SEVERITY_FATIGUE_HALF_LIFE_R3,
      unit: "days (adherence half-life cap at restriction R3)",
      evidence: SEVERITY_EVIDENCE,
    },
    {
      id: "severity.fatigueHalfLife.r4r5",
      value: SEVERITY_FATIGUE_HALF_LIFE_R45,
      unit: "days (adherence half-life cap at restriction R4-R5)",
      evidence: SEVERITY_EVIDENCE,
    },
  );
  rows.push(
    {
      id: "utility.weight.demand",
      value: UTILITY_PRESSURE_WEIGHTS.demand,
      unit: "share of the utilities pressure score from acute demand",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.weight.maintenance",
      value: UTILITY_PRESSURE_WEIGHTS.maintenance,
      unit: "share of the utilities pressure score from deferred upkeep",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.weight.distrust",
      value: UTILITY_PRESSURE_WEIGHTS.distrust,
      unit: "share of the utilities pressure score from distrust",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.rung.strained",
      value: UTILITY_RUNG_THRESHOLDS.strained,
      unit: "integrity at or above which a system is nominal",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.rung.failing",
      value: UTILITY_RUNG_THRESHOLDS.failing,
      unit: "integrity below which a system is failing",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.rung.down",
      value: UTILITY_RUNG_THRESHOLDS.down,
      unit: "integrity below which a system is down",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.pressureFloor",
      value: UTILITY_PRESSURE_FLOOR,
      unit: "pressure below which a system recovers",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.decayPerDay",
      value: UTILITY_DECAY_PER_DAY,
      unit: "integrity lost per day per unit of pressure above the floor",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.recoveryPerDay",
      value: UTILITY_RECOVERY_PER_DAY,
      unit: "integrity regained per day per unit of pressure below the floor",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.maintenanceGainPerDay",
      value: UTILITY_MAINTENANCE_GAIN_PER_DAY,
      unit: "deferred upkeep added per day at zero strain",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.reliefCap",
      value: UTILITY_RELIEF_CAP,
      unit: "max pressure relief from stacked utility orders",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.contact.power",
      value: UTILITY_CONTACT_AT_FULL.power,
      unit: "extra contacts at full power failure",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.contact.heating",
      value: UTILITY_CONTACT_AT_FULL.heating,
      unit: "extra contacts at full heating failure",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.contact.plumbing",
      value: UTILITY_CONTACT_AT_FULL.plumbing,
      unit: "extra contacts at full plumbing failure",
      evidence: UTILITY_EVIDENCE,
    },
    {
      id: "utility.capacity.plumbing",
      value: UTILITY_CAPACITY_AT_FULL,
      unit: "hospital capacity lost at full plumbing failure",
      evidence: UTILITY_EVIDENCE,
    },
  );
  for (const [kind, credit] of Object.entries(UTILITY_RELIEF_CREDIT)) {
    rows.push({
      id: `utility.relief.${kind}`,
      value: credit,
      unit: "pressure relief while the order is active",
      evidence: UTILITY_EVIDENCE,
    });
  }
  rows.push({
    id: "utility.requisition.reserveDays",
    value: UTILITY_REQUISITION_RESERVE_DAYS,
    unit: "days of reserve after the generators are requisitioned",
    evidence: UTILITY_EVIDENCE,
  });
  rows.push({
    id: "utility.requisition.reservePerDay",
    value: UTILITY_REQUISITION_RESERVE_PER_DAY,
    unit: "integrity per off-nominal system per reserve day",
    evidence: UTILITY_EVIDENCE,
  });
  rows.push({
    id: "adherence.floor",
    value: ADHERENCE_FLOOR,
    unit: "share of a measure kept at full fatigue",
    evidence: {
      provenance: "research",
      confidence: "medium",
      source: "Reports 02/05: full self-isolation adherence 42.5%",
    },
  });
  const trustScale: Array<[string, number, string]> = [
    ["trust.scale.min", TRUST_SCALE_MIN, "multiplier at trust 0"],
    ["trust.scale.max", TRUST_SCALE_MAX, "multiplier at trust 1"],
  ];
  for (const [id, value, unit] of trustScale) {
    rows.push({
      id,
      value,
      unit,
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source: "Report 05 meta-analysis rz 0.11 does not support a 2.33x span",
      },
    });
  }
  const decisionOrders = new Set(DECISION_EVENTS.flatMap((event) => event.actions ?? []));
  for (const id of decisionOrders) {
    const directive = DIRECTIVES[id];
    const cost = directiveCost(directive);
    rows.push(
      {
        id: `decision.${id}.contact`,
        value: directive.intervention.strength,
        unit: `strength of ${directive.intervention.kind}`,
        evidence: DECISION_EVIDENCE,
      },
      {
        id: `decision.${id}.trust`,
        value: cost.trust ?? 0,
        unit: "trust change on issue (positive is a gain)",
        evidence: DECISION_EVIDENCE,
      },
      {
        id: `decision.${id}.strain`,
        value: cost.strain ?? 0,
        unit: "strain change on issue",
        evidence: DECISION_EVIDENCE,
      },
    );
  }
  return rows;
}

export function placeholderRows(): BalanceRow[] {
  return balanceRows().filter((row) => row.evidence.provenance === "placeholder");
}
