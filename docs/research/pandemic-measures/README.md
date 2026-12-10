# Pandemic measures research

Research folder for Dollar Flu's measure, behaviour and response modelling. Nine reports, all dated 2026-12-10, written against the plan in `docs/superpowers/plans/2026-12-10-pandemic-measures-research.md`. No `src/`, `scripts/`, `.research/` or `docs/superpowers/` file was modified by any report.

## Index

- **00-green-poison.md** - canon dossier: Green Poison's origin, virology, transmission, lethality and response, and how `PRESETS.canon` compares with canon.
- **01-existing-evidence.md** - consolidated inventory of every measure-related number already in the repo corpus, with confidence normalised to High/Medium/Low.
- **02-npi-effectiveness.md** - per-measure Rt/incidence effects for school closure, workplace closure, gathering limits, masks, isolation/quarantine, lockdown, travel, vaccination and hospital surge, across pandemics since 1918.
- **03-timing.md** - measure-start lags in days from named anchors (first case, first death, detection), and what they imply for `responseLagDays`.
- **04-mobility-travel.md** - mobility after lockdowns, curfews, border closures, flight bans, visa bans and domestic limits; voluntary versus mandated change; delay versus containment; what the patch-tree travel model captures and misses.
- **05-civic-response.md** - compliance, trust, protest, misinformation, enforcement and vaccine hesitancy, ranked by moderator strength, with proposals for game mechanics.
- **06-severe-reactions.md** - the harshest state responses and documented abuses, and a proposed severity scale separating restriction (R0-R5) from enforcement (E0-E3), legality and coverage.
- **07-country-matrix.md** - 33-country COVID-19 matrix of OxCGRT stringency, duration, border policy, enforcement and deaths per 100k, plus non-COVID comparisons.
- **08-game-mapping.md** - maps every evidence area above to a concrete value in `src/sim/interventions.ts` or `src/sim/presets.ts` and to a future feature with its smallest first version and effort.

## Method

Each report states its own question, search and source set. The shared conventions: effects are reported with the study design and pandemic named; ranges are the range the source gave, not always a confidence interval; association is kept apart from causation; sim-internal claims cite file and line. Report 01 exports all of this into one `| Quantity | Value | Range | Unit | Source | Confidence |` inventory, and 02-07 build on it. Report 08 was written by reading reports 00-07 and the simulator source (`src/sim/interventions.ts`, `src/sim/presets.ts`, `src/sim/types.ts`, `src/sim/directives.ts`, with `engine.ts`, `travel.ts` and `auto-response.ts` for context), then citing each proposal back to the row it came from. No new web research was done for 08. Where a report proposes a number (for example 06's R-level strengths), 08 marks it as a placeholder to calibrate, not as an estimate.

## Confidence legend

The reports use three labels, normalised in 01:

- **High** - a primary agency statistic or peer-reviewed direct number, with the design stated (an RCT for a controlled effect, an official tracker or court document for a policy record). High means the number is well measured, not that a population-level NPI effect is causal.
- **Medium** - a secondary source, a model-derived estimate, or a peer-reviewed observational/quasi-experimental estimate. The direction is more reliable than the magnitude.
- **Low** - inferred, assumed, extrapolated, advocacy-sourced, or a single unverified source. Treat as a hypothesis.

Caveats that apply across the folder: almost all NPI estimates are associational because measures were introduced together and in response to the epidemic; COVID-19 supplies nearly all measure-effect, adherence, trust and protest evidence, so a 30%-CFR scenario is an extrapolation; self-reported compliance is an upper bound; and counts of detentions, fines or arrests are not comparable across legal systems.

Report 08 adds an effort scale for features: **S** (a constant, preset or copy), **M** (a new field plus engine wiring and UI), **L** (a new subsystem).

## Executive synthesis

1. **Bundled contact reduction works; single measures are smaller and conditional.** The common NPI bundle cut Rt by 77% (67-85); school closure 38% (16-54), gatherings <=10 42% (17-60), workplaces 18-27%.
2. **Masks are the most contested measure.** RCT meta-analysis is null to small (RR 0.95 ILI, 1.01 lab-confirmed), the Bangladesh RCT found 11% (35% at 60+), and mandate studies find modest growth-rate cuts.
3. **Vaccination has the largest and most replicated effects.** Smallpox ~95%, Ebola 100% in a ring RCT, COVID 89-95% against infection, but 1968 vaccine trials disagreed (one null, others 42-80%).
4. **Lockdown's size is disputed, not its direction.** Flaxman attributes 81% Rt reduction to lockdown; Brauner gives stay-at-home only 13% on top of other NPIs, and a published critique supports the lower attribution.
5. **Adherence is a decaying resource.** Lockdowns lose 30.1% of their mobility effect per four weeks, a ~54-day half-life, with full loss by day 112; full self-isolation adherence was only 42.5%.
6. **Trust correlates with compliance, but weakly and by target.** Meta-analysis rz = 0.11 overall (public-health trust 0.18 for vaccination, government trust 0.12 for compliance); adherence fatigue is the stronger moderator.
7. **Most behaviour change is voluntary.** US spring-2020 mobility fell ~60pp, of which legal orders explain only ~7pp (about 12%); Sweden, with no lockdown, changed about half as much as its neighbours.
8. **Travel measures buy time, not containment.** Wuhan bans delayed spread 3-5 days; 90% sustained cuts help little without >=50% transmission reduction; border closure was associated with Rt -0.62; 1918 island quarantines are the exception.
9. **Coercion is documented and severity is not effectiveness.** Peru's strict early lockdown ended with the highest excess-death rate among large nations; the Philippines recorded 100,486 arrests; restriction, enforcement, legality and coverage are separate axes.
10. **Timing is the clearest cross-pandemic lesson.** Once mortality is visible, responses cluster at ~13-14 days (COVID) and ~6 days (1918), so `responseLagDays: 14` is a defensible default and a range of 6-30 is more honest than one number.

## Reconciliations

Where reports disagreed, both numbers stay on record and one is chosen for calibration:

- **Trust.** The earlier corpus carried a "high trust roughly doubles compliance" figure. Report 05's meta-analysis (rz 0.11 overall, 0.18 for public-health trust with vaccination, 0.12 for government trust with compliance) is the better summary: the doubling figure is one study's slope of compliance against stringency, not a trust-level effect. Calibrate from the meta-analytic values.
- **Masks.** Report 02 finds RCT meta-analyses null to small, the Bangladesh RCT 11% (35% at 60+), and mandate studies modestly positive. For a mask mandate, calibrate in the 10-30% band, not the 40% wearer-efficacy figure.
- **Lockdown size.** Flaxman et al. attribute 81% of Rt reduction to lockdown; Brauner et al. give the marginal stay-at-home order 13% on top of other NPIs, and a published critique supports the lower attribution. Use 13% for a marginal order and 77% for the whole bundle.
