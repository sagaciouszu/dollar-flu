import { type BranchDef, pickVariant } from "@/lib/threads";
import type { DirectiveId } from "@/sim/types";

/**
 * Command branches: the persistent threads a directive starts. Each branch
 * sets one flag, lasts a fixed time (or for the run), and schedules follow-up
 * transmissions that bring the choice back later.
 *
 * Every follow-up body is analyst-voice fiction grounded in a real finding,
 * and each branch names the research report it draws on. Optional follow-up
 * families are resolved from the run seed with pickVariant, so two runs on the
 * same preset do not get the same challenge sequence.
 */

type FollowUp = BranchDef["followUps"][number];

interface VariantFamily {
  key: string;
  variants: FollowUp[];
}

// Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.1
// (Brauner multi-country model: schools and universities closed jointly reduced Rt
// by 38%, range 16-54%, Medium confidence; the review evidence finds incidence
// commonly rebounds after reopening).
const SCHOOLS_REOPENING: VariantFamily = {
  key: "schools-reopening",
  variants: [
    {
      id: "schools-reopening-early",
      afterDays: 60,
      title: "Reopening pressure reaches the desk",
      body: "Analyst assessment: closure is holding contacts down, but incidence usually rebounds when schools reopen, and the rebound is sharpest when reopening comes early. Recommendation: pair any reopening with continued distancing, or expect the curve to recover the ground it lost.",
      severity: "warning",
      level: 2,
      requiresFlag: "schools-closed",
      archiveId: "GP-02-02",
    },
    {
      id: "schools-reopening-late",
      afterDays: 60,
      title: "Reopening pressure reaches the desk",
      body: "Analyst assessment: the closure has outlasted the term it was written for. The documented harms of long closures are real even where the transmission effect is uncertain: lost instruction, childcare collapse, household strain. Recommendation: decide reopening on the epidemic curve, not on the calendar, and fund the mitigation that makes it safe.",
      severity: "info",
      level: 2,
      requiresFlag: "schools-closed",
      archiveId: "GP-02-02",
    },
  ],
};

// Provenance: docs/research/pandemic-measures/05-civic-response.md sections 1-5
// (lockdown mobility effect decays: median 30.1% lost within four weeks of peak and
// all of it after 112.1 days, 93 countries, Medium; 57,042 pandemic protest events
// coded by ACLED, January 2020-July 2022, High for counts).
const LOCKDOWN_LEGITIMACY: VariantFamily = {
  key: "lockdown-legitimacy",
  variants: [
    {
      id: "lockdown-protest",
      afterDays: 90,
      title: "Protest pressure on the lockdown",
      body: "Analyst assessment: pandemic protest is a normal feature of the response, not an exception. More than 57,000 pandemic-related protest events were coded worldwide between January 2020 and July 2022. Enforcement is unequal in the record, and legitimacy is the resource the lockdown is spending. Recommendation: narrow the measure before the street narrows it for you.",
      severity: "danger",
      level: 2,
      requiresFlag: "lockdown-ordered",
      archiveId: "GP-06-03",
    },
    {
      id: "lockdown-compliance",
      afterDays: 90,
      title: "Compliance is holding",
      body: "Analyst assessment: adherence is holding better than the historical median would predict. The 1918 city comparisons suggest sustained, layered measures flatten the peak even when total mortality barely moves; do not mistake a flat curve for a finished epidemic. Recommendation: keep the bundle coherent and the messaging honest.",
      severity: "info",
      level: 2,
      requiresFlag: "lockdown-ordered",
      archiveId: "GP-06-03",
    },
  ],
};

