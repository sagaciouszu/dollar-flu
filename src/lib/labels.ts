import type { PresetId } from "@/sim/presets";
import type { DiseaseParams, InterventionKind } from "@/sim/types";

/** Human names for intervention kinds - used everywhere in the UI. */
export const INTERVENTION_LABELS: Record<InterventionKind, string> = {
  isolation: "Isolation",
  ringVax: "Ring vaccination",
  massVax: "Mass vaccination",
  schoolClosure: "School closures",
  workplace: "Workplace distancing",
  masking: "Masking & caution",
  travelDomestic: "Domestic travel limits",
  travelIntl: "International travel limits",
  surge: "Hospital surge",
  bankHoliday: "Bank holiday",
  depositGuarantee: "Deposit guarantee",
};

/** Plain-language explanation of each measure, shown on hover. */
export const INTERVENTION_HINTS: Record<InterventionKind, string> = {
  isolation: "Separate known cases and their contacts so they cannot pass the virus on.",
  ringVax:
    "Vaccinate the contacts around each known case. Cutting the next generation of spread is the classic smallpox strategy.",
  massVax: "Vaccinate the general population at scale, once doses allow.",
  schoolClosure: "Close schools to reduce mixing among children and their families.",
  workplace: "Remote work and lower office density to reduce adult contacts.",
  masking: "Masks, hygiene and voluntary caution reduce transmission per contact.",
  travelDomestic: "Limit movement inside the country, slowing spread to new cities.",
  travelIntl: "Limit arrivals from abroad, slowing the seeding of new countries.",
  surge: "Add beds, staff and equipment so hospitals cope for longer.",
  bankHoliday:
    "Close the banks temporarily (1933: 9 days; Greece 2015: ~21). Stops withdrawals, but queues and unrest cost contacts.",
  depositGuarantee:
    "Insure deposits beyond the $250K limit so a run stops. No direct contact effect - it changes the banking cascade.",
};

export const PARAM_HINTS: Record<keyof DiseaseParams, string> = {
  r0: "R0 (basic reproduction): the average number of people one case infects in a fully susceptible population. Measles is ~12-18; smallpox ~3.5-6; flu ~1-2.",
  incubationDays:
    "Average days between infection and symptoms. Contagiousness often starts around symptom onset.",
  infectiousDays: "Average days a case can pass the virus on.",
  cfr: "Case fatality rate: the share of infected people who die with normal medical care.",
  cfrOverwhelmed: "Case fatality rate once hospitals are overloaded and care collapses.",
  hospFraction: "Share of infections severe enough to need a hospital bed.",
  hospDays: "Average length of a hospital stay.",
  capacityPer100k: "Hospital beds available per 100,000 people.",
};

export const CONFIG_HINTS = {
  initialInfections: "How many people are already infected on day 0.",
  seedLocation: "Where the first infections appear. Spread across NYC by default.",
  responseLagDays: "Days between the outbreak being detected and agencies acting.",
  panicBehavior:
    "People reduce contacts on their own as deaths become visible, even without official measures.",
  trust:
    "Public trust in institutions (0-1). Higher trust sustains adherence to long measures; the research's slope roughly doubles at high trust.",
  adherenceDecay:
    "Long-running measures lose effect as people tire: ~30% of the impact every 4 weeks (half-life ~54 days). Masks and one-off vaccination hold.",
} as const;

export const PRESET_LABELS: Record<PresetId, string> = {
  extrapolated: "Extrapolated",
  canon: "Dollar Flu (canon)",
  "smallpox-realistic": "Smallpox (realistic)",
  mild: "Mild rehearsal",
  "no-response": "No response",
  aggressive: "Aggressive response",
};

export const PRESET_HINTS: Record<PresetId, string> = {
  extrapolated: "Smallpox-family virus with plausible modern kinetics and a 30% fatality rate.",
  canon: "The game's numbers: fast incubation and 85% fatality.",
  "smallpox-realistic":
    "Variola major: R0 4.5, 12-day incubation, 30% fatality, 40% hospitalized, 250 beds/100k.",
  mild: "A much milder pathogen, for experimenting with the controls.",
  "no-response": "Extrapolated, with agencies doing nothing - compare against a response.",
  aggressive: "Extrapolated, with the strongest agency ladder and minimal lag.",
};
