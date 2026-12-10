# Pandemic Measures Evidence Base Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one sourced evidence base on how real pandemic measures performed, when they were started, how movement changed, and how states and citizens reacted, so the simulator's values and future features rest on evidence rather than intuition.

**Architecture:** Research only. Each task is one research subagent working from a brief, producing one committed markdown report under `docs/research/pandemic-measures/`. Raw downloads stay in the git-ignored `.research/`. A final synthesis maps each evidence area to a possible game avenue. No product code changes in this plan.

**Tech Stack:** Web search and fetch, the existing `.research/` corpus, markdown deliverables.

**Spec:** This plan implements the partner's in-conversation brief (2026-12-10): "research actual statistics and impacts of measures taken around the world during pandemics... different factors, events, responses and civic reply... how travel/movement changed after restrictions... which countries had severe reactions." No separate spec file exists.

## Global Constraints

- Every quantitative claim carries a source URL and a confidence label: High (primary agency or peer-reviewed direct number), Medium (secondary or model-derived), Low (inferred or assumption).
- Distinguish association from causal effect. State the study design (observational, natural experiment, model, RCT) next to each effect size.
- Cover every modern pandemic with usable evidence, 1918 onward: at least the 1918 influenza, 1957 and 1968 influenza, 2009 H1N1, SARS, MERS, Ebola and COVID-19, plus others where sources allow. A finding that exists only for COVID must say so.
- Timing is reported in days from a named anchor: first case, first death, detection, or declaration. Never just "early" or "late".
- Raw data files go to `.research/` (git-ignored). Only markdown summaries go to `docs/research/`.
- Do not modify the existing files in `.research/`.
- No changes to `src/`, `scripts/` or `docs/superpowers/` in this plan.
- Every task ends with its report committed.

## Review Focus

1. An uncited or unreproducible number - a reader cannot tell where it came from.
2. A single-country or single-pandemic finding stated as universal.
3. "Measures started" conflated with "measures imposed" or with voluntary behaviour change.
4. Mobility numbers that mix government stringency with people's own choices.
5. Extreme state measures described without their documented human cost.

## Existing evidence inventory

Already gathered in the repo (fold in, do not re-research):

- `.research/human-behaviour.md`: contacts fell 73-82% in first COVID lockdowns; lockdown mobility effect loses 30.1% per 4 weeks (half-life ~54 days, full loss ~112 days); physical-distancing adherence -15% over 5-6 months while mask wearing rose; mask mandates cut 8-week incidence 29-43%, wearer efficacy ~40%; high trust roughly doubles compliance response; voluntary behaviour delivered 27-89% of the eventual lockdown mobility reduction; self-isolation adherence fell 66% -> 33-38% in three months; Rt reductions: schools+universities 38%, gatherings <=10 42%, <=100 34%, <=1000 23%, high-risk businesses 18%, most non-essential businesses 27%, additional stay-at-home 13%, common bundle 77%.
- `.research/travel-mobility.md`: Wuhan quarantine delayed China's epidemic 3-5 days; sustained 90% travel cuts delay <2 weeks unless transmission also falls (Chinazzi 2020); total border closures associated with Rt -0.6 (Poirier 2023); global air 4.8B passengers 2024; COVID air trough 4% of 2019, NYC subway 8% (Apr 2020); gravity calibration population elasticity 0.7-1.0, distance decay 0.7-1.5 air vs 2-3 commuting.
- `.research/virology-medical.md`: smallpox vaccine ~95% effective; quarantine models averted 44-81% of cases; mask interventions cut symptomatic seroprevalence 11% (35% at 60+); N95 vs surgical RR 0.81 for influenza-like illness; ICU strain adjusted OR 1.15-1.30 per category.
- `.research/money-banking.md`: bank run, deposit guarantee and bank holiday evidence behind the banking measures.
- `.research/imported-findings.ts`: NYC population and transit reference data from sibling sessions.

## File structure

