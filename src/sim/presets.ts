import type { DiseaseParams, RunConfig } from "@/sim/types";

export type PresetId =
  | "canon"
  | "extrapolated"
  | "smallpox-realistic"
  | "mild"
  | "no-response"
  | "aggressive"
  | "voluntary"
  | "cordon"
  | "border-only";

const EXTRAPOLATED_PARAMS: DiseaseParams = {
  r0: 4.5,
  incubationDays: 11,
  infectiousDays: 11,
  cfr: 0.3,
  cfrOverwhelmed: 0.55,
  hospFraction: 0.3,
  hospDays: 10,
  capacityPer100k: 250,
};

const BASE: RunConfig = {
  seed: 42,
  startDate: "2026-12-08",
  params: EXTRAPOLATED_PARAMS,
  interventions: [],
  autoResponse: "standard",
  initialInfections: 500,
  seedLocation: null,
  responseLagDays: 14,
  panicBehavior: true,
  trustGovernment: 0.28,
  trustPublicHealth: 0.45,
};

export const PRESETS: Record<PresetId, RunConfig> = {
  extrapolated: { ...BASE },
  canon: {
    ...BASE,
    // Activation, not ignition: an SHD agent is activated under Directive 51
    // into a city already in failure, so canon starts with the outbreak well
    // loose - 5000 infections, 500x the old first-cluster start - not at 10.
    // Measured in scripts/activation-experiment.ts: 10, 500 and 5000 have the
    // same shape and the same 90-day trust curve, so the start moves the
    // outbreak earlier without changing the regime. The opening stops
    // pretending the outbreak begins with the desk.
    initialInfections: 5000,
    // Money is the canon vector: the fomite route runs at fiction scale. 400
    // (not 100) so the vector is a real share of the outbreak by mid-run - the
    // design experiment measured 1-5% at 100 and ~15% at 400 by D120.
    cashRouteMultiplier: 400,
    params: {
      ...EXTRAPOLATED_PARAMS,
      r0: 3.5,
      incubationDays: 7,
      infectiousDays: 12,
      cfr: 0.85,
      cfrOverwhelmed: 0.95,
      hospFraction: 0.3,
      hospDays: 10,
      initialImmuneFraction: 0.05,
      presymptomaticInfectiousness: 0.3,
      vaccineEfficacy: 0,
    },
  },
  "smallpox-realistic": {
    ...BASE,
    params: {
      ...EXTRAPOLATED_PARAMS,
      r0: 4.5,
      incubationDays: 12,
      infectiousDays: 10,
      cfr: 0.3,
      cfrOverwhelmed: 0.45,
      hospFraction: 0.4,
      hospDays: 14,
      capacityPer100k: 250,
    },
  },
  mild: {
    ...BASE,
    params: {
      ...EXTRAPOLATED_PARAMS,
      r0: 2.2,
      incubationDays: 7,
      infectiousDays: 7,
      cfr: 0.02,
      cfrOverwhelmed: 0.06,
    },
  },
  "no-response": { ...BASE, autoResponse: "off", interventions: [] },
  aggressive: { ...BASE, autoResponse: "aggressive" },
  voluntary: {
    ...BASE,
    interventions: [],
    autoResponse: "off",
    panicBehavior: true,
    trustGovernment: 0.6,
    trustPublicHealth: 0.55,
    story: "containment",
  },
  cordon: {
    ...BASE,
    interventions: [{ kind: "lockdown", startDay: 0, strength: 1 }],
    trustGovernment: 0.22,
    trustPublicHealth: 0.38,
    autoResponse: "aggressive",
    story: "canon",
  },
  "border-only": {
    ...BASE,
    interventions: [{ kind: "travelIntl", startDay: 0, strength: 1 }],
    autoResponse: "off",
    story: "canon",
  },
};