export const BRANCHES: BranchDef[] = [
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.1
  // (school closure Rt effect, rebound on reopening) and 05-civic-response.md
  // (adherence decays; 1918 layered measures flattened the peak).
  {
    directiveId: "close-schools",
    flagId: "schools-closed",
    label: "Schools closed",
    duration: { kind: "days", days: 90 },
    followUps: [
      {
        id: "schools-contacts-cut",
        afterDays: 7,
        title: "School contacts cut",
        body: "Analyst assessment: closing schools and universities jointly is estimated to cut Rt by about a third, 38% with a range of 16-54%, evidence moderate. The classrooms are empty; the playgrounds are not. Recommendation: pair the closure with limits on the gathering that replaces it.",
        severity: "info",
        level: 2,
        requiresFlag: "schools-closed",
        actions: ["limit-gatherings"],
        archiveId: "GP-02-02",
      },
      {
        id: "schools-household-strain",
        afterDays: 28,
        title: "Household mixing has shifted",
        body: "Analyst assessment: contacts are moving home, not disappearing. The 1918 evidence supports school closure only as part of a bundle, and the harms of a long closure fall hardest on the households with the least room to absorb them. Recommendation: track household attack rates and classroom ones.",
        severity: "warning",
        level: 2,
        requiresFlag: "schools-closed",
        archiveId: "GP-02-02",
      },
      SCHOOLS_REOPENING.variants[0] as FollowUp,
    ],
  },
  // Provenance: docs/research/pandemic-measures/05-civic-response.md sections 1-5
  // (adherence decay, trust and protest) and 03-timing.md (lockdowns came a median
  // 23 days after the first case; a population-wide order is a commitment, not a dial).
  {
    directiveId: "order-lockdown",
    flagId: "lockdown-ordered",
    label: "Lockdown ordered",
    duration: { kind: "permanent" },
    followUps: [
      {
        id: "lockdown-adherence-decay",
        afterDays: 14,
        title: "Adherence is decaying",
        body: "Analyst assessment: compliance is already slipping. Across 93 countries the median lockdown lost 30% of its mobility effect within four weeks of peak, and all of it after about 112 days, evidence medium. Plan for the measure to do less next month than it did this one.",
        severity: "warning",
        level: 2,
        requiresFlag: "lockdown-ordered",
        archiveId: "GP-06-03",
      },
      {
        id: "lockdown-strain",
        afterDays: 45,
        title: "Sustained restrictions are straining the public",
        body: "Analyst assessment: self-reported distancing fell about 15% over five to six months in the international surveys while mask wearing rose, evidence high for the survey trend. Unknown: how much of the fall is fatigue and how much is the end of fear. Recommendation: give people a visible reason to continue.",
        severity: "warning",
        level: 2,
        requiresFlag: "lockdown-ordered",
        archiveId: "GP-06-02",
      },
      LOCKDOWN_LEGITIMACY.variants[0] as FollowUp,
      {
        id: "lockdown-long-tail",
        afterDays: 200,
        title: "The emergency is the government now",
        body: "Analyst assessment: two hundred days in, the order has outlived every benchmark that justified it. Adherence has settled into habit, and each renewal spends legitimacy the 1918 record and the pandemic-protest counts both suggest is never repaid, evidence medium. Recommendation: attach a sunset and a public review before the street attaches one for you.",
        severity: "warning",
        level: 1,
        requiresFlag: "lockdown-ordered",
        archiveId: "GP-06-03",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.4
  // (Cochrane 2023: mask promotion RR 0.95 for influenza-like illness, High for RCT
  // evidence; Bangladesh cluster RCT: 11.1% reduction in symptomatic seroprevalence,
  // 35.3% at ages 60+) and 05-civic-response.md (1918 mask backlash).
  {
    directiveId: "mask-up",
    flagId: "masks-mandated",
    label: "Masks mandated",
    duration: { kind: "days", days: 60 },
    followUps: [
      {
        id: "masks-adherence-check",
        afterDays: 10,
        title: "Mask adherence check",
        body: "Analyst assessment: the mandate's effect depends on adherence and mask quality. The 2023 Cochrane review found little or no difference from mask promotion in RCTs, with a risk ratio of 0.95 for influenza-like illness,, while the Bangladesh cluster trial found an 11% reduction in symptomatic seroprevalence with surgical masks and 35% at ages 60+, evidence high for the trials and medium for the mandate.",
        severity: "info",
        level: 2,
        requiresFlag: "masks-mandated",
        archiveId: "GP-05-04",
      },
      {
        id: "masks-fatigue",
        afterDays: 35,
        title: "Mask order is wearing thin",
        body: "Analyst assessment: 1918 San Francisco shows the political risk of a long mask order: an Anti-Mask League, mass defiance and no clear mortality advantage. Recommendation: tie the order to a visible trigger and say plainly what would end it.",
        severity: "warning",
        level: 2,
        requiresFlag: "masks-mandated",
        archiveId: "GP-06-03",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/01-existing-evidence.md section 6
  // (1933 US bank holiday: 9 days, High; SVB 2023 one-day run of $42B with 94% of
  // deposits uninsured, High) and 05-civic-response.md (trust is the scarce resource).
  {
    directiveId: "bank-holiday",
    flagId: "bank-holiday",
    label: "Bank holiday declared",
    duration: { kind: "days", days: 14 },
    followUps: [
      {
        id: "bank-holiday-cash-queues",
        afterDays: 3,
        title: "Cash queues at the branches",
        body: "Analyst assessment: with the banks shut, cash demand is concentrating on branches and ATMs. The 1933 US holiday ran nine days and reopened only once deposit guarantees were in place, evidence high for the historical record. Recommendation: prepare the guarantee now, not on the day the queues form.",
        severity: "warning",
        level: 1,
        requiresFlag: "bank-holiday",
        archiveId: "GP-01-02",
      },
      {
        id: "bank-holiday-guarantee",
        afterDays: 10,
        title: "Deposit guarantee decision",
        body: "Analyst assessment: uninsured deposits are the run's fuel. One 2023 bank lost $42B in a single day, with 94% of its deposits uninsured. A credible public guarantee is the documented circuit breaker; without one, reopening the banks restarts the run.",
        severity: "danger",
        level: 1,
        requiresFlag: "bank-holiday",
        actions: ["guarantee-deposits"],
        archiveId: "GP-01-02",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/04-mobility-travel.md sections 3 and
  // 5 (travel bans buy days to weeks: Wuhan air ban delayed spread 3-5 days; SARS
  // entry screening detected 0 cases among >35M arriving travellers) and
  // 05-civic-response.md (Toronto SARS: >15,000 quarantined, 27 mandatory orders,
  // 15.8% full compliance).
  {
    directiveId: "quarantine-arrivals",
    flagId: "arrivals-quarantined",
    label: "Arrivals quarantined",
    duration: { kind: "days", days: 30 },
    followUps: [
      {
        id: "arrivals-screening-yield",
        afterDays: 7,
        title: "Screening yield is near zero",
        body: "Analyst assessment: arrival quarantine buys days to weeks, not containment. In the 2003 SARS record, entry screening detected zero cases among more than 35 million arriving travellers, and Wuhan's air ban delayed spread by only 3-5 days, evidence high for the counts and medium for the effect.",
        severity: "info",
        level: 1,
        requiresFlag: "arrivals-quarantined",
        archiveId: "GP-02-04",
      },
      {
        id: "arrivals-compliance",
        afterDays: 25,
        title: "Quarantine compliance is partial",
        body: "Analyst assessment: Toronto quarantined more than 15,000 people during SARS and needed only 27 mandatory orders, but full compliance with every quarantine rule was 15.8%, evidence medium for self-report. Recommendation: food, income and supplies buy more compliance than enforcement does.",
        severity: "warning",
        level: 1,
        requiresFlag: "arrivals-quarantined",
        archiveId: "GP-02-04",
      },
    ],
  },
];

const FAMILIES: VariantFamily[] = [SCHOOLS_REOPENING, LOCKDOWN_LEGITIMACY];

const familyFor = (followUpId: string): VariantFamily | undefined =>
  FAMILIES.find((family) => family.variants.some((variant) => variant.id === followUpId));

/**
 * The branch a directive starts. With a run seed, optional follow-up families
 * are resolved with pickVariant so two runs on one preset diverge; without
 * one, the base variant of each family is returned.
 */
export function branchFor(directiveId: DirectiveId, seed?: number): BranchDef | undefined {
  const branch = BRANCHES.find((entry) => entry.directiveId === directiveId);
  if (!branch || seed === undefined) return branch;
  const followUps = branch.followUps.map((followUp) => {
    const family = familyFor(followUp.id);
    return family ? pickVariant(seed, family.key, family.variants) : followUp;
  });
  return { ...branch, followUps };
}