- `docs/research/pandemic-measures/README.md` - index, method, confidence legend, executive synthesis.
- `docs/research/pandemic-measures/00-green-poison.md` - the fictional Green Poison / Dollar Flu canon dossier.
- `docs/research/pandemic-measures/01-existing-evidence.md` - the corpus above, consolidated with sources.
- `docs/research/pandemic-measures/02-npi-effectiveness.md` - effectiveness by measure.
- `docs/research/pandemic-measures/03-timing.md` - when measures were started.
- `docs/research/pandemic-measures/04-mobility-travel.md` - movement after restrictions.
- `docs/research/pandemic-measures/05-civic-response.md` - compliance, trust, protest, enforcement.
- `docs/research/pandemic-measures/06-severe-reactions.md` - catalogue of extreme state measures.
- `docs/research/pandemic-measures/07-country-matrix.md` - severity by country.
- `docs/research/pandemic-measures/08-game-mapping.md` - evidence to game avenues.

---

### Task 1: Consolidate the existing evidence

**Files:**

- Create: `docs/research/pandemic-measures/01-existing-evidence.md`
- Read: `.research/human-behaviour.md`, `.research/travel-mobility.md`, `.research/virology-medical.md`, `.research/money-banking.md`, `.research/imported-findings.md`

**Interfaces:**

- Produces: a single table `| Quantity | Value | Range | Unit | Source | Confidence |` grouped by theme (measures, adherence, trust, travel, medical, banking), plus a short "what is missing" list that later tasks consume.

- [ ] **Step 1: Extract** every measure-related number (effectiveness, adherence, timing, mobility, trust) from the corpus with its source URL and confidence, without re-searching the web.
- [ ] **Step 2: Verify** ten random rows against the source file they cite.
- [ ] **Step 3: Write the report** with the grouped table and the gaps list, and commit it.

---

### Task 1b: Green Poison canon dossier

**Files:**

- Create: `docs/research/pandemic-measures/00-green-poison.md`
- Read: `.research/virology-medical.md` (section 1 already covers the canon baseline)

**Interfaces:**

- Produces: `| Claim | Canon source | Confidence |` grouped by origin, strain and virology, transmission, symptoms and course, lethality, response and cure, and key people.

- [ ] **Step 1: Research** the fictional disease intricately: its origin and release (dollar bills, Black Friday), the engineered strain, incubation, transmission, symptoms, mortality, the antiviral and vaccine story, and the named characters, from in-game intel, the New York Collapse book, developer statements and the wiki.
- [ ] **Step 2: Separate** confirmed canon (in-game text, official material) from fan-wiki interpretation, and label each claim.
- [ ] **Step 3: Compare** canon with the simulator's `canon` preset values, and write the report, then commit it.

---

### Task 2: NPI effectiveness by measure

**Files:**

- Create: `docs/research/pandemic-measures/02-npi-effectiveness.md`

**Interfaces:**

- Consumes: the gaps list from Task 1.
- Produces: `| Measure | Rt / incidence effect | Range | Study design | Pandemic(s) | Source | Confidence |` for school closure, workplace closure, gathering limits, mask mandates, isolation/quarantine, lockdown/stay-at-home, travel restrictions, vaccination, and hospital surge.

- [ ] **Step 1: Research** meta-analyses and landmark studies (e.g. Flaxman et al. Nature 2020; Brauner et al. Science 2021; Bo et al. Lancet 2021; Cochrane mask reviews; 1918 St Louis vs Philadelphia; Ebola ring vaccination trials) with web search and fetch.
- [ ] **Step 2: Cross-check** each headline effect against at least two independent sources, and note where they disagree.
- [ ] **Step 3: Write the report** with the table and a paragraph per measure on how much weight the evidence carries, and commit it.

---

### Task 3: Timing of measures

**Files:**

- Create: `docs/research/pandemic-measures/03-timing.md`

**Interfaces:**

- Produces: `| Country / city | Pandemic | Measure | Days from anchor | Anchor | Source |` plus a summary of typical lags by measure type.

