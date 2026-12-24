# Continuity audit

Scope: the narrative corpus of the Dollar Flu terminal - six archive chapters, six event files, the command-branch threads, and the chapter spine. Read against the lore bible (`lore-bible/SKILL.md`), `docs/prose-marks.md` and `.research/division-lore-timeline.md`.

## Overview

The corpus is large and, at the reference level, clean: all 205 archive ids, 282 event ids, 203 thread follow-ups and the full directive catalogue resolve; there are no orphaned `related`, `requires`, `archiveId` or `actions` targets, no dependency cycles, no cast member speaking after a recorded death, and the ISAC register is uniformly short, first-person-free and contraction-free. The failures are of a different kind. A contiguous block of mirror events carries default act-1 stamps that invert the chronology, three archive entries repeat analyst bodies under human titles, and the threads file imports 2020-2023 real-world studies into a 2015-16 fiction. Counts and week labels drift between files (140 vs 154 days, 4 vs 8 seconds a name, 13 vs 14 crossings, 8.0 vs 8.5 million), and the chronology view sorts late-chapter documents into Chapter I. Voice is strongest in found documents and weakest where analyst essays meet engine formulas.

## Blocking

### B1. Act and chapter stamps contradict the events' own prerequisites

- `src/sim/events/mirror.ts:2147` (and the contiguous block to `2490`), plus `mirror.ts:2074`, `mirror.ts:332`.
- Quote: `world-active-500m` - "Half a billion active worldwide", `act: 1`, `minDay: 8`, `chapter: "Chapter II: The Seal"`, `requires: ["world-active-100m"]`.
- Why: `world-active-100m` is an act-4 event (minDay 120). Nineteen events in total require a later-act event than their own act, and six also claim an earlier chapter than their prerequisite (e.g. `us-recovered-25` at act 1 requires `us-recovered-15` at act 4; `vaccine-in-hand` at act 2 requires `global-vaccine-race` at act 4). Because `requires` gates them, they cannot actually fire early - but their chapter label, archive framing and "first wave" prose will show a player at day 120+ a document filed under "The Seal", and events such as `world-cases-falling` ("countries where the vaccine rolled out first", act 1) describe knowledge the player cannot have at that stamp.
- Fix: re-stamp the block to the act/chapter of its deepest prerequisite (or drop `act` for dependency-driven mirror events), and re-check `minDay` against the new act band.

### B2. Duplicate bodies in the archive, two of them under human titles

- `src/sim/model/archive/04-collapse.ts:338` (`COL-ANL-018`) and `:354` (`COL-DOC-019`); `:420` (`COL-DOC-023`) and `:435` (`COL-ANL-024`); `:44` (`COL-ANL-001`) and `:115` (`COL-DOC-005`).
- Quote: `COL-DOC-019` is titled "ECHO fragment, funeral home", `register: "human"`, and opens "Hospital fatality is running above the archived city figure. The filter is only cases that make it to the doors."
- Why: the body is the analyst text of `COL-ANL-018` almost word for word, so the ECHO is neither an ECHO nor a human document. `COL-DOC-023` ("Mass fatality contract") has the same problem with `COL-ANL-024`'s analyst essay, and `COL-DOC-005` repeats the Bellevue intake text already in `COL-ANL-001`. Three documents tell the player nothing new, and two break the register contract.
- Fix: rewrite `COL-DOC-019` as a real funeral-home ECHO and `COL-DOC-023` as a contract fragment; differentiate or merge the two Bellevue intake entries.

### B3. Real-world 2020-2023 history inside in-universe analyst voice

