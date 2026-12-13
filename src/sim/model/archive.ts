/**
 * Chaptered lore archive: six chapters, provenance-tagged entries in the three
 * Dollar Flu registers (ISAC machine voice, SHD analyst voice, human document).
 * Canon claims are drawn from docs/research/pandemic-measures/00-green-poison.md,
 * which itself tags lore-book / in-game claims against wiki compilations; the
 * .research/ canon files (division-lore-timeline.md, isac-voice.md) are present
 * in this worktree and corroborate the timeline and voice used here. Entry
 * sources cite the dossier by section. Wiki-only claims are tagged "wiki",
 * extrapolations "inference".
 * No entry resolves the conspiracy.
 */

export type ChapterId =
  | "01-bank-notes"
  | "02-seal"
  | "03-dark-zone"
  | "04-collapse"
  | "05-response"
  | "06-aftermath";

export interface Chapter {
  id: ChapterId;
  order: number;
  title: string;
  summary: string;
}

export type ArchiveProvenance = "canon" | "wiki" | "inference" | "research" | "placeholder";

export type ArchiveRegister = "isac" | "analyst" | "human";

export type ArchiveSubjectKind = "agency" | "faction" | "person" | "strain" | "place";

export interface ArchiveSubject {
  kind: ArchiveSubjectKind;
  id: string;
}

export interface ArchiveUnlocks {
  eventIds?: string[];
  measureKinds?: string[];
  presetIds?: string[];
}

export interface ArchiveEntry {
  /** GP-<chapter number>-<entry number>, e.g. GP-01-02. */
  id: string;
  chapter: ChapterId;
  title: string;
  /** 60-160 words, written in exactly one register. */
  body: string;
  register: ArchiveRegister;
  provenance: ArchiveProvenance;
  sources: string[];
  subject: ArchiveSubject;
  unlocks: ArchiveUnlocks;
  related?: string[];
  /**
   * In-universe timeline position for the archive's chronology sort, only
   * assigned where chronology differs from chapter order. Entries without it
   * fall back to registry order.
   */
  timelineOrder?: number;
}

export const CHAPTERS: Chapter[] = [
  {
    id: "01-bank-notes",
    order: 1,
    title: "Bank Notes",
    summary:
      "Black Friday, contaminated currency, and the engineered virus carried through Manhattan retail before anyone had a name for it.",
  },
  {
    id: "02-seal",
    order: 2,
    title: "The Seal",
    summary:
      "A seven-day incubation exports cases worldwide while New York is barricaded, its hospitals overwhelmed and its perimeter closed.",
  },
  {
    id: "03-dark-zone",
    order: 3,
    title: "The Dark Zone",
    summary:
      "Directive 51, a rolling blackout and the JTF withdrawal that leaves Midtown a sealed sick zone policed at its edges.",
  },
  {
    id: "04-collapse",
    order: 4,
    title: "Collapse",
    summary:
      "Death counts outrun every ledger, declarations arrive late, and command continuity becomes an open question.",
  },
  {
    id: "05-response",
    order: 5,
    title: "Response",
    summary:
      "The stockpile vaccine fails against the chimera; researchers chase a broad-spectrum antiviral while production races production lines.",
  },
  {
    id: "06-aftermath",
    order: 6,
    title: "Aftermath",
    summary:
      "Transmission falters without explanation, legitimacy frays, and the long war continues with the central questions still open.",
  },
];

const DOSSIER = "docs/research/pandemic-measures/00-green-poison.md";

