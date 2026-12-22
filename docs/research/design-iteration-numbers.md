# Design iteration numbers

Sections 1-5 were measured before the activation reframe, at canon's old 10-infection start;
sections 6-7 were measured after it, at the 5000-infection activation start. Each section's script is
the source of its start state.

## 1. Does ordering help? (scripts/design-experiments.ts)

Method: `createSandboxStore` with a fixed seed, `PRESETS[preset]`, 120 days, four policies:
`passive` (no orders), `containment` (isolate D2, gatherings D4, schools D6, hard lockdown D8),
`legitimacy` (public address D2/D20/D40, surge when ward load > 0.5, isolate D10), `repression`
(Guard D10, compulsory inoculation D30, Dark Zone D40). The standard agency auto-response runs in
every policy. Deterministic, but chaotic: only differences of an order of magnitude are safe to read.

### Canon

| policy      | deaths (3 seeds)      | peak load | trust end | strain end |
| ----------- | --------------------- | --------- | --------- | ---------- |
| passive     | 1.22M / 2.10M / 2.17M | 1-2%      | 20%       | 0          |
| containment | 4.1k / 8.3k / 7.4k    | 0%        | 0%        | 0          |
| legitimacy  | 1.48M / 2.52M / 2.73M | 1-2%      | 16%       | 0          |
| repression  | 215k / 449k / 462k    | 0%        | 0%        | 741        |

### Smallpox-realistic

| policy      | deaths (3 seeds)   | peak load | trust end | strain end |
| ----------- | ------------------ | --------- | --------- | ---------- |
| passive     | 184k / 211k / 199k | 1%        | 28%       | 0          |
| containment | 8.9k / 9.7k / 9.4k | 0%        | 0%        | 0          |
| legitimacy  | 238k / 267k / 255k | 1%        | 32%       | 0          |
| repression  | 65k / 74k / 70k    | 0%        | 0%        | 741        |

### Reassurance variants (canon, 120 days)

| policy                                                      | deaths (3 seeds)   | trust end |
| ----------------------------------------------------------- | ------------------ | --------- |
| containment                                                 | 4.1k / 8.3k / 7.4k | 0%        |
| containment + address every 15 days                         | 2.0k / 3.6k / 3.3k | 16%       |
| containment titrated over a month + address below 20% trust | 2.5k / 4.3k / 4.9k | 16%       |

Caveat: the harness issues agency orders directly; the real game gates them through events' options.
It measures the model's economy, not the reachable strategy space. [E]

### Readings

1. **Contact measures work, at scale.** Four orders cut canon deaths ~300x and smallpox deaths ~20x
   against passive. The earlier 60-day sweep's "balanced does worse" was a weak heuristic, not the
   ceiling of play: a coherent early bundle dominates. [E]
2. **Legitimacy dies before the epidemic does.** Every effective policy ends at 0% trust; the
   passive and legitimacy policies keep 16-32% only by not bending the curve. Trust is spent in
   steps of 4-15 points per order and recovered 10 at a time by reassurance. [E]
3. **Repression is a high-cost middle path** in this sample: about half the passive deaths, zero
   trust, and strain ~741 (saturated) - the permanent orders' daily severity outruns the 0.25/day
   decay over four months. [E]
4. **The legitimacy-only policy is indistinguishable from passive on deaths.** Reassurance and bed
   surge alone do not change the trajectory; the contact measures do. [E]
5. **The strain readout needs a ceiling or a normalisation.** 741 is far past every condition
   threshold (collapsed at 90) and keeps growing; the number stops meaning anything after a month. [E/I]

## 2. The money route (canon, seed 42, 120 days)

| cashRouteMultiplier | active D120 | deaths D120 | max cash score | hoarding days | run days |
| ------------------- | ----------- | ----------- | -------------- | ------------- | -------- |
| 0 (off)             | 4.53M       | 2.04M       | 0.74           | 78            | 0        |
| 100 (canon)         | 4.69M       | 2.10M       | 0.74           | 78            | 0        |
| 400                 | 5.22M       | 2.30M       | 0.74           | 78            | 0        |
| 1000                | 6.57M       | 2.79M       | 0.74           | 79            | 0        |

