import {
  ADHERENCE_FLOOR,
  BUNDLE_REDUCTION_CAP,
  TRUST_SCALE_MAX,
  TRUST_SCALE_MIN,
} from "@/sim/interventions";
import type { EvidenceRef } from "@/sim/model/evidence";
import { MEASURES } from "@/sim/model/measures";
import { CASH_FOMITE_K, CASH_PRESSURE_THRESHOLDS, MONEY_EVIDENCE } from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import { TRAVEL_CALIBRATION } from "@/sim/travel";

/** One tunable number and where it comes from. */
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

/** Known anchors for preset parameters; everything else is a placeholder. */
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
};

/**
 * Every model constant that changes outcomes, flattened with its provenance.
 * New registry entries carry evidence at creation; existing constants may
 * start as placeholders. The Debug dialog copies this table.
 */
export function balanceRows(): BalanceRow[] {
  const rows: BalanceRow[] = [];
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
          source: "Green Poison money vector; the scale is fiction",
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
        source: "TRAVEL_CALIBRATION in src/sim/travel.ts (world 1.0, US 1.5, NYC 2.0)",
      },
    });
    rows.push({
      id: `travel.calibration.level${level}.minDistanceKm`,
      value: calibration.minDistanceKm,
      unit: "km distance floor",
      evidence: {
        provenance: "placeholder",
        confidence: "low",
        source: "TRAVEL_CALIBRATION in src/sim/travel.ts (2 km floor at level 2)",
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
  return rows;
}

export function placeholderRows(): BalanceRow[] {
  return balanceRows().filter((row) => row.evidence.provenance === "placeholder");
}
