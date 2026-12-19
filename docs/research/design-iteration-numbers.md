# Design iteration numbers

Measured reports for the design study. Every table is reproducible from the script named; none is a gate.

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

These numbers are the baseline for the redesign tasks (trust recovery, strain normalisation, cash
and vaccine channels). They are appended to, never overwritten, when a prototype changes the model.