Readings: the multiplier is a real dial for the vector's share (at 1000 the active count is 45% above the
cash-free run at D120), but the "run" regime is unreachable in the canon curve - the score peaks at 0.74
against a 0.8 threshold, and the deaths term saturates at 1e6 deaths. To make the run reachable, either
the threshold moves (~0.7) or strain/trust must weigh more. [E/I]

## 2b. Where would the cash "run" regime fire? (canon, seed 42, 120 days, multiplier 400)

| run threshold  | first run day | run days | hoarding days |
| -------------- | ------------- | -------- | ------------- |
| 0.80 (current) | never         | 0        | 78            |
| 0.75           | never         | 0        | 78            |
| 0.72           | D109          | 12       | 66            |
| 0.70           | D103          | 18       | 60            |
| 0.65           | D90           | 31       | 47            |

The regime is narrative and readout only: the fomite amplification is the continuous score, not the
band, so a threshold change does not change the epidemic - it decides whether the bank-run events and
the RUN word ever appear. 0.72 gives a late, short run (12 days); 0.7 gives a real one (18 days); 0.65
fires while the response still has room. [E]

## 2c. Vaccine channel A/B (canon, seed 42, 120 days, full bundle + massVax at 0.45 efficacy)

| channel                    | active D120 | deaths D120 | peak load |
| -------------------------- | ----------- | ----------- | --------- |
| contact (current default)  | 56          | 69          | 0%        |
| no vaccine                 | 56          | 69          | 0%        |
| susceptibility (prototype) | 37          | 49          | 0%        |

Under a full bundle the contact-channel vaccine is worth exactly nothing - its row is identical to
no vaccine - because the 0.78 bundle cap has already been spent. The susceptibility channel keeps a
real ~30% of the remaining deaths on the table. Both channels are real code: `RunConfig.vaccineChannel`
now defaults to "susceptibility" (product call, 2026-12-19), "contact" stays selectable, and the Rt
readout includes the protection everywhere in the same change. [E]

## 3. Dark Zone: system or set piece (text prototype)

The question (study 4.10): the zone is a permanent cordon with 60 archive entries and no internal
economy. Variant A gives it a minimal book; variant B keeps it a named cordon and stops growing it.

