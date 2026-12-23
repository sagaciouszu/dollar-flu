import { MEASURES } from "@/sim/model/measures";
import type { PresetId } from "@/sim/presets";
import type { DiseaseParams, InterventionKind } from "@/sim/types";

/** Human names for intervention kinds, derived from the measure registry. */
export const INTERVENTION_LABELS: Record<InterventionKind, string> = Object.fromEntries(
  Object.entries(MEASURES).map(([kind, def]) => [kind, def.label]),
) as Record<InterventionKind, string>;

/** Plain-language explanation of each measure, shown on hover. */
export const INTERVENTION_HINTS: Record<InterventionKind, string> = {
  isolation: "Separate known cases and their contacts so they cannot pass the virus on.",
  ringVax:
    "Vaccinate the contacts around each known case, the classic smallpox strategy. Effect scales with vaccine efficacy.",
  massVax: "Vaccinate the general population at scale. Effect scales with vaccine efficacy.",
  mandatoryVax:
    "Compulsory vaccination. It cannot be lifted, and trust and strain pay for it. Effect scales with vaccine efficacy.",
  schoolClosure: "Close schools to reduce mixing among children and their families.",
  workplace: "Remote work and lower office density to reduce adult contacts.",
  masking: "Masks, hygiene and voluntary caution reduce transmission per contact.",
  gatheringLimit:
    "Cap attendance at gatherings. Tighter caps cut contacts more: 23% at ≤1,000 people, 34% at ≤100, 42% at ≤10.",
  lockdown:
    "Stay-at-home orders through area cordons to a hard lockdown. The strongest contact cut available, and the hardest to sustain.",
  curfew: "Restrict movement to night hours. A modest contact cut.",
  travelQuarantine:
    "Hold arrivals in quarantine so incoming travellers seed few new outbreaks. No direct contact effect; it acts on travel between patches.",
  travelDomestic: "Limit movement inside the country, slowing spread to new cities.",
  travelIntl: "Limit arrivals from abroad, slowing the seeding of new countries.",
  surge: "Add beds, staff and equipment so hospitals cope for longer.",
  bankHoliday:
    "Close the banks for 14 days. Withdrawals stop and the queues move to the corner stores; branches and queues carry their own cost. 1933 lasted 9 days, Greece in 2015 about 21.",
  depositGuarantee:
    "Insure deposits beyond the $250K limit so a run stops. No direct contact effect; it steadies trust.",
  reassurance:
    "Speak to the city directly: it restores trust and eases strain, but does nothing about transmission on its own.",
  guardDeployment:
    "Troops on the streets. Unrest falls now, and strain, distrust and backlash keep rising. It cannot be lifted.",
  darkZone:
    "The permanent cordon. The Dark Zone is sealed for the rest of the run: contacts inside the line fall, travel in and out nearly stops, and strain and distrust keep rising. It cannot be lifted.",
  utilityRepair:
    "Put the crews on the failing plant. Integrity recovers while they work and deferred upkeep clears; the crews are exposed and the escort competes with the wards.",
  utilityRequisition:
    "Take generators, fuel and pump capacity where they stand. Grid pressure drops at once while the order runs; the owners and the public price the seizure in trust.",
  mutualAid:
    "Sign a compact with other agencies and boroughs. Crews share all three systems for longer than a repair; the coordination is a visible cost and the shared load eases strain.",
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
  initialImmuneFraction:
    "Share of the population already immune (recovered) at day 0, before the seeded infections are placed.",
  presymptomaticInfectiousness:
    "How infectious people in the exposed (pre-symptomatic) stages are, relative to infectious cases. 0 = not infectious until symptoms.",
  vaccineEfficacy:
    "Effectiveness of vaccination: scales how much mass and ring vaccination cut transmission. 0 = vaccines do not work.",
};

export const CONFIG_HINTS = {
  initialInfections: "How many people are already infected on day 0.",
  seedLocation: "Where the first infections appear. Spread across NYC by default.",
  responseLagDays: "Days between the outbreak being detected and agencies acting.",
  panicBehavior:
    "People reduce contacts on their own as deaths become visible, even without official measures.",
  trust:
    "Trust in institutions, 0-1. The government reservoir is shown; moving this sets both government and public-health trust. Higher trust sustains adherence, between 0.6x and 1.4x in the model.",
  adherenceDecay:
    "Long-running measures lose effect as people tire: about 30% of the impact every 4 weeks. Half-life is 54 days for most measures and shorter for the harshest. Masks and one-off vaccination hold.",
} as const;

export const PRESET_LABELS: Record<PresetId, string> = {
  extrapolated: "Extrapolated",
  canon: "Dollar Flu (canon)",
  "smallpox-realistic": "Smallpox (realistic)",
  mild: "Mild rehearsal",
  "no-response": "No response",
  aggressive: "Aggressive response",
  voluntary: "Voluntary",
  cordon: "Cordon",
  "border-only": "Border only",
};

export const PRESET_HINTS: Record<PresetId, string> = {
  extrapolated: "Smallpox-family virus with plausible modern kinetics and a 30% fatality rate.",
  canon: "The game's numbers: fast incubation and 85% fatality.",
  "smallpox-realistic":
    "Variola major: R0 4.5, 12-day incubation, 30% fatality, 40% hospitalized, 250 beds/100k.",
  mild: "A much milder pathogen, for experimenting with the controls.",
  "no-response": "Extrapolated, with agencies doing nothing. Compare against a response.",
  aggressive: "Extrapolated, with the strongest agency ladder and half the response lag.",
  voluntary: "No measures: high trust and voluntary panic carry the response on their own.",
  cordon: "Hard lockdown from day 0, low trust, and the most aggressive automatic response.",
  "border-only": "International travel cut from day 0; no other measures.",
};