- [ ] **Step 1: Research** when measures started (China's Wuhan lockdown, Italy, Spain, UK, US states, India, Brazil, Sweden, plus 1918 city responses, 2009 H1N1, SARS, Ebola).
- [ ] **Step 2: Verify** the anchors are consistent across rows (same definition of day 0).
- [ ] **Step 3: Write the report** with the table, typical lags, and how the sim's `responseLagDays` compares, and commit it.

---

### Task 4: Mobility and travel after restrictions

**Files:**

- Create: `docs/research/pandemic-measures/04-mobility-travel.md`

**Interfaces:**

- Produces: `| Restriction | Behaviour change | Range | Data source | Country | Source |` for lockdowns, curfews, border closures, flight bans, visa bans, and domestic travel limits, plus a section on voluntary vs mandated change.

- [ ] **Step 1: Research** Google/Apple mobility report analyses, flight-tracking numbers (IATA, OAG), border-closure databases, subway/transit ridership drops, and the delay-vs-containment literature.
- [ ] **Step 2: Separate** mandated from voluntary behaviour (e.g. before the order vs after) in every row where the data allows.
- [ ] **Step 3: Write the report** with the table and a section on what the sim's travel model currently captures and misses, and commit it.

---

### Task 5: Civic response, compliance and trust

**Files:**

- Create: `docs/research/pandemic-measures/05-civic-response.md`

**Interfaces:**

- Produces: `| Response dimension | Finding | Range | Country(s) | Source | Confidence |` for compliance, trust, protest, misinformation, enforcement and penalties, and a list of the strongest moderators.

- [ ] **Step 1: Research** surveys and studies on adherence, trust in institutions, protests against measures, fines and arrests, and vaccine hesitancy.
- [ ] **Step 2: Verify** each moderator claim is about the same outcome it names.
- [ ] **Step 3: Write the report** with the table, the moderators, and how they might become game mechanics, and commit it.

---

### Task 6: Severe state reactions

**Files:**

- Create: `docs/research/pandemic-measures/06-severe-reactions.md`

**Interfaces:**

- Produces: `| Place | Period | Measure | Legal basis | Documented impact | Source |` for the catalogue, plus a severity scale proposal.

- [ ] **Step 1: Research** the harshest measures: China's sealed-door home confinement and Wuhan lockdown, curfews and martial-law-like orders (Philippines, Peru, Honduras, El Salvador), India's 2020 lockdown and migrant exodus, Australia's hotel quarantine and lockdowns, Russia's "non-working" periods, and any documented abuses (detentions, fines, violence).
- [ ] **Step 2: Verify** each entry has a government or credible news/legal source, and state the human cost where documented.
- [ ] **Step 3: Write the report** with the catalogue table and a proposed severity scale (e.g. advisory -> mandatory -> seal-in), and commit it.

---

### Task 7: Country severity matrix

**Files:**

- Create: `docs/research/pandemic-measures/07-country-matrix.md`

**Interfaces:**

- Consumes: Tasks 3, 5 and 6.
- Produces: `| Country | Max stringency | Days at high stringency | Border policy | Enforcement | Outcome (deaths / 100k) | Source |` for at least 25 countries.

- [ ] **Step 1: Research** the Oxford COVID-19 Government Response Tracker (OxCGRT) stringency peaks and duration, border policies, and deaths per 100k for at least 25 countries, plus 2-3 non-COVID comparisons.
- [ ] **Step 2: Check** the matrix is internally consistent (a country with a lockdown has high stringency days).
- [ ] **Step 3: Write the report** with the matrix and a ranking of the most severe and least severe responses, and commit it.

---

### Task 8: Game mapping synthesis

**Files:**

- Create: `docs/research/pandemic-measures/08-game-mapping.md`
- Create: `docs/research/pandemic-measures/README.md`

**Interfaces:**

- Consumes: Tasks 1-7.
- Produces: `| Evidence | Sim value it could set | Feature it could become | Effort |` and the README index.

- [ ] **Step 1: Synthesize** every evidence area to (a) a value in `src/sim/interventions.ts` / `presets.ts` and (b) a possible future feature (measures catalogue, strain stat, trust system, event types, country scenarios).
- [ ] **Step 2: Verify** each proposed value cites its evidence row and each proposed feature names the smallest first version.
- [ ] **Step 3: Write both files**, with the README carrying the method, confidence legend, executive summary and links, and commit them.

---

### Task 9: Integration review

**Files:**

- Modify: the eight reports and README as found.

- [ ] **Step 1: Run the citation check:** every table row has a source and a confidence label; no uncited numbers in prose.
- [ ] **Step 2: Run the coverage check:** all six constraint topics appear (measures effectiveness, timing, mobility, civic response, severe reactions, country comparison) and all five Review Focus items are addressed somewhere.
- [ ] **Step 3: Reconcile** contradictions between reports, keeping both numbers and naming which source wins and why.
- [ ] **Step 4: Commit** the final set with `docs(research): pandemic measures evidence base`.