**Variant A - the gate books** (state updated daily inside the zone's patch):

| state           | range                  | rises                                       | falls                                               | read by                                                    |
| --------------- | ---------------------- | ------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------- |
| `contamination` | 0-100                  | +1 per 10k active inside per day (min +0.2) | -4 per supply spent; -3/day while a crew order runs | system strip: `DARK ZONE · CONTAMINATION 62 · GATE SEALED` |
| `supplies`      | 0-10                   | +2 per "send supplies in"                   | -1 per extraction; -0.5/day while the gate is open  | same line                                                  |
| `gate`          | sealed / supply / open | player orders                               | none (one-way per order)                            | same line                                                  |

Travel leak by gate: sealed 0 (today's cordon), supply 5%, open 25% into the surrounding boroughs.
Extraction decision: `pull the named out` spends one supply and removes 3 contamination; the order
charges its own trust and strain cost in the run (3 strain), not a book cost on top. `hold the line`
is a book input with no directive behind it yet: it changes nothing but the day's rise. No cast
rescue is wired - the order protects the block, it does not move a named person out - and that
stays a content decision.

Ends: contamination 100 = the zone is lost (cordon stays, surrounding contact +20% for 30 days);
contamination <= 20 for 10 days = stabilised (daily cordon strain halves, one archive entry).

Cost: one small engine state + 3 events + one readout line (M). Variant B costs nothing.

**A/B judgement**

| criterion | A                                                                    | B                     | winner |
| --------- | -------------------------------------------------------------------- | --------------------- | ------ |
| Clarity   | a new state to learn                                                 | one order, one effect | B      |
| Tension   | a live sub-game with a failure state                                 | static                | A      |
| Fairness  | a second failure state the player must watch                         | predictable           | B      |
| Cost      | M (~a day)                                                           | none                  | B      |
| SHD feel  | the wall as jurisdiction with its own books (the synthesis's borrow) | a label               | A      |

Verdict: A wins on tension and SHD feel, B on clarity, fairness and cost. Adopt A in its minimal form
(contamination + gate + one extraction decision). It shipped as `src/lib/dark-zone.ts`; the wiring
keeps the model's constants (one supply per delivery is spent, extraction spends one and removes
three, gate leak 0 / 5 / 25%) and maps the zone orders onto it: send-supplies delivers and sets the
gate to supply, pull-people-out extracts, tighten-the-seal runs crews and reseals, look-away opens.
A stabilised zone halves the cordon's daily strain; a lost zone spills 20% contact for 30 days.

## 4. Strain: what the ceiling means (clamp experiment)

Raw strain reaches several hundred in a repression run against thresholds calibrated to 100. Every
consumer already normalises it (trust drift `min(1, strain/100)`, unrest `clamp01(strain/100)`, cash
pressure saturating at 100, utilities `clamp01`, the condition thresholds), so the question "clamp,
normalise the display or re-scale" was measurable: run the same policy twice, clamping the engine's
strain at 100 after every day in the second run.

Canon, seed 42, 120 days, the repression policy (Guard D10, compulsory inoculation D30, Dark Zone D40):

| variant        | deaths | trust end | active end | strain end |
| -------------- | ------ | --------- | ---------- | ---------- |
| raw            | 523607 | 0%        | 1080748    | 551        |
| clamped at 100 | 523607 | 0%        | 1080748    | 100        |

The outcome is identical to the case. Clamping is behaviourally free: the decision is about the
number the player reads, not about play. The readout already prints "100+" past the ceiling, so the
remaining real option is re-scaling the thresholds (a balance change, still parked for the owner).

## 5. Trust recovery: what a passive legitimacy gain would buy

Every effective policy ends near zero trust; reassurance orders every 15 days hold it at 16% and
halve the deaths again. A hypothetical passive recovery, applied after each day only while strain is
under 60 (both reservoirs, capped at 100%), is a much bigger lever:

| recovery/day | trust end | deaths D120 | active D120 |
| ------------ | --------- | ----------- | ----------- |
| 0            | 0%        | 9501        | 17546       |
| 0.002        | 11%       | 7142        | 11296       |
| 0.005        | 49%       | 2399        | 2015        |
| 0.01         | 100%      | 522         | 159         |

This is a what-if with a feedback loop (higher trust -> fewer cases -> lower strain -> more
recovery), not a constant in the game, and the sweep is a report for the owner. It says the
economy's ceiling is set by whether legitimacy can recover at all, not by the size of the next
measure.

## 6. Activation: does the day-0 state change the shape? (scripts/activation-experiment.ts)

The frame question: SHD agents activate under Directive 51 into a city that has already failed, but
canon started at 10 infections on day 0. Canon passive, 90 days, three seeds, four day-0 states:

| start infections | seed          | deaths                | trust end | peak active           | peak load |
| ---------------- | ------------- | --------------------- | --------- | --------------------- | --------- |
| 10 (old canon)   | 7 / 42 / 1234 | 63k / 133k / 139k     | 24%       | 233k / 467k / 486k    | 0%        |
| 500              | 7 / 42 / 1234 | 2.12M / 2.26M / 2.26M | 24%       | 4.18M / 4.41M / 4.39M | 2%        |
| 5000 (new canon) | 7 / 42 / 1234 | 8.38M / 8.56M / 8.52M | 24%       | 12.8M / 13.1M / 13.0M | 5%        |
| 5000 - low trust | 7 / 42 / 1234 | 9.35M / 9.55M / 9.51M | 6%        | 14.9M / 15.2M / 15.1M | 6%        |

Readings: the shape is qualitatively the same at every start - exponential growth, the same 24% trust
end (6% with a lower start), no instant collapse. A higher start moves the outbreak earlier without
changing the regime, so the reframe is cheap on the epidemic axis and honest at a high start.

Decision: canon starts at 5000 (activation), 500x the old first-cluster start. The passive cost is
real - 90-day deaths go from about 133k at 10 to about 8.5M - and it is accepted: the premise is that
the agent arrives after the failure, not before it. No other re-tune.

A finding beside it: a titrated containment policy (isolate D5, gatherings D15, schools D25, lockdown
D35, reassurance below 20% trust) ends in collapse at D42 at 10, 500 and 5000 infections alike, trust
9-15%. The aggressive bundle collapses by D25 at every start too. The condition ladder, not the
epidemic, ends these runs: the 14-clear-day win is reachable in principle but no bundle tested so far
survives long enough to earn it. That is a measure-economy problem, parked with the trust-recovery
work.

The Green Poison parameters, the zero vaccine efficacy and the collapse lesson are unchanged.

## 7. Trust recovery under containment and the Guard ladder (scripts/trust-recovery-experiment.ts)

Measurement only, no default changed. At the 5000-infection activation start, two policies run
under three hypothetical passive recoveries applied to both reservoirs while strain is under 60
(the lever from §5): A none, B 0.005/day, C 0.01/day. Three seeds; the run stops when the condition
ladder ends it.

| policy       | recovery  | ended           | reason    | trust floor / end | deaths (3 seeds)   | CONTAINED |
| ------------ | --------- | --------------- | --------- | ----------------- | ------------------ | --------- |
| containment  | A · none  | D43             | collapsed | 15% / 15%         | 98k / 101k / 101k  | no        |
| containment  | B · 0.005 | D40             | collapsed | 15% / 15%         | 76k / 78k / 79k    | no        |
| containment  | C · 0.01  | D125 · survived | survived  | 28% / 100%        | 268k / 275k / 275k | no        |
| Guard ladder | A · none  | D28             | collapsed | 5% / 5%           | 38k / 39k / 39k    | no        |
| Guard ladder | B · 0.005 | D44             | collapsed | 0% / 0%           | 207k / 214k / 213k | no        |
| Guard ladder | C · 0.01  | D49             | collapsed | 15% / 15%         | 326k / 337k / 336k | no        |
| Readings:    |
1. **0.005/day does not rescue containment.** It ends at D40, three days before no recovery at all -
   the feedback loop (trust -> adherence -> cases -> strain) is chaotic at this scale, so this is a
   "no rescue", not a "worse". Only 0.01 survives the 120-day window, and only because recovery
   outpaces decay and trust reaches 100%. Its total deaths are higher because the run lasts three
   times as long; per day it is not worse.
2. **No variant reaches CONTAINED** (14 clear days) inside 120 days. The win needs a longer horizon
   or a lower Rt floor, not only trust.
3. **The Guard ladder's trap is not removed.** Every variant collapses: A at D28 (before the ladder
   even reaches its top stage), B at D44 ending at 0% trust, C at D49 at 15%. Recovery buys weeks and,
   at 0.01, a floor - not a way out.
4. The earlier 120-day Guard numbers were read past the collapse (the harness kept the model
   advancing after the verdict); this table stops at it. Both readings are honest, but the collapse
   day is the one a player lives.
   Decision: parked for the owner. The options are no passive recovery (today), a small one (0.005 -
   measured as no rescue), or a larger one (0.01 - the game's ceiling changes: trust can end at 100%).
   These numbers are the baseline for the redesign tasks (trust recovery, strain normalisation, cash and
   vaccine channels). They are appended to, never overwritten, when a prototype changes the model.
