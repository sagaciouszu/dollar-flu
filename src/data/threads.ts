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
      expects: { owner: "Department of Education", deadlineDays: 14 },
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
      expects: { owner: "Department of Education", deadlineDays: 14 },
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
      expects: { owner: "Mayor's office", deadlineDays: 10 },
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
      {
        id: "schools-running-alone",
        afterDays: 75,
        title: "The school order runs alone",
        body: "Analyst assessment: the closure has outlasted its term and no general lockdown covers it. The 1918 record supports school closure as one measure in a bundle, and a single measure leaks, evidence medium. Unknown: how much contact reduction the closure still holds and how much moved into the household. Recommendation: audit the gatherings that replaced the classroom and publish the count.",
        severity: "warning",
        level: 2,
        requiresFlag: "schools-closed",
        excludesFlag: "lockdown-ordered",
        archiveId: "GP-03-04",
      },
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
        actions: ["public-address"],
        expects: { owner: "Mayor's office", deadlineDays: 14 },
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
        excludesFlag: "vaccination-mandated",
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
        expects: { owner: "Department of Health", deadlineDays: 12 },
      },
      {
        id: "masks-lapse",
        afterDays: 65,
        title: "The mask order lapses",
        body: "Analyst assessment: the mandate expired with the outbreak still running. The 2023 Cochrane review found little or no difference from mask promotion in trials, and the Bangladesh trial found an 11% reduction in symptomatic seroprevalence with surgical masks, so the order's value depends on adherence and mask quality, evidence high for the trials and medium for the mandate. Recommendation: say what would bring the order back and who decides.",
        severity: "warning",
        level: 2,
        excludesFlag: "masks-mandated",
        archiveId: "GP-05-04",
        expects: { owner: "Department of Health", deadlineDays: 14 },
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
      {
        id: "bank-holiday-no-backstop",
        afterDays: 20,
        title: "The banks reopen without a backstop",
        body: "Analyst assessment: the holiday is over and no deposit guarantee was issued. In 1933 the US banks reopened only behind a federal guarantee, evidence high for the sequence, and a holiday without one returns the queues to the same doors. Recommendation: decide the guarantee before the first failed bank forces the decision.",
        severity: "danger",
        level: 1,
        excludesFlag: "deposits-guaranteed",
        archiveId: "GP-01-02",
        expects: { owner: "Treasury", deadlineDays: 7 },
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
      {
        id: "arrivals-alone",
        afterDays: 12,
        title: "The quarantine carries the border alone",
        body: "Analyst assessment: the ports stayed open, so arrival quarantine is the only filter at the border. Entry screening found zero cases among more than 35 million arriving travellers in the SARS record, and quarantine is the part with a measurable effect, evidence medium. Recommendation: staff the quarantine line before the airport line.",
        severity: "info",
        level: 1,
        requiresFlag: "arrivals-quarantined",
        excludesFlag: "borders-suspended",
        archiveId: "GP-02-04",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.5
  // (Ebola treatment-unit admission: 90% fewer secondary infections and about half
  // the mortality, Medium; quarantine models averted 44-96% of cases, Low) and
  // 05-civic-response.md section 3.1 (42.5% full self-isolation adherence across 37
  // UK surveys, Medium for self-report).
  {
    directiveId: "isolate-cases",
    flagId: "cases-isolated",
    label: "Cases isolated",
    duration: { kind: "days", days: 45 },
    followUps: [
      {
        id: "isolation-tracing-lag",
        afterDays: 7,
        title: "Isolation is outrunning the tracers",
        body: "Analyst assessment: isolation has the strongest real-world signal of any measure here. Ebola treatment-unit admission was associated with 90% fewer secondary infections and about half the mortality, evidence medium. The ward is only as good as the contact list feeding it. Recommendation: fund the tracers before the beds.",
        severity: "warning",
        level: 2,
        requiresFlag: "cases-isolated",
        actions: ["limit-gatherings"],
        archiveId: "GP-02-02",
      },
      {
        id: "isolation-household-gap",
        afterDays: 21,
        title: "The gap is at home",
        body: "Analyst assessment: full adherence to self-isolation was 42.5% across 37 UK surveys, evidence medium for self-report. The cases that leave the ward usually do so at the household door. Recommendation: supplies, income support and a separate room buy more isolation than another patrol.",
        severity: "warning",
        level: 2,
        requiresFlag: "cases-isolated",
        archiveId: "GP-02-02",
      },
      {
        id: "isolation-ward-overflow",
        afterDays: 35,
        title: "Isolation without the beds",
        body: "Analyst assessment: cases are isolated on paper while the ward runs at capacity. Ebola treatment-unit admission was associated with 90% fewer secondary infections and about half the mortality, evidence medium, and that effect needs a bed at the end of the diagnosis. Recommendation: stand up the surge beds or narrow the criteria and say so.",
        severity: "danger",
        level: 2,
        requiresFlag: "cases-isolated",
        excludesFlag: "beds-surged",
        archiveId: "GP-02-09",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/04-mobility-travel.md section 3.6
  // (domestic travel limits did not measurably delay spread between Canadian
  // provinces or Australian states, Medium) and 05-civic-response.md sections 1-3
  // (adherence decays; legitimacy is the resource restrictions spend).
  {
    directiveId: "ground-domestic-travel",
    flagId: "travel-grounded",
    label: "Domestic travel grounded",
    duration: { kind: "days", days: 30 },
    followUps: [
      {
        id: "ground-travel-exemptions",
        afterDays: 7,
        title: "Movement continues under the order",
        body: "Analyst assessment: the order prices domestic travel at 5% of normal, but freight, care and shift work keep moving, and every exemption is a contact. Domestic limits did not measurably delay spread between Canadian provinces or Australian states in 1918, evidence medium. Recommendation: publish the exemption list before the rumour writes one.",
        severity: "warning",
        level: 2,
        requiresFlag: "travel-grounded",
        archiveId: "GP-02-06",
      },
      {
        id: "ground-travel-redundant",
        afterDays: 14,
        title: "The order is buried under the lockdown",
        body: "Analyst assessment: with a hard lockdown in force, the travel order adds little to contact reduction and spends another slice of legitimacy. The median lockdown already loses 30% of its mobility effect within four weeks, evidence medium. Recommendation: retire the redundant order and keep the one people can still follow.",
        severity: "info",
        level: 2,
        excludesFlag: "lockdown-ordered",
        archiveId: "GP-06-03",
      },
      {
        id: "ground-travel-freight",
        afterDays: 21,
        title: "Freight does not read the order",
        body: "Analyst assessment: the order prices passenger travel and leaves freight alone, so the road carries the contact it was meant to remove. Domestic limits did not measurably delay spread between Canadian provinces or Australian states, evidence medium. Recommendation: publish what the order stops and retire the rest.",
        severity: "info",
        level: 2,
        requiresFlag: "travel-grounded",
        archiveId: "GP-02-06",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.9
  // (ICU demand at 75-100% of peak: adjusted hazard ratio for death 1.94,
  // 1.46-2.59, Medium; surge is a mortality lever, not an Rt lever).
  {
    directiveId: "surge-beds",
    flagId: "beds-surged",
    label: "Emergency beds stood up",
    duration: { kind: "days", days: 60 },
    followUps: [
      {
        id: "surge-icu-strain",
        afterDays: 10,
        title: "Capacity is a mortality lever",
        body: "Analyst assessment: ICU demand at 75-100% of peak was associated with an adjusted hazard ratio for death of 1.94, range 1.46-2.59, evidence medium. Beds buy survival, not transmission. Recommendation: staff the next surge before the wave, not during it.",
        severity: "info",
        level: 2,
        requiresFlag: "beds-surged",
        archiveId: "GP-02-05",
      },
      {
        id: "surge-staff-fatigue",
        afterDays: 30,
        title: "The staff are the shortage",
        body: "Analyst assessment: the order adds capacity on paper; the limiting resource is trained people, and they are already carrying the ward. Recommendation: rotate the roster and pay the overtime before the second wave, or the beds will be empty and the staff gone.",
        severity: "warning",
        level: 2,
        requiresFlag: "beds-surged",
        archiveId: "GP-02-02",
      },
      {
        id: "surge-beds-stand-down",
        afterDays: 70,
        title: "The surge stands down",
        body: "Analyst assessment: the extra beds closed and the wards are back to their own capacity. ICU demand at 75-100% of peak carried an adjusted hazard ratio for death of 1.94, range 1.46-2.59, evidence medium, so the surge paid for itself in the wave and now costs money in the quiet. Recommendation: keep a reserve open and return the rest to the wards.",
        severity: "info",
        level: 2,
        excludesFlag: "beds-surged",
        archiveId: "GP-02-05",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/04-mobility-travel.md sections 3 and
  // 5 (travel bans buy days to weeks; the Wuhan air ban delayed spread 3-5 days) and
  // 02-npi-effectiveness.md section 5.7 (2.91 days observational, Medium; all sources
  // agree restrictions delay rather than contain).
  {
    directiveId: "suspend-intl-travel",
    flagId: "borders-suspended",
    label: "International travel suspended",
    duration: { kind: "days", days: 30 },
    followUps: [
      {
        id: "borders-delay-not-containment",
        afterDays: 7,
        title: "The border buys days, not months",
        body: "Analyst assessment: travel restrictions delay rather than contain. The Wuhan quarantine bought 3-5 days in one model and 2.91 days in an observational analysis, evidence medium, while multi-model reviews range far wider. Recommendation: spend the days on testing and beds, not on reopening the argument.",
        severity: "info",
        level: 1,
        requiresFlag: "borders-suspended",
        archiveId: "GP-02-04",
      },
      {
        id: "borders-essential-cargo",
        afterDays: 18,
        title: "Cargo is backing up at the port",
        body: "Analyst assessment: sealing people in also slows the goods they need. The 1918 island quarantines bought months because they were strict and isolated, a condition New York does not have, evidence medium. Recommendation: separate people from freight at the checkpoint and keep the medical supply line open.",
        severity: "warning",
        level: 1,
        requiresFlag: "borders-suspended",
        archiveId: "GP-02-06",
      },
      {
        id: "borders-reopen",
        afterDays: 32,
        title: "The border reopens",
        body: "Analyst assessment: the suspension lapsed and the ports are open. The Wuhan air ban delayed spread by 3-5 days in one model and 2.91 days in an observational analysis, evidence medium, so the delay was spent while the order was in force. Recommendation: put the testing and the beds where the next arrivals land.",
        severity: "info",
        level: 1,
        excludesFlag: "borders-suspended",
        archiveId: "GP-02-04",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.2
  // (workplace closure: Rt reduction 18% for high-risk face-to-face businesses,
  // range -8 to 40%, and 27% for most non-essential businesses, range -3 to 49%,
  // Medium) and 05-civic-response.md sections 1-3 (adherence decays with strain).
  {
    directiveId: "close-workplaces",
    flagId: "workplaces-closed",
    label: "Workplaces closed",
    duration: { kind: "days", days: 60 },
    followUps: [
      {
        id: "workplaces-contact-shift",
        afterDays: 10,
        title: "Contacts moved, not vanished",
        body: "Analyst assessment: closing high-risk face-to-face workplaces cut Rt by 18%, range -8 to 40%, and most non-essential businesses by 27%, range -3 to 49%, evidence medium. What leaves the office often arrives at home. Recommendation: pair the closure with limits on the gathering that replaces it.",
        severity: "info",
        level: 2,
        requiresFlag: "workplaces-closed",
        archiveId: "GP-03-04",
      },
      {
        id: "workplaces-wage-strain",
        afterDays: 30,
        title: "Wages are the second epidemic",
        body: "Analyst assessment: the closure moves risk from the workplace to the household, and adherence decays with the strain of the measure itself, not only with time, evidence medium. Recommendation: decide now what reopening looks like and who is paid while it waits.",
        severity: "warning",
        level: 2,
        requiresFlag: "workplaces-closed",
        archiveId: "GP-06-02",
      },
      {
        id: "workplaces-reopening-race",
        afterDays: 45,
        title: "The workplace comes back first",
        body: "Analyst assessment: with no general lockdown in force, the workplace order is the main economic measure and the first one employers will contest. Workplace closure cut Rt by 18% for high-risk face-to-face businesses and 27% for most non-essential ones, evidence medium, and the wage strain decides how long that holds. Recommendation: set the reopening rule before the first employer writes one.",
        severity: "warning",
        level: 2,
        requiresFlag: "workplaces-closed",
        excludesFlag: "lockdown-ordered",
        archiveId: "GP-03-04",
        expects: { owner: "Mayor's office", deadlineDays: 14 },
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/01-existing-evidence.md section 6
  // (1933 US bank holiday ran nine days and reopened behind deposit guarantees,
  // High; uninsured deposits were 43% of domestic deposits at end-2022, High) and
  // 05-civic-response.md (trust is the scarce resource).
  {
    directiveId: "guarantee-deposits",
    flagId: "deposits-guaranteed",
    label: "Deposits guaranteed",
    duration: { kind: "days", days: 180 },
    followUps: [
      {
        id: "deposits-moral-hazard",
        afterDays: 14,
        title: "The guarantee cuts both ways",
        body: "Analyst assessment: deposit insurance is the documented circuit breaker for a run, and uninsured deposits were the fuel in 2023. A credible guarantee also asks the public to stop pricing bank risk. Recommendation: attach supervision to the promise and say so before the banks do.",
        severity: "info",
        level: 1,
        requiresFlag: "deposits-guaranteed",
        archiveId: "GP-01-02",
      },
      {
        id: "deposits-cash-returns",
        afterDays: 45,
        title: "Hoarded cash comes back",
        body: "Analyst assessment: once the guarantee is believed, cash returns to the banks and the payment system stops rationing. The 1933 holiday reopened only after the guarantee was in place, evidence high for the historical sequence. Recommendation: watch the queues, not the announcement.",
        severity: "success",
        level: 1,
        requiresFlag: "deposits-guaranteed",
        archiveId: "GP-01-02",
      },
      {
        id: "deposits-guarantee-lapse",
        afterDays: 190,
        title: "The guarantee reaches its term",
        body: "Analyst assessment: the guarantee reached its term. Deposit insurance stopped the run in 1933, and uninsured deposits were 43% of domestic deposits at the end of 2022, evidence high for both, so the question is what replaces it before the next run. Recommendation: renew with supervision attached or say publicly what is no longer covered.",
        severity: "warning",
        level: 1,
        excludesFlag: "deposits-guaranteed",
        archiveId: "GP-01-02",
        expects: { owner: "Treasury", deadlineDays: 21 },
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/05-civic-response.md section 3.2
  // (trust in government correlates with compliance at rz = 0.12, small but real,
  // High for the correlation) and section 1 (adherence decays; expectations outrun
  // capacity).
  {
    directiveId: "address-city-major",
    flagId: "city-addressed",
    label: "Nation addressed",
    duration: { kind: "days", days: 14 },
    followUps: [
      {
        id: "address-major-credibility",
        afterDays: 7,
        title: "The address meets the record",
        body: "Analyst assessment: reassurance restores trust only while it survives contact with the record. Trust in government correlated 0.12 with compliance across 67 studies, small but real, evidence high for the correlation. Recommendation: publish the numbers you cited and correct them yourself when they move.",
        severity: "info",
        level: 2,
        requiresFlag: "city-addressed",
        archiveId: "GP-06-05",
      },
      {
        id: "address-major-expectations",
        afterDays: 12,
        title: "The city heard a promise",
        body: "Analyst assessment: a prime-time address sets expectations faster than it sets capacity. When the next week is worse, the gap is charged to the desk. Recommendation: pair every reassurance with a visible, funded action.",
        severity: "warning",
        level: 2,
        requiresFlag: "city-addressed",
        archiveId: "GP-06-08",
      },
      {
        id: "address-major-second-podium",
        afterDays: 10,
        title: "Two podiums, one message",
        body: "Analyst assessment: the health desk addressed the city this week and the mayor's office is about to. Trust in government correlated 0.12 with compliance across 67 studies, evidence high for the correlation, and a second address that repeats the first wastes both. Recommendation: split the message, numbers at one podium and the order at the other.",
        severity: "info",
        level: 2,
        requiresFlag: "city-addressed",
        excludesFlag: "public-reassured",
        archiveId: "GP-06-05",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/05-civic-response.md sections 1 and
  // 3.5 (England and Wales issued 115,203 fixed penalty notices by May 2021, High
  // for counts; BAME people fined at 1.6-2.8 times the white rate, High for the raw
  // disparity; at least 15-18 police killings in Kenya's first curfew month,
  // Medium for rights-commission counts).
  {
    directiveId: "deploy-guard",
    flagId: "guard-deployed",
    label: "National Guard deployed",
    duration: { kind: "days", days: 90 },
    followUps: [
      {
        id: "guard-legitimacy-cost",
        afterDays: 10,
        title: "Order holds, trust does not",
        body: "Analyst assessment: troops suppress unrest in the short run and spend legitimacy in the long run. England and Wales issued 115,203 fixed penalty notices by May 2021, and the fines fell unequally: BAME people at 1.6-2.8 times the white rate, evidence high for the counts. Recommendation: publish the rules the Guard is enforcing and who audits them.",
        severity: "warning",
        level: 1,
        requiresFlag: "guard-deployed",
        archiveId: "GP-03-06",
      },
      {
        id: "guard-checkpoint-incident",
        afterDays: 30,
        title: "An incident at the checkpoint",
        body: "Analyst assessment: the record of coercive enforcement is not a rounding error. In the first month of Kenya's curfew, at least 15-18 people were killed by police, rights-commission counts, evidence medium. Recommendation: investigate every use of force now, while the ledger is still honest.",
        severity: "danger",
        level: 1,
        requiresFlag: "guard-deployed",
        archiveId: "GP-06-04",
      },
      {
        id: "guard-no-curfew",
        afterDays: 20,
        title: "The Guard without a curfew",
        body: "Analyst assessment: the Guard is on the street and no curfew gives it a rule to enforce. England and Wales issued 115,203 fixed penalty notices by May 2021, and the fines fell unequally, BAME people at 1.6-2.8 times the white rate, evidence high for the counts. Recommendation: publish the rules of engagement or stand the patrol down.",
        severity: "warning",
        level: 1,
        requiresFlag: "guard-deployed",
        excludesFlag: "curfew-imposed",
        archiveId: "GP-03-06",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/04-mobility-travel.md section 3
  // (curfews are a narrow slice of mobility reduction) and 05-civic-response.md
  // sections 1-3 (Netherlands curfew riots: more than 180 arrests in January 2021,
  // High for the count; enforcement falls unequally).
  {
    directiveId: "impose-curfew",
    flagId: "curfew-imposed",
    label: "Curfew imposed",
    duration: { kind: "days", days: 30 },
    followUps: [
      {
        id: "curfew-adherence-decay",
        afterDays: 14,
        title: "The curfew is losing its edge",
        body: "Analyst assessment: a night curfew is a narrow cut, 8% of contacts at first and fading toward 3%. The Netherlands curfew riots drew more than 180 arrests in January 2021, evidence high for the count. Recommendation: keep the measure short and the reason visible.",
        severity: "warning",
        level: 2,
        requiresFlag: "curfew-imposed",
        archiveId: "GP-06-04",
      },
      {
        id: "curfew-enforcement-inequality",
        afterDays: 25,
        title: "Who is stopped matters",
        body: "Analyst assessment: a curfew is enforced at the street, and the street is not even. The documented disparity in fines is high for the raw counts and low for whether it is discrimination, but either way it costs legitimacy. Recommendation: audit stops by borough and publish the audit.",
        severity: "warning",
        level: 1,
        requiresFlag: "curfew-imposed",
        actions: ["public-address"],
        archiveId: "GP-06-03",
      },
      {
        id: "curfew-lapse",
        afterDays: 35,
        title: "The curfew ends quietly",
        body: "Analyst assessment: the curfew lapsed and the night returns to the street. It was a narrow cut, 8% of contacts at first and fading toward 3%, and the Netherlands riots drew more than 180 arrests in January 2021, evidence high for the count. Recommendation: publish what the curfew bought and what replaces it at night.",
        severity: "info",
        level: 2,
        excludesFlag: "curfew-imposed",
        archiveId: "GP-06-04",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/05-civic-response.md sections 1-3
  // (misinformation correlates -0.31 with vaccination attitudes, Medium; clear
  // communication mattered more than the threat of enforcement in Toronto SARS).
  {
    directiveId: "public-address",
    flagId: "public-reassured",
    label: "City addressed",
    duration: { kind: "days", days: 14 },
    followUps: [
      {
        id: "public-address-rumour-gap",
        afterDays: 5,
        title: "Silence is filled quickly",
        body: "Analyst assessment: rumour spreads where the official account is late, and misinformation correlated -0.31 with vaccination attitudes, evidence medium. A direct address buys trust only if it answers the question people are actually asking. Recommendation: take the call-ins before writing the next one.",
        severity: "info",
        level: 2,
        requiresFlag: "public-reassured",
        archiveId: "GP-06-06",
      },
      {
        id: "public-address-overexposure",
        afterDays: 10,
        title: "The desk is becoming the story",
        body: "Analyst assessment: reassurance has diminishing returns. Repeated addresses without new facts train the public to read the tone instead of the record. Recommendation: save the next one for a real change in the response.",
        severity: "warning",
        level: 2,
        requiresFlag: "public-reassured",
        archiveId: "GP-06-05",
        actions: ["address-city-major"],
      },
      {
        id: "public-address-mayor-first",
        afterDays: 8,
        title: "The mayor has the podium",
        body: "Analyst assessment: the mayor's office addressed the city first and the health desk is repeating it. Trust in public health correlated 0.18 with vaccination while government trust did not, evidence high for the correlation, so the second address should carry the medical detail the first could not. Recommendation: answer the question the first address opened and skip the summary.",
        severity: "info",
        level: 2,
        requiresFlag: "public-reassured",
        excludesFlag: "city-addressed",
        archiveId: "GP-06-06",
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.8
  // (vaccines are the only measure with RCT-grade effects across pandemics) and
  // 05-civic-response.md sections 1 and 3.6 (27% hesitant and 15% "definitely not" in
  // December 2020, High; trust in public health correlated 0.18 with vaccination).
  {
    directiveId: "order-mandatory-vax",
    flagId: "vaccination-mandated",
    label: "Inoculation mandated",
    duration: { kind: "days", days: 120 },
    followUps: [
      {
        id: "mandate-hesitancy",
        afterDays: 14,
        title: "The mandate meets hesitancy",
        body: "Analyst assessment: in December 2020, 27% of US adults were vaccine hesitant and 15% said definitely not, evidence high for stated intent. A mandate converts intent into a confrontation. Recommendation: make the vaccine easy to reach before making it hard to refuse.",
        severity: "warning",
        level: 2,
        requiresFlag: "vaccination-mandated",
        archiveId: "GP-05-09",
      },
      {
        id: "mandate-long-tail",
        afterDays: 60,
        title: "Compulsion has a long tail",
        body: "Analyst assessment: mandatory vaccination is the most restrictive order on the board and the hardest to withdraw. Trust in public health correlated 0.18 with vaccination while government trust did not, evidence high for the correlation. Recommendation: keep the exemption process visible and the exit condition explicit.",
        severity: "warning",
        level: 1,
        requiresFlag: "vaccination-mandated",
        archiveId: "GP-05-05",
      },
      {
        id: "mandate-lapse",
        afterDays: 130,
        title: "The mandate reaches its term",
        body: "Analyst assessment: the mandate expired with the campaign unfinished. In December 2020, 27% of US adults were vaccine hesitant and 15% said definitely not, evidence high for stated intent, and a mandate that ends without a public exemption record hands the argument to the next mandate. Recommendation: publish coverage by borough and the exemption count before deciding a renewal.",
        severity: "warning",
        level: 2,
        excludesFlag: "vaccination-mandated",
        archiveId: "GP-05-11",
        expects: { owner: "Department of Health", deadlineDays: 21 },
      },
    ],
  },
  // Provenance: docs/research/pandemic-measures/02-npi-effectiveness.md section 5.3
  // (gathering limits: Rt reduction 23% at 1,000 people and 34% at 100, range 12-52%,
  // Medium) and 05-civic-response.md section 3.1 (full compliance is a minority even
  // at the start).
  {
    directiveId: "limit-gatherings",
    flagId: "gatherings-limited",
    label: "Gatherings limited",
    duration: { kind: "days", days: 45 },
    followUps: [
      {
        id: "gatherings-under-10",
        afterDays: 10,
        title: "The cap moves the room",
        body: "Analyst assessment: limiting gatherings to 10 people or fewer cut Rt by 42%, range 17-60%, and a cap of 100 by 34%, evidence medium. The measure works where the cap is enforceable and the venue list is short. Recommendation: publish the cap and the exception list together.",
        severity: "info",
        level: 2,
        requiresFlag: "gatherings-limited",
        archiveId: "GP-06-03",
      },
      {
        id: "gatherings-private-spread",
        afterDays: 21,
        title: "The party moved indoors",
        body: "Analyst assessment: a cap on public gatherings shifts contact into private ones, which no order can see. Full compliance with every rule was a minority even at the start, evidence medium. Recommendation: pair the limit with testing and a place people can safely meet.",
        severity: "warning",
        level: 2,
        requiresFlag: "gatherings-limited",
        archiveId: "GP-06-02",
      },
      {
        id: "gatherings-lapse",
        afterDays: 50,
        title: "The cap lifts",
        body: "Analyst assessment: the gathering cap lapsed while contacts are still climbing. Limiting gatherings to 10 people or fewer cut Rt by 42%, range 17-60%, and a cap of 100 by 34%, evidence medium, so the first week back shows what the cap was holding. Recommendation: watch the indoor venues for seven days and keep the testing site open.",
        severity: "warning",
        level: 2,
        excludesFlag: "gatherings-limited",
        archiveId: "GP-06-03",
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