export const ARCHIVE_ENTRIES: ArchiveEntry[] = [
  {
    id: "GP-01-01",
    chapter: "01-bank-notes",
    title: "Cluster pattern confirmed",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["index-cluster"] },
    related: ["GP-01-02", "GP-01-03"],
    sources: [
      DOSSIER + " section 1 (lore book p.11: banknote vector, seven-day incubation)",
      DOSSIER + " section 3 (contaminated currency as definitive method)",
    ],
    body: "Analyst assessment. Cluster pattern confirmed. Three severe cases. Two hospitals. Forty-eight hours. Common contact: none detected. Shared address: none detected. Shared flight: none detected. Environmental exposure: unresolved. Movement traces retained. Cash handling recorded at all three sites. Significance: undetermined. Pattern matches no listed pathogen. Action: expand trace. Hold public announcement. Vector identification pending. Monitoring continues. Alerts remain active until pattern resolves or evidence contradicts. No further instruction issued.",
  },
  {
    id: "GP-01-02",
    chapter: "01-bank-notes",
    title: "Cash processing facility, fragment",
    register: "human",
    provenance: "canon",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: {
      eventIds: [
        "cash-traceback",
        "bank-run",
        "cash-hoarding",
        "cash-pressure-hoarding",
        "cash-pressure-run",
        "cash-pressure-eased",
        "atm-shortage",
        "bank-failure",
        "deposit-guarantee",
        "banker-memo",
      ],
    },
    related: ["GP-01-01", "GP-01-03"],
    sources: [
      DOSSIER + " section 1 (lore book p.11: banknotes coated with the virus, Manhattan retail)",
      DOSSIER + " section 3 (packed Black Friday crowds amplified initial spread)",
    ],
    body: "ECHO fragment, cash-processing floor, Manhattan. Shutter noise, trays, a metro card still warm from someone's pocket. \"I keep thinking about the twenties. Not the bills themselves, the hands. Every bill that passed a till on Friday passed through this building by Monday, and nobody bagged them, nobody wore gloves, because who bags money? The testing crew came in suits like astronauts and still the queue outside the cafeteria was shoulder to shoulder. If the epidemiologists are right about the notes, then this room was the outbreak's waiting room, and we were all just staff.\"",
  },
  {
    id: "GP-01-03",
    chapter: "01-bank-notes",
    title: "Analyst assessment: the chimera",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["orthopox-id"] },
    related: ["GP-01-01", "GP-02-01"],
    sources: [
      DOSSIER +
        " section 2 (lore book p.11; Virus Reports #1-2: smallpox-based chimera, infectious while developing)",
      DOSSIER + " section 5 (Amherst stated goal: 90% mortality)",
    ],
    body: "Analyst assessment: the sequenced agent is a smallpox-based chimera carrying material from roughly a half-dozen other pathogens, evidence high. Amherst's stated design target was a 90% mortality rate, with the genome digitised and iterated in virtual space before synthesis. Two findings matter operationally. First, incubation was accelerated to seven days and the virus is assessed as infectious while still developing, unlike natural smallpox. Second, rapid genetic drift makes antibody recognition and drug targeting unreliable. Unknown: the exact passage list and the release quantity. Confidence: moderate on design intent, low on exposure scale.",
  },
  {
    id: "GP-01-04",
    chapter: "01-bank-notes",
    title: "Triage note, Mount Sinai",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["intake-note"] },
    related: ["GP-01-01", "GP-02-02"],
    sources: [
      DOSSIER +
        " section 4 (canon: symptoms emerged across NYC 1-5 December; hospitals overwhelmed)",
      DOSSIER + " section 1 (canon: seven-day incubation, banknote vector)",
    ],
    body: 'Intake note, Mount Sinai emergency department, first week of December, unsigned, hand-written on the triage sheet. "Three in one shift. Fever, rash, bleeding at the gums. One bank teller, one delivery driver, one student. They do not know each other. I asked twice. The resident wanted them in the waiting room and I said no. I have worked here eleven years and never argued with a resident. The rash does not blanch. I wrote that down before I wrote anything else." The bottom of the page is torn away. A second hand has added one word in the margin: "Isolate."',
  },
  {
    id: "GP-02-01",
    chapter: "02-seal",
    title: "Analyst assessment: exported cases",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: {
      eventIds: [
        "us-first-cases",
        "pandemic-first-export",
        "exported-case",
        "world-active-5k",
        "world-active-50k",
        "us-active-500",
        "us-active-5k",
      ],
    },
    related: ["GP-01-03", "GP-02-03"],
    sources: [
      DOSSIER +
        " section 1 (seven-day incubation; shoppers and travellers carried it from ground zero)",
      DOSSIER +
        " section 3 (wiki characterisation: pre-quarantine travel seeding is inference-grade)",
    ],
    body: "Analyst assessment: confirmation outside New York is consistent with a seven-day incubation, not with a second origin. Travellers shed or carry the virus before symptoms force them home, so each export looks sudden and local only in hindsight. Evidence moderate: the incubation figure is canon, the export mechanism is reconstructed from travel patterns. Unknown whether border measures at this stage reduce seeding or merely delay its paperwork. Recommendation: treat every confirmed export as the visible tip of an incubation cohort roughly one week deep, and resource tracing accordingly.",
  },
  {
    id: "GP-02-02",
    chapter: "02-seal",
    title: "Ward diary, first week of December",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "er-surge",
        "er-first-surge",
        "first-measure",
        "schools-closed",
        "nyc-hospitals-full",
        "hospital-corridor",
        "oxygen-count",
        "nyc-active-100",
      ],
    },
    related: ["GP-02-01", "GP-02-03"],
    sources: [
      DOSSIER +
        " section 4 (canon: symptoms emerged across NYC 1-5 December; hospitals overwhelmed within days)",
      DOSSIER + " section 4 (wiki clinical staging; diary voice is extrapolated texture)",
    ],
    body: 'Diary page, undated, attributed to a borough hospital nurse, first week of December. "Day one it was fever and a rash that would not blanch. By day three they could not lift their heads. The doctors stopped saying the word they came in with. Influenza. It is not influenza when the ward smells like a pennies drawer. We ran out of clean linen on Tuesday and nobody apologised, we just stopped folding sheets. I tell the families the same sentence now. We are doing everything. It still sounds like a lie in my own mouth."',
  },
  {
    id: "GP-02-03",
    chapter: "02-seal",
    title: "Perimeter status",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["nyc-emergency", "airports-closed", "subway-cut"] },
    related: ["GP-02-01", "GP-03-01"],
    sources: [
      DOSSIER + " section 3 (bridges and tunnels barricaded, airspace closed, waterways blockaded)",
      DOSSIER + " section 6 (National Guard locked down NYC)",
    ],
    body: "Analyst assessment. Perimeter status: sealed. Bridges barricaded. Tunnels closed. Airspace closed. Waterways blockaded. Transit suspended. Shelter instruction in effect. Contact tracing capacity exceeded. Hospital capacity exceeded. Quarantine zones designated. Five boroughs affected. Enforcement positions occupied. Supply corridors: restricted. Medical corridors: restricted. Message traffic to sealed zone: intermittent. Identity confirmation unavailable for unregistered personnel. Perimeter integrity: maintained. Internal conditions: deteriorating. No transit authority contact. Awaiting updated instruction. Monitoring continues without interruption.",
  },
  {
    id: "GP-02-04",
    chapter: "02-seal",
    timelineOrder: 22,
    title: "Perimeter reopening notice",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "place", id: "airports" },
    unlocks: { eventIds: ["travel-rebound"] },
    related: ["GP-02-03", "GP-02-01"],
    sources: [
      DOSSIER + " section 4 (seven-day incubation; travellers exported cases before symptoms)",
      DOSSIER + " section 1 (pre-quarantine travel established the exported pattern)",
    ],
    body: "Analyst assessment. Travel measure expired. Route capacity restoring. Bookings rising. Border screening capacity not restored. Arrival testing discontinued. Quarantine staffing reassigned. Active cases declining globally. Decline assessed as genuine. Importation risk reassessed as elevated. Reopening sequence outpacing surveillance sequence. Exporting regions remain infectious. Receiving regions remain susceptible in part. Every restored route is a corridor. Corridor volume precedes case detection by incubation interval. Instruction: retain arrival monitoring. Retain genomic sampling. Do not certify border status from booking data. Mobility is not immunity. Monitoring continues.",
  },
  {
    id: "GP-03-01",
    chapter: "03-dark-zone",
    title: "Analyst assessment: Directive 51",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["us-emergency", "shd-activated"] },
    related: ["GP-02-03", "GP-03-02"],
    sources: [
      DOSSIER +
        " section 6 (President Waller ordered the city sealed; later martial law and Directive 51 activated the SHD)",
      DOSSIER + " section 7 (Waller entry, lore book p.11)",
    ],
    body: "Analyst assessment: activation of the Strategic Homeland Division under Directive 51 followed martial law and the sealing of New York; evidence high. The JTF merged surviving police, fire, Guard, military and CERA elements under one command, which reads as unity but was mostly consolidation of whoever remained. Unknown: the exact decision sequence inside the executive, and whether the sleeper-agent activation was contingency executed as written or improvised under fire. Relevance: SHD authority descends from that order, and every later legitimacy dispute traces back to how thin the paperwork was.",
  },
  {
    id: "GP-03-05",
    chapter: "03-dark-zone",
    title: "Watch desk: the dormant directive",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["intro-briefing"] },
    related: ["GP-03-01", "GP-03-04"],
    sources: [
      "NSPD-51 / Directive 51, continuity of government policy (public record)",
      DOSSIER + " section 6 (SHD activated under Directive 51 after martial law)",
    ],
    body: "Analyst assessment: the Strategic Homeland Division exists in law before it exists in the field. Directive 51 gives it a continuity mission, not a police power; its agents are activated when the ordinary chain of command cannot answer. Until then the network is a watch desk: sensors, archives and analysts with no authority to act. Evidence for the desk's routine operations is inference from the division's own records; the legal text is real-world public record. Unknown: how many watch officers served before activation. Relevance: the first days of this archive are the desk, not the response, and the response inherits everything the desk chose to record.",
  },
  {
    id: "GP-03-02",
    chapter: "03-dark-zone",
    title: "Midtown power status",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "place", id: "dark-zone" },
    unlocks: { eventIds: ["unrest"] },
    related: ["GP-03-01", "GP-03-03"],
    sources: [
      DOSSIER +
        " section 6 (rolling blackout; JTF forced withdrawal to James Farley Post Office; sick zone became Dark Zone)",
    ],
    body: "Analyst assessment. Midtown power disrupted. Grid segment isolated. Rolling blackout in progress. Main terminal offline. JTF positions withdrawn. Perimeter now held at James Farley Post Office. Sick zone designation superseded. Dark Zone status: effective. Respirator requirement: level four filter. Contaminated area entry unrestricted. Law enforcement presence: absent. Medical presence: absent. Communications relay: degraded. Proximity coverage only. Human remains detected: multiple. Identification unavailable. Extraction routes unconfirmed. Risk assessment: extreme. No friendly units inside perimeter. Monitoring continues from exterior positions only.",
  },
  {
    id: "GP-03-03",
    chapter: "03-dark-zone",
    title: "CERA situation fragment: the burnings",
    register: "human",
    provenance: "wiki",
    subject: { kind: "faction", id: "cleaners" },
    unlocks: { eventIds: ["guard-deployed", "occupied-city"] },
    related: ["GP-03-02", "GP-02-02"],
    sources: [
      DOSSIER +
        " section 6 (wiki: Cleaners led by Joe Ferro burned infected people and contaminated areas)",
      DOSSIER + " section 6 (canon: CERA field clinics and mass treatment facility)",
    ],
    body: 'CERA field memo, Farley consolidation period. "Personnel are reminded that unauthorised burning of structures and persons by unaffiliated groups identifying as Cleaners is not a sanitation measure and will be treated as arson where jurisdiction remains. Reports indicate infected individuals and contaminated sites have been burned on the stated belief that the sick are already dead. CERA clinics will continue regardless. Fuel requisitions are to be denied. Witness statements, however fragmented, should be forwarded. The agency does not adjudicate theology. It adjudicates exposure."',
  },
  {
    id: "GP-04-01",
    chapter: "04-collapse",
    title: "Analyst assessment: death counts",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "us-100k-deaths",
        "us-1m-deaths",
        "us-hospitals-full",
        "pandemic-1m-deaths",
        "pandemic-10m-deaths",
        "world-active-1m",
        "world-active-10m",
        "us-active-50k",
        "us-active-250k",
        "us-active-1m",
        "nyc-active-100k",
        "world-deaths-100",
        "world-deaths-1k",
        "world-deaths-10k",
        "world-deaths-100k",
        "us-deaths-1k",
        "us-deaths-10k",
        "us-deaths-250k",
        "us-hospital-load-300",
      ],
    },
    related: ["GP-04-02", "GP-04-03", "GP-04-05"],
    sources: [
      DOSSIER +
        " section 4 (lore book: more than 200,000 Manhattan deaths by New Year; 100,000 figure medium confidence)",
      DOSSIER + " section 5 (80-90% intended mortality band)",
    ],
    body: "Analyst assessment: the mortality ledger is the least reliable document in this archive, and still the most damning. The lore record places Manhattan deaths above 200,000 by New Year, with the 100,000 crossing reported around mid-December. Against an intended mortality band of 80-90%, these figures are consistent with near-total infection in the densest boroughs, not with a contained surge. Unknown: rural counts, unregistered deaths, and any figure produced by an agency with a reason to round. State the model plainly. The counts lag the dying by weeks, so every threshold in this archive was crossed before it was announced.",
  },
  {
    id: "GP-04-02",
    chapter: "04-collapse",
    title: "Pirate radio fragment",
    register: "human",
    provenance: "wiki",
    subject: { kind: "person", id: "rick-valassi" },
    unlocks: { eventIds: ["pandemic-declared", "radio-call-in"] },
    related: ["GP-04-01", "GP-04-03"],
    sources: [
      DOSSIER +
        " section 4 (wiki, from New York Collapse: Valassi broadcast, 20 December, over 5,000,000 US deaths claimed)",
    ],
    body: 'Radio transcript fragment, pirate broadcast, late December, speaker identified in the source narrative as Rick Valassi. "Count it with me, because nobody in an office will. Five million dead in America. Ten times that worldwide, and I am being polite. You want a differential? The differential is whichever friend of yours still answers the phone. They will tell you the numbers are unverified. Unverified means nobody got there to count the body. The fog of war is just fog when the war is a virus and the only honest instrument left is a man shouting into a transmitter at midnight."',
  },
  {
    id: "GP-04-03",
    chapter: "04-collapse",
    title: "Pandemic classification",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "agency", id: "who" },
    unlocks: { eventIds: ["pandemic-pheic", "world-active-250k"] },
    related: ["GP-04-01", "GP-04-02"],
    sources: [
      DOSSIER + " section 1 (lore book p.11: WHO declared it a pandemic on about 11-14 December)",
    ],
    body: "Analyst assessment. Classification updated. Pandemic confirmed. Sustained transmission: multiple continents. International spread recorded. Emergency committee action completed. Declaration window: mid-December per official record. Regional outbreaks no longer independent. Allocation authority contested. Reporting channels saturated. Revised modelling required. Border measures assessed as historical. No containment perimeter recognised. Global coordination body notified. Member-state compliance: variable. Data quality: degraded. Mortality estimates superseded repeatedly. Public instruction unchanged. Medical instruction unchanged. Classification does not alter exposure. Monitoring continues. Further updates issued on confirmation only.",
  },
  {
    id: "GP-05-01",
    chapter: "05-response",
    title: "Analyst assessment: the antiviral path",
    register: "analyst",
    provenance: "wiki",
    subject: { kind: "person", id: "jessica-kandel" },
    unlocks: { eventIds: ["mass-vax", "pandemic-global-vaccine", "inoculation-mandate"] },
    related: ["GP-05-02", "GP-05-03"],
    sources: [
      DOSSIER +
        " section 6 (wiki: Kandel research; Broad-Spectrum Antiviral developed at Ann Arbor; first inoculations to Washington)",
      DOSSIER + " section 6 (wiki: BSAVs vaulted under the White House; recovered at Tidal Basin)",
    ],
    body: "Analyst assessment: the credible countermeasure line runs through Dr. Jessica Kandel, whose vaccine research on NYC samples fed a broad-spectrum antiviral developed at Ann Arbor. Evidence is wiki-grade, repeated across compilations but never primary, so treat the chain as probable rather than confirmed. One widely repeated sequence is coherent and unverifiable from this desk: first doses to Washington as a continuity-of-government measure, stocks vaulted under the White House, recovery after the Tidal Basin action. Unknown: production yield, and who authorised the vaulting. Do not brief this as settled fact to anyone who can act on it.",
  },
  {
    id: "GP-05-02",
    chapter: "05-response",
    title: "Stockpile efficacy log",
    register: "analyst",
    provenance: "canon",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["vaccine-release", "ring-vax", "vaccine-protects"] },
    related: ["GP-05-01", "GP-01-03"],
    sources: [
      DOSSIER +
        " section 6 (lore book p.11: CERA mass vaccination with existing smallpox stockpiles did not work)",
      DOSSIER + " section 2 (existing smallpox vaccines ineffective against Variola chimera)",
    ],
    body: "Analyst assessment. Stockpile release authorised. Distribution commenced. Administration recorded nationwide. Efficacy assessment: none detected. Antibody recognition: failed. Variant drift: continuous. Breakthrough cases confirmed in vaccinated cohorts. Ring protocol suspended pending review. Mass campaign outcome: no measurable effect. Existing smallpox vaccine: ineffective against chimera strain. New vaccine candidate: early testing only. Public messaging discrepancy noted. Adverse event reporting: active. Doses administered total continues to rise. Protection total does not. Instruction: do not repeat campaign unchanged. Revised countermeasure required. Monitoring continues.",
  },
  {
    id: "GP-05-03",
    chapter: "05-response",
    title: "Perfusion bioreactor fragment",
    register: "human",
    provenance: "wiki",
    subject: { kind: "place", id: "pentagon" },
    unlocks: { eventIds: ["global-vaccine-race", "vaccine-sites", "vaccine-production-ramp"] },
    related: ["GP-05-01", "GP-05-02"],
    sources: [
      DOSSIER +
        " section 6 (wiki: mass production needed a perfusion bioreactor, recovered from the Pentagon)",
    ],
    body: "Fragment, unattributed, logistics chatter transcribed from a facilities log. \"Everyone keeps saying 'the cure exists' like that sentence waters itself. A cure in a vial is a rumour. A cure in a bioreactor is a schedule, and the schedule needs a perfusion unit we pulled out of the Pentagon while somebody else was shooting at the loading dock. Miss the seals on reassembly and you grow expensive soup. Miss the cold chain and you grow nothing at all. So yes, the antiviral exists. It exists exactly as far as the next truck that does not break down, and not one mile further.\"",
  },
  {
    id: "GP-05-04",
    chapter: "05-response",
    title: "Analyst assessment: the rumour wave",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: { eventIds: ["misinformation-wave", "rumour-chain", "ph-trust-low-30"] },
    related: ["GP-05-02", "GP-05-01"],
    sources: [
      DOSSIER + " section 6 (mass vaccination conducted under contested public messaging)",
      DOSSIER +
        " section 2 (efficacy claims for the stockpile vaccine did not survive contact with data)",
    ],
    body: "Analyst assessment: a rumour wave is moving through the same networks that carry vaccination instructions, and it is travelling faster than the corrections. The claims are recycled adverse-event anecdotes and forged efficacy figures; evidence for the wave's volume is high, evidence for any single claim is low. Effect observed: attendance at mass sites falls, queues shorten for the wrong reason, and public-health trust drops faster than compliance can be rebuilt. Unknown: whether the wave is organised or emergent. Recommendation: answer with site-level data, not national reassurance, and expect adherence to stay depressed for weeks after the rumour peaks.",
  },
  {
    id: "GP-05-05",
    chapter: "05-response",
    title: "Campaign pause notice",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["vaccine-safety-shock"] },
    related: ["GP-05-02", "GP-05-04"],
    sources: [
      DOSSIER +
        " section 6 (CERA mass vaccination with existing stockpiles; adverse-event reporting active)",
      DOSSIER + " section 2 (existing smallpox vaccines ineffective against the chimera strain)",
    ],
    body: "Analyst assessment. Severe adverse events reported following vaccination. Causality under review. Confidence in public-health authorities declining. Mass campaign paused for fourteen days. Sites stood down. Doses retained in cold chain. Existing appointments cancelled pending review. Instruction: do not resume campaign unchanged. Revised eligibility and monitoring required before reissue. Public messaging discrepancy noted. Adverse event reporting continues. Campaign outcome suspended, not concluded. Protection total frozen at current level. Any resumption requires explicit reauthorisation. Monitoring continues until review completes or evidence contradicts the pause.",
  },
  {
    id: "GP-05-06",
    chapter: "05-response",
    title: "Trial board memorandum, first readout",
    register: "human",
    provenance: "inference",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["vaccine-trial-failure"] },
    related: ["GP-05-02", "GP-05-07"],
    sources: [
      DOSSIER +
        " section 6 (canon: CERA mass vaccination with existing smallpox stockpiles did not work)",
      DOSSIER +
        " section 2 (canon: existing smallpox vaccines ineffective against the Variola chimera)",
    ],
    body: "CERA trial board memorandum, distribution annex, page four. The first readout covers fourteen thousand recipients across nine metropolitan sites and a matched comparison group of equal size. Attack rates between the two groups are not distinguishable by any measure the board recognises: neither crude incidence nor hospital admission nor death. The stockpile product was released under emergency authority, and the board does not re-litigate that decision here. It records instead that the campaign has delivered its entire available stock and produced no protection the data can see. Distribution is suspended pending review. Sites are instructed to keep cold chain intact and to say nothing to the press until the Administrator has spoken.",
  },
  {
    id: "GP-05-07",
    chapter: "05-response",
    title: "Retrial protocol, annex B",
    register: "human",
    provenance: "inference",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["vaccine-retrial-offer"] },
    related: ["GP-05-06", "GP-05-08"],
    sources: [
      DOSSIER + " section 6 (wiki: Kandel's vaccine research fed the broad-spectrum antiviral)",
      DOSSIER + " section 2 (canon: a new vaccine was in early testing)",
    ],
    body: "Retrial protocol, annex B, distributed to medical wing leads. The board authorises a second campaign using the candidate developed from the New York samples, on three conditions. First, enrolment is voluntary and written, with the failure of the stockpile product printed on the consent page in the same type size as the benefits. Second, every site reports adverse events weekly, and the board reads them before it reads efficacy. Third, the campaign does not begin until cold chain capacity for the full course is confirmed at each site. The board has been wrong about trucks before. If the candidate protects, the record will show it. If it does not, the board will say so in the same forum it used for the first result.",
  },
  {
    id: "GP-05-08",
    chapter: "05-response",
    title: "Analyst assessment: the second readout",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["vaccine-retrial-result", "vaccine-retrial-success"] },
    related: ["GP-05-07", "GP-05-01"],
    sources: [
      DOSSIER +
        " section 6 (wiki: BSAV developed at Ann Arbor from Kandel's research and NYC samples)",
      DOSSIER + " section 6 (wiki: production limited by the perfusion bioreactor and cold chain)",
    ],
    body: "Analyst assessment: the second readout is better than the first and worse than a triumph. Among recipients of the candidate, hospital admissions fall measurably against the comparison group; deaths fall less, and the confidence interval around the death figure still includes zero. The campaign had dose supply for a fraction of the population, so whatever effect exists belongs to a small treated cohort, not to the country. Evidence: moderate for protection, low for durability. The observation window is shorter than the epidemic's tail. Unknown: whether the protection survives the next drift, and whether a population burned once will accept the number. Recommendation: extend the campaign while doses allow, and keep the null result on the record beside this one. The archive does not get to keep only the flattering page.",
  },
  {
    id: "GP-06-01",
    chapter: "06-aftermath",
    title: "Transmission decline notice",
    register: "analyst",
    provenance: "wiki",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["pandemic-burnout", "rt-below-1", "rt-below-0-8", "rt-rebound-above-1"] },
    related: ["GP-06-02", "GP-05-01"],
    sources: [
      DOSSIER +
        " section 8 (wiki: Amherst believed to have programmed the virus to burn out after a time)",
      DOSSIER + " section 8 (canon: by Division 2 the virus has mostly burned out)",
    ],
    body: "Analyst assessment. Active transmission declining. New detections below replacement threshold in most regions. Vector persistence on surfaces: unresolved. Susceptible population remaining: undetermined. Reintroduction risk: assessed, not excluded. One hypothesis in circulation holds that the agent was programmed to burn out after a fixed interval, clearing contaminated areas on schedule. Evidence for programmed fade: anecdotal. Evidence for susceptible depletion: strong. These explanations are not distinguished by current data. Do not certify eradication. Do not certify intent. Monitoring continues indefinitely. Archive remains open.",
  },
  {
    id: "GP-06-02",
    chapter: "06-aftermath",
    title: "Diary fragment: the long middle",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "protest",
        "second-wave",
        "confidence-falters",
        "world-active-100m",
        "us-active-10m",
        "nyc-active-250k",
        "nyc-active-500k",
      ],
    },
    related: ["GP-06-01", "GP-06-03"],
    sources: [
      DOSSIER + " section 8 (later canon: seasons, manhunts, a long war after the acute phase)",
      DOSSIER + " section 4 (wiki survivor texture; diary voice extrapolated)",
    ],
    body: 'Diary fragment, later period, author unidentified, handwriting steadier than the early pages. "The emergency ended the way a song ends when the singer forgets the words. Nobody announced it; we just stopped. The checkpoints became furniture. The masks went into pockets and came out like handkerchiefs, for dust, for grief, for the smell of the river in summer. Then the boards went up again with new names and new photographs, and everyone pretended surprise at the exact shape of their own memory. We are not survivors. We are people who have not finished being tested, practising in between examinations."',
  },
  {
    id: "GP-06-03",
    chapter: "06-aftermath",
    title: "Analyst assessment: legitimacy",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["court-invalidation", "court-ruling", "gov-trust-recovers-35"] },
    related: ["GP-03-01", "GP-06-02"],
    sources: [
      DOSSIER +
        " section 7 (canon: Waller invoked Directive 51 and died in January, cardiac arrest, rumoured virus)",
      DOSSIER +
        " section 6 (canon: Directive 51 activation of the SHD; legal sequence beyond canon is inference)",
    ],
    body: "Analyst assessment: every authority operating after the acute phase inherits a Directive 51-shaped hole in its paperwork. The canon record is thin and must stay thin: President Waller ordered the seal, invoked the directive, and died in January, officially cardiac arrest, rumoured viral. What followed is reconstruction, not record: succession, judicial tolerance, the boundary between emergency order and statute. This assessment therefore hedges where the archive usually cannot: legality here is a decay function, not a verdict. Unknown: which orders a court would still recognise. Confidence: low, and falling with every year the emergency powers remain unretired.",
  },
  {
    id: "GP-06-04",
    chapter: "06-aftermath",
    title: "Checkpoint notice: the outer boroughs",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["protest-unrest", "civil-unrest", "unrest-calm-return"] },
    related: ["GP-06-02", "GP-06-03"],
    sources: [
      DOSSIER +
        " section 8 (later canon: checkpoints became furniture; a long war after the acute phase)",
      DOSSIER + " section 3 (quarantine friction at borough checkpoints)",
    ],
    body: "Handwritten notice, photographed at a checkpoint in the outer boroughs. 'They raised the barriers again on Tuesday, so we raised the tents on Wednesday. Nobody here hates the sick. We bury our own and we count them. We hate being counted as the problem by people who left before the counting started. The curfew took the night shift, the closures took the rent, and now the forms want a signature in triplicate. Burn the forms or read them. We will be standing here either way, and we are done apologising for the noise.'",
  },
  {
    id: "GP-06-05",
    chapter: "06-aftermath",
    title: "Analyst assessment: the confidence collapse",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: {
      eventIds: ["vaccine-fallout", "gov-trust-low-20", "gov-trust-low-12", "gov-trust-low-08"],
    },
    related: ["GP-05-04", "GP-05-06"],
    sources: [
      DOSSIER +
        " section 6 (canon: mass vaccination with stockpiles did not work; public messaging contested)",
      DOSSIER + " section 2 (canon: existing smallpox vaccines ineffective against the chimera)",
    ],
    body: "Analyst assessment: the confidence shock after the stockpile readout is larger than the readout itself. The recall notice lands in a population that queued for blocks: doses withdrawn from every site, lot numbers read aloud on the evening bulletins. Rumours follow within days: that the vaccine caused the cases, that the trial was designed to fail, that the doses were never vaccine at all. Attendance at every medical intervention collapses, vaccination included. Protests outside the sites turn into protests against the sites. Unknown: how much of the drop is the rumour and how much is the rational response to a product that did not work. Confidence: moderate. Recommendation: publish the null result in full, and do not ask this population to trust a second campaign on the strength of the same assurances.",
  },

  {
    id: "GP-02-05",
    chapter: "02-seal",
    title: "Television segment: outside the emergency room",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["tv-segment"] },
    related: ["GP-02-02", "GP-02-03"],
    sources: [
      DOSSIER +
        " section 4 (canon: symptoms emerged across NYC 1-5 December; hospitals overwhelmed within days)",
      DOSSIER + " section 3 (canon: packed Black Friday crowds amplified initial spread)",
    ],
    body: 'Television transcript, undated, local evening broadcast, speaker identified as a field reporter outside a Manhattan emergency department. "They will not let us inside, so I am describing the outside. There are more ambulances than curb. A man in a paper mask keeps telling the camera there is no reason to panic, and behind him the doors open and close like something is being loaded, not admitted. The hospital will not confirm a diagnosis. The city will not confirm a number. What I can confirm is the line of people waiting to be told which line to stand in. Back to you."',
  },
  {
    id: "GP-02-06",
    chapter: "02-seal",
    title: "Cargo manifest, Port of Newark",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["shipping-manifest"] },
    related: ["GP-02-03", "GP-01-02"],
    sources: [
      DOSSIER + " section 6 (canon: CERA ran field clinics, PPE and supply distribution)",
      DOSSIER +
        " section 3 (canon: bridges and tunnels barricaded, airspace closed, waterways blockaded)",
    ],
    body: 'Cargo manifest, Port of Newark, page two of four. Entries for surgical masks, nitrile gloves, IV fluid and cold-chain crates are each marked delayed in the same block capitals. A handwritten margin note, initials illegible: "Clerk says the ship is anchored offshore. Clerk says the crew is not permitted ashore. Clerk says this is normal now. We are counting what arrived, not what was ordered, and what arrived is short by half." At the bottom, a reefer container is held pending inspection. No signature.',
  },
  {
    id: "GP-02-07",
    chapter: "02-seal",
    title: "List taped in the lobby",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["building-list", "nyc-active-10k", "nyc-hospital-load-250"] },
    related: ["GP-02-02"],
    sources: [
      DOSSIER + " section 4 (canon: symptoms across NYC; community spread within days)",
      DOSSIER + " section 8 (wiki survivor texture; the notice is extrapolated)",
    ],
    body: 'Notice taped inside the lobby door of a Queens apartment building, ruled on the back of a delivery invoice. Nine apartments, each with a surname and one word: fever, fever, hospital, fever, gone, hospital, fever, no answer, fever. At the bottom, in block capitals: "If your name is on this list, call me before you use the elevator. If your name is not on this list and should be, call me anyway. Do not knock. I will come up." The superintendent signs with an initial and a phone number written over twice.',
  },
  {
    id: "GP-02-08",
    chapter: "02-seal",
    title: "311 call log, hour six",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["hotline-log", "nyc-active-1k"] },
    related: ["GP-02-02", "GP-02-07"],
    sources: [
      DOSSIER + " section 4 (canon: symptoms across NYC; hospitals overwhelmed within days)",
      DOSSIER + " section 8 (wiki survivor texture; the log is extrapolated)",
    ],
    body: '311 call log, hour six, four entries copied from the screen. 06:12, caller reports fever and a rash, can the patient breathe, yes, advised to go to the nearest emergency department. 06:14, same caller, asks which one, operator reads the list, caller says the nearest one has a line around the block, call logged as advised. 06:31, caller asks whether it is in the water. Operator reads the script: no information at this time. 06:47, caller is a nurse off shift, asks for the number the hospital is supposed to answer. The operator gives her the same number. A supervisor has added one line at the bottom: "Do not promise a bed."',
  },
  {
    id: "GP-03-04",
    chapter: "03-dark-zone",
    title: "Teacher's diary, week two",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["teacher-diary"] },
    related: ["GP-02-02", "GP-06-02"],
    sources: [
      DOSSIER +
        " section 4 (canon: symptoms and hospital pressure across NYC; clinical detail is wiki-grade)",
      DOSSIER + " section 8 (wiki survivor texture; diary voice extrapolated)",
    ],
    body: 'Diary page, undated, attributed to a Brooklyn schoolteacher, second week of the emergency. "The school is closed, so I teach from the kitchen table and grade what comes back through the door. Half my class has stopped answering. I keep the register open anyway, because attendance is the only roll call I know how to take and closing it feels like agreeing with the silence. One boy sends a photograph of his grandmother\'s mask hanging on a nail. He writes that she does not need it anymore. I do not know what to write back, so I write that I am glad he is safe, which is a sentence I cannot verify."',
  },
  {
    id: "GP-04-04",
    chapter: "04-collapse",
    title: "Court filing against the emergency",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["court-filing"] },
    related: ["GP-06-03", "GP-03-01"],
    sources: [
      DOSSIER + " section 6 (canon: martial law and Directive 51 activation of the SHD)",
      DOSSIER +
        " section 7 (canon: Waller invoked Directive 51; the legal sequence beyond canon is inference)",
    ],
    body: "Complaint, Southern District of New York, caption and date redacted in this copy. The plaintiffs argue that the quarantine orders lack statutory authority, that no end date is stated, and that enforcement has been delegated to a force with no public accounting. The filing runs thirty pages of citations and attaches a single photograph: a checkpoint barrier with a hand-lettered sign. Paragraph forty-one concedes the emergency is real and argues that is precisely why the powers must be bounded. The government's response is not included. A clerk's stamp on the last page records receipt only.",
  },
  {
    id: "GP-04-05",
    chapter: "04-collapse",
    title: "Morgue intake, first named death",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "first-death",
        "us-deaths-100",
        "nyc-deaths-10",
        "nyc-deaths-100",
        "nyc-deaths-1k",
        "nyc-deaths-10k",
      ],
    },
    related: ["GP-04-01", "GP-02-02"],
    sources: [
      DOSSIER + " section 4 (canon: mortality by mid-December; hospital deaths before the count)",
      DOSSIER + " section 8 (wiki survivor texture; the sheet is extrapolated)",
    ],
    body: 'Morgue intake sheet, Bellevue, one line filled in and the rest blank. Decedent: male, forties. Next of kin: none listed. Cause: pending. A second line is added by hand, not in the intake clerk\'s writing: "The resident says this is the first one from the ward. The resident also says not to use the word first." Below that, a third line, later, in pencil: "He had a name. It is in the other book. The other book is full."',
  },
  {
    id: "GP-05-09",
    chapter: "05-response",
    title: "Vaccination site log, Queens",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: { eventIds: ["vaccination-queue"] },
    related: ["GP-05-02", "GP-05-03"],
    sources: [
      DOSSIER +
        " section 6 (canon: CERA mass vaccination with existing smallpox stockpiles did not work)",
      DOSSIER + " section 2 (canon: existing smallpox vaccines ineffective against the chimera)",
    ],
    body: 'Site log, CERA vaccination point, Queens, undated. The queue wraps two blocks and is mostly silent. Entries every fifteen minutes record the same counts: doses in cold chain, doses drawn, doses wasted when a vial is opened for too few arms. At the front a worker writes down questions verbatim. "If this is the one that works, why are there soldiers?" "Do I come back for the second one?" "Is it true about the money?" The log answers none of them; it records that they were asked, and by how many people.',
  },
  {
    id: "GP-06-06",
    chapter: "06-aftermath",
    title: "CERA field memo: rumour control",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: {
      eventIds: ["cera-field-memo", "rumour-correction", "ph-trust-low-20", "ph-trust-recovers-55"],
    },
    related: ["GP-03-03", "GP-05-04"],
    sources: [
      DOSSIER + " section 6 (canon: CERA field clinics and supply distribution under JTF command)",
      DOSSIER + " section 8 (later canon: checkpoints became furniture; the long war continues)",
    ],
    body: 'CERA field memorandum, Farley consolidation period, distribution to team leads. "Effective immediately: answer questions with numbers where numbers exist and with the word unknown where they do not. Do not repeat a rumour in order to deny it. Do not promise a date you have not been given. Do not identify a body before the family has been notified, and do not use the word stable for a patient who is not. The population is keeping score. Every correction we make will be compared to what we said first, so say less and say it carefully."',
  },
  {
    id: "GP-03-06",
    chapter: "03-dark-zone",
    timelineOrder: 11.5,
    title: "Pacification ledger",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "pacification-holds",
        "checkpoint-incident",
        "unrest-guard-holds",
        "unrest-curfew-holds",
      ],
    },
    related: ["GP-03-03", "GP-06-04"],
    sources: [
      DOSSIER +
        " section 8 (later canon: checkpoints became furniture; a long war after the acute phase)",
      DOSSIER + " section 3 (quarantine friction at borough checkpoints)",
    ],
    body: "Analyst assessment: the occupation is holding. Checkpoints at the bridges are manned, the curfew is enforced, and reported crime inside the sealed zone is down for the third week. The same ledger shows the cost. Arrests at the Queens line outnumber treatments at the field clinic, two supply convoys have been turned back by their own escorts, and the guard's requests for relief rotations go unanswered. Order is not consent. The streets are quieter because the street is outnumbered, not because it agrees. Sustainability: unknown. The force is not.",
  },
  {
    id: "GP-06-07",
    chapter: "06-aftermath",
    timelineOrder: 27.5,
    title: "Note left at the watch desk",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["unrest-unanswered"] },
    related: ["GP-06-04", "GP-03-06"],
    sources: [
      DOSSIER + " section 3 (quarantine friction at borough checkpoints)",
      DOSSIER + " section 8 (later canon: checkpoints became furniture; the long war continues)",
    ],
    body: 'Photocopied note, found in the duty log. "You had three orders drafted by Tuesday and you issued none. We watched the checkpoints go unmanned and we watched the depot empty. I am not writing to blame the desk; I am writing because the men who stood down were told a decision was coming. It did not come. The crowd is not a weather event. It is a question, repeated, and the answer it keeps getting is silence. If this reaches the next shift: the cost of waiting is not zero. It is paid by someone, and it is usually not the person who waited."',
  },
  {
    id: "GP-06-08",
    chapter: "06-aftermath",
    timelineOrder: 27.6,
    title: "Analyst assessment: the civil-order index",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: ["civil-order-watch", "riot-band", "unrest-protest-city", "unrest-riot-city"],
    },
    related: ["GP-06-04", "GP-03-02"],
    sources: [
      DOSSIER + " section 3 (quarantine friction and unrest in the sealed city)",
      DOSSIER + " section 8 (later canon: checkpoints became furniture; the long war continues)",
    ],
    body: "Analyst assessment: civil order is reported as one index, not a mood. Four bands: calm, watch, protest, riot. The index weights accumulated strain and distrust of government most heavily, adds case density, and subtracts for troops on the street. That last term is the one to read carefully. A deployment lowers the index without lowering the cause; the strain and distrust it creates return through the other terms, usually after the troops are thanked. Band edges are administrative, not natural. A city does not become a riot at a number. The number is how we agree to see it.",
  },
  {
    id: "GP-05-10",
    chapter: "05-response",
    timelineOrder: 23.5,
    title: "Diary page: the retrial that never opened",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: { eventIds: ["retrial-unclaimed"] },
    related: ["GP-05-07", "GP-05-08"],
    sources: [
      DOSSIER + " section 6 (wiki: Kandel's vaccine research fed the broad-spectrum antiviral)",
      DOSSIER + " section 2 (canon: a new vaccine was in early testing)",
    ],
    body: 'Diary page, undated, found in a Queens shelter. "I volunteered for the second campaign on a Tuesday. They took my name, my address, and a phone number I no longer have a phone for. The notice said the sites would open when the doses came. I walked past the school every day for two weeks. The nurses were there, the cold boxes were there, the chairs were stacked. Nobody opened the doors. My neighbour says the board never asked for us. I keep the notice folded in my pocket. It is the only proof I was willing."',
  },
  {
    id: "GP-01-05",
    chapter: "01-bank-notes",
    title: "Currency in circulation, weekly",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "place", id: "us-treasury" },
    unlocks: { eventIds: ["cash-bank-holiday", "cash-guarantee-holds"] },
    related: ["GP-01-02", "GP-06-05"],
    sources: [
      DOSSIER + " section 1 (contaminated currency as the release route)",
      DOSSIER + " section 3 (fomite transmission and cash handling)",
    ],
    body: "Analyst note on currency demand. Withdrawals run ahead of the outbreak by about a week: households pull cash when they lose confidence in deposits, not when they lose confidence in the banks' solvency. The note distinguishes two regimes. In hoarding, currency in circulation rises while card volume falls. In a run, the queues themselves become a transmission site, and the ATM limit becomes a public-health instrument. A guarantee ends the run by changing belief; a bank holiday ends it by changing opening hours. Both leave the notes in circulation, and the notes are a surface. Measured against the pre-outbreak weekly average, circulation is up eighty percent and still climbing. Recommendation: treat cash policy as outbreak policy.",
  },
  {
    id: "GP-02-09",
    chapter: "02-seal",
    title: "Bed count, 04:00",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: [
        "us-hospitals-full",
        "us-hospital-load-50",
        "us-hospital-load-150",
        "us-hospital-load-200",
        "us-hospital-load-300",
        "nyc-hospitals-full",
        "nyc-hospital-load-80",
        "nyc-hospital-load-150",
        "nyc-hospital-load-250",
      ],
    },
    related: ["GP-02-02", "GP-02-07", "GP-04-01"],
    sources: [
      DOSSIER + " section 4 (symptoms and course)",
      DOSSIER + " section 6 (response and hospitals)",
    ],
    body: 'Bed count sheet, 04:00, Elmhurst. Medical: 214 staffed, 246 occupied. Surgical: 88 staffed, 91 occupied. ICU: 18 staffed, 31 occupied, 6 ventilated, 2 awaiting a ventilator. Corridor: 47. Boarding hours, longest: 19. Staff out sick: 62. Staff out because the schools closed and no one is home: 11. Oxygen pressure, west wing: low. The sheet is signed by the night charge nurse and countersigned by no one. A note in the margin: "The numbers are accurate at 04:00. They are wrong by 05:00."',
  },
  {
    id: "GP-04-06",
    chapter: "04-collapse",
    title: "Excess mortality worksheet",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "vital-records" },
    unlocks: {
      eventIds: ["world-deaths-5m", "world-deaths-25m", "us-deaths-5m", "us-deaths-10m"],
    },
    related: ["GP-04-01", "GP-04-05"],
    sources: [
      DOSSIER + " section 5 (lethality)",
      "Research: excess mortality estimation from weekly vital records",
    ],
    body: 'Excess mortality worksheet, week 31. Reported deaths: 412,000. Expected deaths from the five-year baseline: 148,000. Excess: 264,000. Reported cause attributed to the chimera: 171,000. Unattributed excess: 93,000. The gap is not a mystery. It is cardiac deaths that never reached a hospital, strokes without a bed, overdoses in the dark, and deaths at home recorded by a funeral director who cannot get a certificate signed. The worksheet carries three confidence bands and one instruction from the desk lead: "Use the excess, not the attribution, when you brief. The attribution flatters us."',
  },
  {
    id: "GP-05-11",
    chapter: "05-response",
    title: "Dose accountability log",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "cera" },
    unlocks: {
      eventIds: [
        "vaccine-in-hand",
        "vaccine-first-million",
        "vaccine-campaign-ends",
        "vaccine-protects",
      ],
    },
    related: ["GP-05-02", "GP-05-09", "GP-05-10"],
    sources: [
      DOSSIER + " section 6 (response and cure)",
      DOSSIER + " section 2 (strain and virology)",
    ],
    body: 'Dose accountability log, Queens site, page nine. Received: 4,800. Administered: 3,912. Discarded, cold chain: 240. Discarded, no-shows: 96. Held for second dose: 552. The arithmetic does not close and the site lead has written why: "Two trays left the freezer during the power cut. I am counting them as discarded even though we used them." The county has asked for a formal explanation. The line for adverse events is blank. The line for people who came and were turned away is 611.',
  },
  {
    id: "GP-06-09",
    chapter: "06-aftermath",
    title: "Reproduction number, annotated",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "strain", id: "green-poison" },
    unlocks: {
      eventIds: [
        "rt-above-3",
        "rt-below-2-5",
        "rt-below-2",
        "rt-below-1-5",
        "rt-below-1",
        "rt-below-0-8",
        "rt-rebound-above-1",
        "rt-rebound-above-1-5",
      ],
    },
    related: ["GP-06-01", "GP-02-01"],
    sources: [
      DOSSIER + " section 3 (transmission)",
      DOSSIER + " section 9 (the sim's canon preset)",
    ],
    body: "Analyst assessment: the reproduction number is a ratio, not a property. Rt is the average secondary infections per case at this moment, and it moves with the susceptible share, with behaviour, and with the measures in force. The same virus can read 3.0 in a crowded borough and 0.7 under a lockdown. Confidence in the estimate is moderate at best: the denominator is modelled, the reporting delay is nine days, and the serology prior is a month old. Recommendation: read the direction across three weeks, never a single day. The number is a compass, not a verdict.",
  },
  {
    id: "GP-06-10",
    chapter: "06-aftermath",
    title: "Serology summary, borough sample",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: {
      eventIds: ["us-recovered-6", "us-recovered-8", "us-recovered-10", "us-recovered-15"],
    },
    related: ["GP-06-01", "GP-05-02"],
    sources: [
      DOSSIER + " section 2 (strain and virology)",
      "Research: seroprevalence sampling and adjustment",
    ],
    body: 'Serology summary, borough sample, week 30. Samples: 4,120. Seropositive: 9.8 percent, confidence interval 8.9 to 10.7. Vaccinated and excluded: 1,240. The sample is blood donors, who are healthier than the city and younger than its dead. The borough spread is threefold, from 4.1 percent in Staten Island to 12.6 in the Bronx. A note from the lab: "The sample over-represents people well enough to donate. The true figure is higher and we cannot say how much." Recommendation: use the borough ordering, not the level.',
  },
  {
    id: "GP-06-11",
    chapter: "06-aftermath",
    title: "Strain ledger, night shift",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "shd" },
    unlocks: { eventIds: ["strain-25", "strain-50", "strain-75", "strain-relief"] },
    related: ["GP-06-05", "GP-03-04"],
    sources: [
      DOSSIER + " section 6 (response and cure)",
      "Research: emergency staff burnout and overtime surveys",
    ],
    body: 'Strain ledger, night shift, week 12. Overtime hours: 1,940. Staff out: 88. Resignations: 14. Needlesticks: 3. Assaults: 2. The ledger is compiled by a nurse manager who has stopped signing her name. Under "other" she has written: "The curfew is the only thing keeping the waiting room half empty, and the waiting room is the only thing keeping people alive." The county compiles the same numbers as a workforce report. The workforce report has a chart. The ledger has the sentence.',
  },
  {
    id: "GP-02-10",
    chapter: "02-seal",
    title: "The line on 116th",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["cordon-line", "cordon-water"] },
    related: ["GP-02-03", "GP-06-04"],
    sources: [
      DOSSIER + " section 4 (containment and quarantine)",
      DOSSIER + " section 8 (wiki survivor texture; the note is extrapolated)",
    ],
    body: 'Note taped to the door of 1186 East 116th, in three hands. "Day 9. Water truck came at 2. The line was four hours. The list of who cannot stand is on the back of this page. Please read it before you push." Below, in pencil: "My mother is 81 and she has not been outside. If someone from the city reads this, she needs her medicine and I need a number that answers." At the bottom, in a different hand: "The Guard asked for our papers today. We do not have papers. We have this door."',
  },
  {
    id: "GP-04-07",
    chapter: "04-collapse",
    title: "Morgue night log",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: { eventIds: ["morgue-cold", "morgue-families"] },
    related: ["GP-04-05", "GP-04-01"],
    sources: [
      DOSSIER + " section 4 (mortality and hospital deaths before the count)",
      "Research: mortuary surge capacity and mass fatality management",
    ],
    body: "Morgue night log, Bellevue, the trailer on First Avenue. 03:10, generator fuel 6 hours. 03:40, intake 12, bags 9. 04:05, family at the door, no appointment, turned away. 04:20, family at the door again, let in, no identification possible. 05:00, technician down, heat, revived. 05:30, the sheet count does not match the toe tag count. The log's last line, in a hand that is not the clerk's: \"I am not complaining about the work. I am telling you what it costs to do it.\"",
  },
  {
    id: "GP-03-07",
    chapter: "03-dark-zone",
    title: "The school on 138th",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["school-term", "school-memorial"] },
    related: ["GP-03-04", "GP-02-02"],
    sources: [
      DOSSIER + " section 6 (schools and children in the response)",
      "Research: school closures, childcare burden and repurposed buildings",
    ],
    body: 'Principal\'s letter, PS 92, dated and signed. "The building has been closed for eleven days. The district wants it back. The hospital has asked for the gym and the kitchen and I have been told to cooperate. I am cooperating. I am also writing this so that whoever reads it knows what was decided and who was in the rooms: 612 children, 38 teachers, and one nurse who stayed when the district said to close. If this becomes a ward, it will be a good ward. It will still not be a school. Please do not put that in a press release as if it were one."',
  },
  {
    id: "GP-06-12",
    chapter: "06-aftermath",
    title: "Local 100 resolution",
    register: "human",
    provenance: "inference",
    subject: { kind: "faction", id: "transit-workers" },
    unlocks: { eventIds: ["transit-union", "morgue-union"] },
    related: ["GP-06-03", "GP-06-02"],
    sources: [
      DOSSIER + " section 6 (essential workers and the response)",
      "Research: transit worker safety and union bargaining during epidemics",
    ],
    body: 'Resolution of the transit local, adopted at a members\' meeting in a parking lot because the hall had no power. "The subway runs at 60 percent because we run it. Our demands are three: two masks per shift, a testing site at every depot, and a seat at the table where the orders are written. The agency has answered none. We are not asking to stop work. We are asking to be told what we are working in. Members who wish to be reassigned to the morgue crews may volunteer. Fourteen have." Vote: 1,204 for, 89 against.',
  },
  {
    id: "GP-05-12",
    chapter: "05-response",
    title: "Blame memo",
    register: "analyst",
    provenance: "inference",
    subject: { kind: "agency", id: "public-health-authority" },
    unlocks: { eventIds: ["blame-nurse", "blame-market"] },
    related: ["GP-05-04", "GP-06-06"],
    sources: [
      DOSSIER + " section 2 (origin and spread)",
      "Research: epidemic scapegoating and rumour attribution",
    ],
    body: "Analyst assessment: the rumour has named a nurse and a market in six days, and both names are wrong. The nurse has no contact with the index cluster. The market's stalls were closed the week the outbreak turned. Confidence: high on the nurse, moderate on the market. The rumour is not about either of them. It is about the count, which nobody has explained. Recommendation: publish the index traceback with the names redacted and the reasoning intact. Trade-off: the traceback is also the map of where we are still guessing, and the press will read that part aloud.",
  },
  {
    id: "GP-04-08",
    chapter: "04-collapse",
    title: "Court order, midnight docket",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "federal-court" },
    unlocks: { eventIds: ["court-order", "court-appeal"] },
    related: ["GP-04-04", "GP-06-03"],
    sources: [
      DOSSIER + " section 7 (legal authority and emergency powers)",
      "Research: judicial review of epidemic orders",
    ],
    body: 'Order, Southern District of New York, midnight docket, two pages and a handwritten addendum. "The agency\'s authority to hold the order in force is not the question before this court. The question is whether the order can be renewed without a hearing. It cannot." The addendum, in the judge\'s hand: "I have read the agency\'s assessment. I do not doubt it. I doubt the part where the emergency becomes the argument for itself." Counsel for the agency has written in the margin: "Comply and appeal, or keep and be cited." The margin note is not part of the order.',
  },
  {
    id: "GP-04-09",
    chapter: "04-collapse",
    title: "Newsroom note",
    register: "human",
    provenance: "inference",
    subject: { kind: "agency", id: "press" },
    unlocks: { eventIds: ["press-brief", "press-embargo"] },
    related: ["GP-04-02", "GP-06-06"],
    sources: [
      DOSSIER + " section 6 (information and the response)",
      "Research: newsroom embargo practice and official counts",
    ],
    body: 'Note from a night editor to the desk, pinned to a copy of the count. "The number is 40,000 and the morgue backlog is 3,100. We have it from two sources, one of them yours. We are holding it for the briefing because we agreed to, not because we have to. If you embargo it, we will keep the agreement and so will everyone who signed it, which is six outlets. The other thirty will run something. Make the briefing worth the six." Under it, in the desk\'s hand: "Publish and take the calls, or hold and take the leak."',
  },
  {
    id: "GP-06-13",
    chapter: "06-aftermath",
    title: "The neighbour's door",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["neighbour-door", "neighbour-block"] },
    related: ["GP-06-02", "GP-03-03"],
    sources: [
      DOSSIER + " section 4 (isolation and contact tracing)",
      "Research: 311 systems and mutual aid in outbreaks",
    ],
    body: '311 call log, one entry, quoted in full. "Caller reports a family on the third floor with a sick child, no answer at the door. Caller declines to give a name. Caller says the family is not refusing, the father works nights and the mother does not speak English. Caller says there is a list in the lobby of people who are alone and that she is on it. Caller asks for a doctor and not for a guard. Caller says the building has 62 people in it and the door has one key." Disposition: forwarded.',
  },
  {
    id: "GP-04-10",
    chapter: "04-collapse",
    title: "Volunteer intake, church basement",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["volunteer-roster"] },
    related: ["GP-02-02", "GP-06-06"],
    sources: [
      DOSSIER + " section 6 (civic response and volunteer coordination; the scene is extrapolated)",
    ],
    body: 'Intake sheet, mutual-aid table, church basement, Brooklyn, taped to a folding chair. Columns for name, building, task and shift. The first page is full and the second page has four names. A note at the top in marker: "Do not send people to a cause. Send them to a building and give them a name to ask for." At the bottom, in a different hand: "Evening shift is short again. The ones who came on day one are not coming. Nobody is hurt. They are tired and they have jobs and the building that needed them still needs them. If you can only come once, come once." A third hand has written: "I can come once. I have a car."',
  },
  {
    id: "GP-06-14",
    chapter: "06-aftermath",
    title: "Distribution log, Bronx",
    register: "human",
    provenance: "inference",
    subject: { kind: "place", id: "new-york" },
    unlocks: { eventIds: ["ration-line"] },
    related: ["GP-02-10", "GP-06-13"],
    sources: [
      DOSSIER + " section 6 (civic response and supply; ration-point texture is extrapolated)",
    ],
    body: 'Distribution point log, Bronx, one page, pencil. "Truck late 40 minutes. Rice, no oil. 212 cards punched, 180 households, 61 turned away with the wrong borough on the card. The woman who said there were six and had four punches did not argue. The man from the other borough came back to the end of the line and waited anyway. Children under five get one extra ration, which is a rule I did not make and cannot explain. If you are reading this at the next point, the line starts at 149th and it starts early. Bring water. The people who need it most cannot stand that long."',
  },
];

export const CHAPTER_UNLOCK_ENTRY: Record<ChapterId, string> = {
  "01-bank-notes": "GP-01-01",
  "02-seal": "GP-02-01",
  "03-dark-zone": "GP-03-01",
  "04-collapse": "GP-04-01",
  "05-response": "GP-05-01",
  "06-aftermath": "GP-06-01",
};

const BY_ID = new Map(ARCHIVE_ENTRIES.map((entry) => [entry.id, entry]));

export function archiveById(id: string): ArchiveEntry | undefined {
  return BY_ID.get(id);
}