- `src/data/threads.ts:442`, `:65`, `:242`, `:404`, `:605`, `:648`, `:734`.
- Quote: "evidence medium from the 1918 island quarantines and the COVID-19 border studies."
- Why: this fiction's pandemic is Green Poison in 2015-16; COVID-19, the 2023 bank run, the December 2020 hesitancy survey, the 2021 curfew riots and the England/Wales fine counts belong to a history this story never had. The surrounding sentences are in-universe "Analyst assessment", not provenance comments, so the player is told about a pandemic that does not exist in their archive. Even under a 2026-analyst frame, naming COVID-19 presumes the wrong outbreak.
- Fix: keep the findings in the `// Provenance:` comments and rewrite the bodies as in-universe analogies (1918, the 1933 bank holiday, this outbreak's own counts).

## Should fix

### S1. The daily count ran 140 days or 154

- `src/sim/events/spine.ts:858` vs `src/sim/model/archive/06-aftermath.ts:580`.
- Quote: "The daily sheet ran for a hundred and forty days" vs "The city shifted its public count from daily to weekly on day 155... The daily series ran 154 days".
- Why: the same reporting switch, two totals, and the archive's own 154 fits day 155.
- Fix: use 154/155 in both.

### S2. The reading of the names takes 4 or 8 seconds a name

- `src/sim/events/spine.ts:1106` vs `src/sim/model/archive/06-aftermath.ts:760`.
- Quote: "Four seconds a name, one ring of the dinner bell" vs "At 8 seconds a name, with the bell between, the reading takes about 9 hours".
- Why: 4,112 names x 8 s is about 9 hours; x 4 s is about 4.5. Two documents describe one ceremony.
- Fix: pick one pace (8 s matches the stated 9 hours).

### S3. The gate ledger records 13 crossings or 14

- `src/sim/model/archive/03-dark-zone.ts:431` vs `src/sim/events/dark-zone.ts:207`.
- Quote: "Thirteen crossings named today." vs "Crossings at the gate: fourteen named, an unknown number not."
- Why: the analyst is summarising the same single-page ledger; one count is misquoted.
- Fix: make the summary quote the ledger, or say "about fourteen".

### S4. The vaccine trial reports 65% or 72%

- `src/sim/events/mirror.ts:2104` vs `src/sim/model/archive/06-aftermath.ts:700` (and `ambient.ts:30`).
- Quote: "below the 65 percent the phase trial reported" vs "The trial figure was 72%".
- Why: field efficacy is repeatedly compared to one trial number, and the corpus gives two.
- Fix: use one trial figure everywhere, or name the two trials.

### S5. New York is 8.0 or 8.5 million people

- `src/sim/model/archive/04-collapse.ts:467` vs `src/sim/events/mirror.ts:1118` (and `03-dark-zone.ts:86`).
- Quote: "34 examiners, 8,000,000 people" vs "a city of eight million and five hundred thousand".
- Why: the per-capita arithmetic elsewhere (1 in 85 for 100k; a quarter for 2M) assumes 8.5M.
- Fix: use 8.5M consistently.

### S6. Bellevue is placed in the Bronx patch

- `src/sim/events/mirror.ts:111` and `src/sim/stories.ts:152`.
- Quote: `patch: "US-NY-NYC-BX"` beside `poi: "Bellevue Hospital"`.
- Why: Bellevue is in Manhattan; the same event elsewhere uses Manhattan patches for Manhattan hospitals.
- Fix: `US-NY-NYC-MN`.

### S7. Two night charge nurses at Elmhurst

- `src/sim/events/mirror.ts:1496` vs `src/sim/model/archive/02-seal.ts:297`.
- Quote: "The night charge nurse at Elmhurst, her name is Diane" vs "I am Amara, night charge, Elmhurst."
- Why: one role, two names, no explanation; Amara is the recurring cast nurse everywhere else.
- Fix: give Diane a different post, or make the whiteboard writer Amara.

### S8. A Response-chapter document is dated six days after the first case

- `src/sim/model/archive/05-response.ts:197`.
- Quote: "Six days since the first confirmed case and the rumour has already named two culprits".
- Why: chapter 05 is the vaccine/response era, months in; a day-6 field note belongs in chapter 02. Its companion claim ("the market stalls shut down the week of November 23") also pins it to the outbreak's first week.
- Fix: move the entry to `02-seal` or re-date it to the response.

### S9. Week stamps run backwards across chapters

- `src/sim/model/archive/04-collapse.ts:139` and `:154` versus `06-aftermath.ts:237`, `:595`, `:655`.
- Quote: "Week 31. 412,000 deaths reported." (Collapse) vs "Overtime is at 1,940 hours by week 12" (Aftermath).
- Why: if weeks count from the outbreak, Collapse (chapter 4) is at week 31 while Aftermath (chapter 6) holds weeks 12, 23 and 29. No counter explains the inversion.
- Fix: renumber by chapter, or replace "week N" with a dated stamp.

### S10. The dose log says the numbers do not close, and they do

- `src/sim/model/archive/05-response.ts:182`.
- Quote: "On page nine the numbers do not close. Received: 4,800. Administered: 3,912... Held back for the second dose: 552."
- Why: 3,912 + 240 + 96 + 552 = 4,800 exactly. The only unexplained figure is the 611 turned away, which is not in the ledger.
- Fix: change one number so the ledger is actually short, or reword to "the ledger closes and the line outside does not".

### S11. Hospital load for New York is 3x and for the Northeast 10x

- `src/sim/model/archive/06-aftermath.ts:805` vs `:850`.
- Quote: "Hospital load is running at 300% of capacity" vs "The Northeast is past ten to one".
- Why: New York is in the Northeast; the two analyst entries in the same chapter disagree by more than a factor of three.
- Fix: reconcile the city and regional ratios, or date them apart.

### S12. "Month three" contains an April entry

- `src/sim/model/archive/06-aftermath.ts:350` and `:361`.
- Quote: title "Checkpoint ledger, month three" ... "Barrier got a fresh coat of paint in April."
- Why: with a late-November outbreak, month three is January-February; April is month five.
- Fix: retitle to the month of the entry, or move the April line.

### S13. Amherst is named in the first chapter

- `src/sim/model/archive/01-bank-notes.ts:204` (`BNK-ANL-012`).
- Quote: "The name Amherst is attached to the design team, but no document links a person to the act."
- Why: it is hedged, but it hands the player the designer's name while the first cluster is still unexplained; the archive's own "origin hypotheses" says no name can be assigned with certainty.
- Fix: cut the name here and let it arrive with the lab record.

### S14. Explicit timelineOrder values sort late documents into Chapter I

- `src/lib/archive-view.ts:36` sorts globally; values at `02-seal.ts:78` (22), `03-dark-zone.ts:91` (11.5), `05-response.ts:151` (23.5), `05-response.ts:531` (27.7), `06-aftermath.ts:145` (27.5), `:161` (27.6).
- Quote: `DRK-ANL-006` (chapter 3) carries `timelineOrder: 11.5`, so it sorts at position 12 of 205 - inside Bank Notes.
- Why: the chronology view puts Dark Zone, Response and Aftermath documents before most of chapter 1.
- Fix: scale the values to the chapter range or drop the field and let registry order stand.

### S15. W. Pryce is eight entries in at least five jobs

- `src/sim/model/archive/02-seal.ts:315` and `:450`, `03-dark-zone.ts:323`, `04-collapse.ts:320`, `05-response.ts:269`, `06-aftermath.ts:385` and `:544`.
- Quote: "Farley here, supply desk, W. Pryce." ... "W. Pryce, vital records."
- Why: one subject id covers a supply clerk, a cargo inspector, a property-claim clerk, a vital-records clerk, a cold-chain officer and a records officer. Either one person moved desks without a trace or the id is reused for different people.
- Fix: split into distinct subject ids, or write the reassignments into the entries.

## Polish

### P1. 4,112 is used for two unrelated lists

- `src/sim/model/archive/06-aftermath.ts:670` (relocation list) and `:760` (memorial names), repeated in `spine.ts:1106`.
- Quote: "4,112 names on the list" / "4,112 names and the list is not done".
- Why: an exact five-digit figure repeated across unrelated documents reads as copy-paste.
- Fix: give one list its own count.

### P2. The excess-mortality estimate is "near two billion" or 2.25 billion

- `src/sim/events/mirror.ts:2646` vs `src/sim/model/archive/06-aftermath.ts:895`.
- Quote: "near two billion" vs "about two billion and two hundred fifty million".
- Why: the event rounds 750M x 3 down; the archive states the product.
- Fix: say "more than two billion" in the event.

### P3. A TV report is credited for a CERA voicemail

- `src/sim/events/mirror.ts:495` (event `vaccine-sites`, `document: "voicemail"`).
- Quote: `attribution: "KNBC-4 television report"`.
- Why: the body is a site voicemail with a timestamp and "[call ended] 0:52".
- Fix: "CERA Queens Boulevard, recorded line".

### P4. Double comma in a thread body

- `src/data/threads.ts:189`.
- Quote: "a risk ratio of 0.95 for influenza-like illness,,".
- Fix: delete one comma.

### P5. Literal escape sequences rendered in prose

- `src/sim/events/spine.ts:987` (`the-ones-who-leave`) and `src/sim/events/ambient.ts:674` (`court-queue`).
- Quote: "They left...\n\n\\n\\n\n\nNot who you would expect."
- Why: `\\n` in a TS string is a literal backslash-n, so the UI will print it.
- Fix: use real paragraph breaks.

### P6. An authoring date in an in-universe source list

- `src/sim/model/archive/04-collapse.ts:519` (`COL-ANL-029`).
- Quote: "Game model: utilities pressure transposed from the cash-pressure model, 2026-12-15".
- Why: a production note with a real date sits beside dossier citations in a 2015-16 archive entry.
- Fix: drop the date, or move it to a code comment.

### P7. Volunteer roster is 312 or 288

- `src/sim/events/ambient.ts:623` vs `src/sim/model/archive/06-aftermath.ts:595`.
- Quote: "312 names on paper. Only 88 show up" vs "288 volunteers on paper... 88 Friday".
- Why: the same kitchen and the same 88, different paper totals; different weeks could explain it, but nothing says so.
- Fix: align, or date one.

### P8. Three ATM withdrawal limits

- `src/sim/events/mirror.ts:403` ($500), `spine.ts:324` ($1,000/day), `mirror.ts:1695` ($50/day).
- Quote: "rationing withdrawals to 500 dollars per account per day" / `{ label: "ATM limit", value: "$1,000/day" }` / "ATMs are capped at fifty dollars per day".
- Why: the limit rises from 500 to 1,000 and then falls to 50 without a stated change in policy.
- Fix: one limit, or name the policy change.

### P9. "Days since Black Friday" contradicts the event's own minDay

- `src/sim/events/mirror.ts:1262` (`us-deaths-1k`, minDay 14) and `:1280` (`us-deaths-10k`, minDay 20).
- Quote: "The currency vector has been live for 28 days since Black Friday" / "in circulation for 37 days".
- Why: the first can fire on day 14 with text claiming day 28; the second on day 20 claiming day 37.
- Fix: derive the figure from `ctx.day` or drop the number.

### P10. More deaths than adverse events

- `src/sim/events/mirror.ts:791` (`rumour-correction`).
- Quote: "12,400 doses administered, 31 adverse events, 47 deaths by week 3".
- Why: if the deaths are in the vaccinated cohort they should be inside the adverse-event count; if all-cause, the text does not say.
- Fix: label the 47 as all-cause deaths.

### P11. Strain thresholds for testing/playtesting

- `src/lib/condition.ts`: { strained: 30, critical: 60, collapsed: 90 }
- `src/sim/severity.ts`: `TRUST_RECOVERY_STRAIN = 60`
- Note: strain thresholds are kept in mind during testing/playtesting. The trust-recovery mechanism (0.01/day when strain < 60) and the strain bandings (30=strained, 60=critical, 90=collapsed) define the pressure-ladder dynamics. No threshold retuning required at this stage.

## Voice drift by file

**01-bank-notes.ts.** A found-document chapter: triage notes, a cash-processing floor, a courier manifest, a Herald Square memo. The human fragments are clipped, sensory and mostly under 100 words; the analyst entries are the opposite - 130-word essays opening with "Unknown:" and closing with "Immediate actions". The clash is between a writer who trusts objects and a writer who trusts briefing prose; `BNK-ANL-012` even sounds like a later chapter's analyst, naming Amherst and hedging the origin while the first cluster is still unexplained.

**02-seal.ts.** The most bureaucratic file: shelter orders, airport notices, guard mobilization, bed counts, ward diaries. Human documents dominate and are strong when they are forms with a margin note (the 311 log, the transit bulletin). The analyst entries are terse and carry no evidence tiering at all (0%), which already separates them from chapter 05. `SEL-ANL-004` ("Perimeter reopens") is an end-of-outbreak essay sitting in the first week, and `SEL-DOC-028` reads like an analyst tally wearing a human attribution.

**03-dark-zone.ts.** Two voices share one chapter: clinical ledgers with ratios and percentages ("43 arrests... 3.9 to 1") and intimate first-person notes (the clinic on Farley, the trader's list). The ledger entries are cool and numeric; the notes are lyrical and typo-prone in a deliberate way. The seam shows where an analyst entry summarises a document with a different count (the 13/14 crossings) or where the prose switches from "the desk" to "I" inside one register.

**04-collapse.ts.** The least even chapter. It has tight morgue and court logs, long analyst meditations, and three pairs of near-identical bodies - including two human-titled documents whose text is pure analyst essay. The rhythm swings from one-line intake entries to 120-word recommendations within a few entries, and the "Week 31" stamps pull a late-outbreak frame into the earliest collapse pages.

**05-response.ts.** The most technically formal analyst voice: 91% of entries carry evidence tiers and confidence language, and the vocabulary is trial-board, regulatory and cold-chain specific. The human documents (consent forms, Kandel's notebook, the dose queue) are quieter and better. The mismatch is chronological: `RSP-ANL-011` is a day-6 field note in a chapter about the months-long countermeasure campaign.

**06-aftermath.ts.** The most literary file, and the longest. Human documents are polished and image-driven - the wall of photographs, the parish list, the last trailer - while analyst entries alternate between dashboard terse ("Rt is above three, evidence moderate") and reflective ("What the archive cannot say"). It holds the corpus's best prose and its loosest bookkeeping: week labels, the twice-used 4,112, and the 3x/10x hospital ratio all live here.

**spine.ts.** The showpiece event chain: the longest analyst bodies (173 words on average), cinematic openings, rhetorical closers, and a 0% rate of the "Unknown:" hedge that the archive uses everywhere. Its voice is a briefing written to be read aloud. It clashes with mirror.ts, which covers similar thresholds in formula; several `lore` fields simply restate the body in a more literary tone.

**mirror.ts.** The threshold engine, and the most formulaic file: "X is at N. The evidence is... What is unknown... Recommend..." across 100 analyst bodies (85% use the unknown tick, average 109 words). The formula is a voice, and it holds until the block at lines 2147-2490, where the logic of the formula is abandoned (late events stamped act 1). It also mixes ISAC one-liners into the same array as 200-word essays, so the player meets two rhythms in one feed.

**ambient.ts.** A writer's notebook: short vignettes, found notices, radio transcripts and a few ISAC lines. Only six bodies are analyst-voiced, and they hedge less than the archive (67% unknown). The prose is often vivid and occasionally unpolished - literal \n escapes, a roster that disagrees with its aftermath twin - which reads as an earlier or faster drafting pass than the archive chapters.

**decisions.ts.** The most consistent file: each entry is a decision brief with a stat block, two named options and a lore line, all in analyst voice (second person in 12%). The drift is within the form: some briefs spend 150 words of essay before the choice, and the stat block sometimes repeats a number (240 waiting, 5 hours) that the prose does not reconcile with the archive.

**dark-zone.ts.** Long-form narrative analyst: 175 words on average, named characters (Ines, Dahlia Reyes, Mrs. Achebe, Tomas, Elian), dialogue and scene-building inside entries attributed to "SHD containment desk". This is the largest register drift in the corpus - a novel chapter wearing a report header - and it clashes with the archive's Dark Zone entries, which are found papers and ledgers. It is also the most emotionally legible sequence in the game.

**utilities.ts.** Six analyst entries built on one scaffold; three close with a near-verbatim "The desk is moderately confident in the direction and little in the date." It avoids the "Unknown:" idiom entirely (0%) while hedging just as much, so it reads as a different desk from mirror.ts. The repetition inside one file is the tell.

**threads.ts.** Analyst assessments crossed with a literature review: real trials, real years ("December 2020", "January 2021", "2023", "COVID-19") are cited as evidence inside in-universe voice. The register is a policy memo, not a 2016 SHD desk, and it is the single biggest voice break in the corpus - confident, citation-dense and anachronistic at once.

**stories.ts.** Curated "Canon" and "Containment" beats, each with a body and a lore paragraph. The bodies alternate between human documents and analyst summaries, and the `lore` field often speaks in a more literary register than the body it annotates. It is cohesive by design, but it shares the corpus's weak spot for place metadata (Bellevue filed under the Bronx patch).
