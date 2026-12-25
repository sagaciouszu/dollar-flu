# Playthrough audit - progress ledger

Branch `design/iteration-dec19`, 2026-12-22. Goal: every system plays through end to end -
no softlock, no dead end, no NaN, round-trips exact, endings reachable - and fix what does not.

## Method

- Headless harness: `scripts/playthrough-audit.ts` drives whole runs through the real sandbox
  store, per day: a policy answers the open queue through `issueDirective` / `holdEvent`, the
  day steps once, and every stored aggregate is checked. After the first verdict the run keeps
  stepping (the aftermath is still the model) so event coverage spans the year.
- Policies: passive, holdAll, takeAll, balanced (triage by trust / load / strain), eagerEnd
  (takes an early-end offer), guardClimb (JTF -> federal -> contract -> LMB), darkZone (cordon
  on D31 plus the zone orders), vaccine (vaccine orders first).
- Every run also checks: share-code encode/decode against the start config, saved-scenario
  storage round-trip, the promise cap, and the run ledger entry. One replay per sweep re-runs a
  seed+policy and compares the day-by-day trace; one rewind replays 15 days from the start config.
- Browser pass: `e2e/playthrough.spec.ts` at 1280 and 390 - advance, open a file, issue from
  the desk and from a borough pin, share-code fixed point, save/load a start state, abandon to
  the verdict and rewind.

Run:

```
~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/playthrough-audit.ts
bunx playwright test e2e/playthrough.spec.ts   # PLAYWRIGHT_BASE_URL=http://localhost:5197 if a dev server is up
```
Knobs: `AUDIT_DAYS`, `AUDIT_SEEDS`, `AUDIT_PRESETS`, `AUDIT_POLICIES`, `AUDIT_VERBOSE`.

## Audit matrix

Sweeps behind it: 24 canon runs (3 seeds x 8 policies), 27 preset runs (9 presets x 3
policies), 180 census runs (3 presets x 20 seeds x 3 policies), all to D365; plus the 6 browser
tests. Failures recorded by the harness: 0.

| system              | invariant                                                                | evidence                                                                                                                  | result |
| ------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------ |
| engine day loop     | every step moves the clock one day and every run reaches a verdict       | 231 runs, 0 stalls; every run ended (collapsed or horizon); e2e advance and abandon-to-verdict                            | pass   |
| disease model       | every stored number finite and non-negative, every day, every run        | WORLD/US/NYC aggregates daily and every patch at the end, 0 breaches; `invariants.test.ts`                                | pass   |
| measures/directives | every order is issuable somewhere; no dead order                         | all 90 issued in `checkOrderUsability` (recall after a deploy, extraction after the zone books settle); offer census test | pass   |
| events/decisions    | no event blocks the clock; the queue is always answerable; promise cap 3 | 269 of 291 registry events fired; expired windows still holdable; cap checked daily, 0 breaches                           | pass   |
| Guard ladder        | all four stages reachable; recall, renewal, autonomy, integrity play     | sweep reached JTF, FEDERAL, CONTRACT, LMB; `guard-ladder.test.ts`; integrity-band events fired                            | pass   |
| Dark Zone           | cordon declares, books finite, every rung reachable                      | rungs holding, strained, critical, stable, lost; contamination/supplies finite every day; `dark-zone-*.test.ts`           | pass   |
| promises            | cap 3; opened, renegotiated, settled                                     | promises opened in play; `threads.test.ts`; no cap breach                                                                 | pass   |
| cash economy        | score finite; every regime reachable                                     | regimes normal, hoarding, run observed; `money.test.ts`                                                                   | pass   |
| vaccine             | every vaccine kind usable; protection finite                             | massVax, ringVax, mandatoryVax in force; `vaccine-arc.test.ts`                                                            | pass   |
| share codes         | encode/decode exact on every preset; a fixed point after one load        | start config round-tripped on every run; e2e load twice, code unchanged                                                   | pass   |
| save/load           | a saved scenario loads back; a rewind replays the same trace             | storage round-trip every run; rewind digest match; e2e saved start state + verdict rewind                                 | pass   |
| verdict/rank        | every run ranks; every ending reachable                                  | rank computed on every run (A-D); collapsed, horizon and abandoned in play; protected/contained not reached               | gap    |

## Gaps (documented, not fixed)

- **PROTECTED / CONTAINED endings** were never reached in 231 runs. Study 4.5 already records
  that PROTECTED usually lands after collapse and CONTAINED waits for the wave to burn out; both
  need the run to survive, which the parked trust economy prevents. Depends on a parked call
  (trust recovery) - left alone.
- **Event coverage 269/291.** Of the 22 never observed: `gov-trust-recovers-60`,
  `ph-trust-recovers-55`, `ph-trust-recovers-80`, `cash-pressure-run`, `cash-bank-holiday`
  depend on the parked trust/cash thresholds; the rest are chain one-shots or rare regime
  crossings (`rt-rebound-*`, `strain-relief`, `travel-rebound`, `banker-memo`'s chain,
  `retrial-unclaimed`, `vaccine-retrial-success`, `vaccination-queue`,
  `nyc-active-2m`, `pandemic-burnout`, `radio-call-in`, `teacher-diary`, `shipping-manifest`,
  `court-filing`, `cera-field-memo`). No event was shown to be dead; none is needed to play.
- **Dark Zone stable** did fire in the broad sweep (rungs include stable), so the narrower probe
  in the systems-integration ledger is a probe limit, not an unreachable state.
- **Stale harness scripts** (`balance-sweep.ts` reads the removed `directives`/`heldEvents`
  fields; `activation-experiment.ts` reads `Kpis.conditionId`; `decision-sweep.ts` passes the
  removed `militarized`). They are reports, not gates or play paths; left for their own pass.

## Parked product calls (not decided here)

Trust recovery (0.005 / 0.01), strain threshold re-scale, cash run threshold, sealed names,
share-code cap, wire ticker, archive shelf, Dark Zone budget.
