# Guard militarization - progress ledger

Branch `design/iteration-dec19`, 2026-12-22. Goal: "militarized" stops being one boolean. Each Guard rung becomes an authority state the models read, with a stage-readable price and progressive irreversibility.

Baseline and every rung change are measured with the two existing scripts, run as
`~/.bun/bin/bun run --tsconfig-override tsconfig.app.json <script>`.
The baseline below was captured on a clean head before any change.

## Baseline - scripts/guard-ladder.ts (120 days, canon preset)

| policy      | seed | ended         | deaths   | peak load | trust end | strain end | active end |
| ----------- | ---- | ------------- | -------- | --------- | --------- | ---------- | ---------- |
| passive     | 7    | D120 running  | 50323016 | 30%       | 18%       | 0          | 63361229   |
| passive     | 42   | D120 running  | 51359191 | 30%       | 18%       | 0          | 65091677   |
| passive     | 1234 | D120 running  | 50926313 | 30%       | 18%       | 0          | 63650628   |
| jtf         | 7    | D46 collapsed | 266745   | 0%        | 7%        | 11         | 837942     |
| jtf         | 42   | D46 collapsed | 275604   | 0%        | 7%        | 11         | 858690     |
| jtf         | 1234 | D46 collapsed | 274793   | 0%        | 7%        | 11         | 854545     |
| ladder      | 7    | D28 collapsed | 38177    | 0%        | 5%        | 21         | 158899     |
| ladder      | 42   | D28 collapsed | 39374    | 0%        | 5%        | 21         | 164026     |
| ladder      | 1234 | D28 collapsed | 39307    | 0%        | 5%        | 21         | 163648     |
| federalOnly | 7    | D16 collapsed | 7907     | 0%        | 9%        | 23         | 46546      |
| federalOnly | 42   | D16 collapsed | 7917     | 0%        | 9%        | 23         | 47921      |
| federalOnly | 1234 | D16 collapsed | 8045     | 0%        | 9%        | 23         | 47764      |
| lmbOnly     | 7    | D12 collapsed | 4219     | 0%        | 3%        | 38         | 29093      |
| lmbOnly     | 42   | D12 collapsed | 4122     | 0%        | 3%        | 38         | 29772      |
| lmbOnly     | 1234 | D12 collapsed | 4259     | 0%        | 3%        | 38         | 29607      |

## Baseline - scripts/trust-recovery-experiment.ts

The A / B / C recovery options are parked product calls and were not changed; the table records where the current model stands.

| policy      | recovery    | seed | ended | reason    | trust floor | trust end | deaths  | contained |
| ----------- | ----------- | ---- | ----- | --------- | ----------- | --------- | ------- | --------- |
| containment | A (0/d)     | 7    | D43   | collapsed | 15%         | 15%       | 98,453  | no        |
| containment | A (0/d)     | 42   | D43   | collapsed | 15%         | 15%       | 101,320 | no        |
| containment | A (0/d)     | 1234 | D43   | collapsed | 15%         | 15%       | 101,359 | no        |
| containment | B (0.005/d) | 7    | D40   | collapsed | 15%         | 15%       | 76,368  | no        |
| containment | B (0.005/d) | 42   | D40   | collapsed | 15%         | 15%       | 78,364  | no        |
| containment | B (0.005/d) | 1234 | D40   | collapsed | 15%         | 15%       | 78,641  | no        |
| containment | C (0.01/d)  | 7    | D125  | survived  | 28%         | 100%      | 267,720 | no        |
| containment | C (0.01/d)  | 42   | D125  | survived  | 28%         | 100%      | 275,004 | no        |
| containment | C (0.01/d)  | 1234 | D125  | survived  | 28%         | 100%      | 274,705 | no        |
| guard       | A (0/d)     | 7    | D28   | collapsed | 5%          | 5%        | 38,177  | no        |
| guard       | A (0/d)     | 42   | D28   | collapsed | 5%          | 5%        | 39,374  | no        |
| guard       | A (0/d)     | 1234 | D28   | collapsed | 5%          | 5%        | 39,307  | no        |
| guard       | B (0.005/d) | 7    | D44   | collapsed | 0%          | 0%        | 207,332 | no        |
| guard       | B (0.005/d) | 42   | D44   | collapsed | 0%          | 0%        | 213,697 | no        |
| guard       | B (0.005/d) | 1234 | D44   | collapsed | 0%          | 0%        | 213,408 | no        |
| guard       | C (0.01/d)  | 7    | D49   | collapsed | 15%         | 15%       | 326,300 | no        |
| guard       | C (0.01/d)  | 42   | D49   | collapsed | 15%         | 15%       | 337,100 | no        |
| guard       | C (0.01/d)  | 1234 | D49   | collapsed | 15%         | 15%       | 336,349 | no        |

## Items

| #   | item                                                                     | status | commit  | evidence                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------ | ------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Three-line ledger (Now / After / Foreclosed) on every Guard rung preview | landed | b7cb989 | Preview text only; no model or balance change.                                                                                                                                                                                                                                                                                                  |
| 2   | Concave suppression: unrest reads the Guard stage                        | landed | a573dd9 | Proposed shape 0.55/0.72/0.86/1.0 of the 0.35 term = -0.19/-0.25/-0.30/-0.35. Both scripts reproduced the baseline tables row for row (the scripts measure deaths and trust, not the unrest read); the unrest unit test pins the concave order.                                                                                                 |
| 3   | Split LEGITIMACY (consent) from TRUST (competence) in the verdict        | landed | 5c3a48c | Consent = trust - 0.5 x coercion (proposed weight); rank now reads LEGITIMACY (consent) and TRUST (competence) as separate lines. Guard trust deltas unchanged: the competence dividend depends on the parked trust-recovery numbers.                                                                                                           |
| 4   | Real recall: one rung down over a transition at a public price           | landed | 2c98476 | Recall hands the line down one rung after 10 days: the JTF rung ends the deployment, higher rungs keep the lower stage, the battalion refuses. guard-ladder and trust-recovery tables are unchanged from the item-2 run: no scripted policy recalls.                                                                                            |
| 5   | Command-integrity readout and autonomous-Guard thresholds                | landed | 902ccdd | Command integrity = 100 - 45 x strain/100 - 35 x (1 - trust) - 5 x stage (proposed weights), printed in the systems strip as value and band. Two one-off events read the same bands: the checkpoint that moved (loose) and the line's own court (own agenda). guard-ladder and trust-recovery tables unchanged from the item-4 run.             |
| 6   | Renewing contracts: renewal event and incident cards                     | landed | a1b36d2 | renew-the-contract keeps the contractor rung at -0.03 trust / +2 strain; guard-renewal fires after 20 days on the rung with renew vs recall; two contractor incident cards and two renewal cards ride the existing branch follow-ups. guard-ladder and trust-recovery tables unchanged: the renewal window closes before the scripted LMB step. |
| 7   | Community compact: clinics, block committees, liaisons                   | landed | 5966745 | sign-the-compact is reassurance: +0.05 trust, -8 strain, no contact or Guard effect, so it cannot hold a door. The block-committee event at day 30 offers the compact or a Guard checkpoint; its branch ships two follow-up cards (clinic resupply, the committee asks for the door). guard-ladder and trust-recovery tables unchanged.         |
| 8   | Gate the LMB stage by a refusable chain                                  | landed | a81c7ac | guard-lmb now needs the contract term expired (30 days on the rung), command integrity below the strained band, and the guard-own-court incident on the record; refusal is a real recall one rung down, not a hold. Balance tables unchanged: the scripts issue directives directly.                                                            |

## Paths and shape sweep - 2026-12-22

The first guard-ladder table above is unchanged. The path runs below hold the clock (an order no longer auto-advances a day) and keep playing the aftermath past the run's first end, because the integrity events open at day 40+ and every Guard line collapses around day 26-46. Rank is the D120 verdict, so a collapsed run's rank is read after the verdict day and is harsh on purpose. Seeds 7 / 42 / 1234, canon preset, 120 days; `scripts/guard-ladder.ts` runs in 14.8s.

| policy        | seed | first end     | integrity min-max D40+ | events fired                                                         | rank   | trust end | strain end | deaths   |
| ------------- | ---- | ------------- | ---------------------- | -------------------------------------------------------------------- | ------ | --------- | ---------- | -------- |
| jtfStay       | 7    | D46 collapsed | 52-65                  | guard-mandate                                                        | D (33) | 0%        | 28         | 49787103 |
| jtfStay       | 42   | D46 collapsed | 52-65                  | guard-mandate                                                        | D (33) | 0%        | 28         | 50823637 |
| jtfStay       | 1234 | D46 collapsed | 52-65                  | guard-mandate                                                        | D (33) | 0%        | 28         | 50410988 |
| jtfRecall     | 7    | D41 collapsed | 60-66                  | guard-mandate                                                        | D (32) | 2%        | 0          | 53176910 |
| jtfRecall     | 42   | D41 collapsed | 60-66                  | guard-mandate                                                        | D (32) | 2%        | 0          | 54296206 |
| jtfRecall     | 1234 | D41 collapsed | 60-66                  | guard-mandate                                                        | D (32) | 2%        | 0          | 53831654 |
| federalStay   | 7    | D26 collapsed | 15-38                  | guard-contract, guard-own-checkpoint, guard-own-court                | D (31) | 0%        | 100        | 53076547 |
| federalStay   | 42   | D26 collapsed | 15-38                  | guard-contract, guard-own-checkpoint, guard-own-court                | D (30) | 0%        | 100        | 54222033 |
| federalStay   | 1234 | D26 collapsed | 15-38                  | guard-contract, guard-own-checkpoint, guard-own-court                | D (31) | 0%        | 100        | 53767190 |
| federalRecall | 7    | D26 collapsed | 20-38                  | guard-mandate, guard-contract, guard-own-checkpoint, guard-own-court | D (31) | 0%        | 100        | 53704374 |
| federalRecall | 42   | D26 collapsed | 20-38                  | guard-mandate, guard-contract, guard-own-checkpoint, guard-own-court | D (30) | 0%        | 100        | 54864481 |
| federalRecall | 1234 | D26 collapsed | 20-38                  | guard-mandate, guard-contract, guard-own-checkpoint, guard-own-court | D (30) | 0%        | 100        | 54402803 |
| contractLapse | 7    | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court, guard-lmb      | D (32) | 0%        | 100        | 52435467 |
| contractLapse | 42   | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court, guard-lmb      | D (31) | 0%        | 100        | 53564443 |
| contractLapse | 1234 | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court, guard-lmb      | D (31) | 0%        | 100        | 53121472 |
| contractRenew | 7    | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court                 | D (32) | 0%        | 102        | 51119004 |
| contractRenew | 42   | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court                 | D (32) | 0%        | 102        | 52216644 |
| contractRenew | 1234 | D26 collapsed | 10-26                  | guard-renewal, guard-own-checkpoint, guard-own-court                 | D (32) | 0%        | 102        | 51793189 |
| fullLine      | 7    | D26 collapsed | 5-26                   | guard-own-checkpoint, guard-own-court                                | D (30) | 0%        | 88         | 53997055 |
| fullLine      | 42   | D26 collapsed | 5-26                   | guard-own-checkpoint, guard-own-court                                | D (30) | 0%        | 88         | 55164322 |
| fullLine      | 1234 | D26 collapsed | 5-26                   | guard-own-checkpoint, guard-own-court                                | D (30) | 0%        | 88         | 54696575 |

Readings: recall at the JTF rung ends the run five days sooner and ranks lower than staying (D32 vs D33), with strain cleared; recall at the federal rung does not restore the chain (the mandate event re-fires) and ranks the same as staying; renewal keeps the battalion event from firing (the term restarts) at +2 strain end and a rank tie or better (32/32/32 vs 32/31/31); the full line reaches the "own agenda" integrity band (min 5).

### Shape sweep

`scripts/guard-shape-sweep.ts`, 3m46s. Suppression shapes: proposed 0.55/0.72/0.86/1.0, even 0.4/0.6/0.8/1.0, flat 0.7/0.8/0.9/1.0, steep 0.3/0.5/0.75/1.0. Consent weights: 0.25 / 0.5 (proposed) / 0.75 / 1.0. Contexts per rung: 9 (3 seeds x canon, low-trust 0.12, high-trust 0.70/0.65). Decision horizon D+45; policy runs at D120. Rung take rate = share of the 9 contexts where taking the rung beats declining on rank score.

All 16 shape x weight combinations printed the same clause table. At consent weight 0.5:

| shape    | jtf | federal | contract | lmb | no-Guard best | Guard best |
| -------- | --- | ------- | -------- | --- | ------------- | ---------- |
| proposed | 0/9 | 0/9     | 1/9      | 0/9 | S (100)       | A (78)     |
| even     | 0/9 | 0/9     | 1/9      | 0/9 | S (100)       | A (78)     |
| flat     | 0/9 | 0/9     | 1/9      | 0/9 | S (100)       | A (78)     |
| steep    | 0/9 | 0/9     | 1/9      | 0/9 | S (100)       | A (78)     |

Contract clauses (research brief 4.7):

| clause                         | target                  | measured                                                   | verdict |
| ------------------------------ | ----------------------- | ---------------------------------------------------------- | ------- |
| each rung taken                | 15-45% of runs reaching | jtf 0%, federal 0%, contract 11%, lmb 0% (9 contexts each) | FAIL    |
| no strategy over 50% pick rate | <= 50%                  | highest is contract at 11%                                 | pass    |
| no-Guard line viable           | rank B or better        | S (100) best; A (74-76) in the other containment contexts  | pass    |
| no-Guard not optimal           | Guard best > no-Guard   | Guard A (78) < no-Guard S (100)                            | FAIL    |
| every rung best somewhere      | >= 1 context each       | jtf 0, federal 0, contract 1, lmb 0                        | FAIL    |
| no rung a pure loss everywhere | not dominated in all    | none dominated on every metric in every context            | pass    |

The no-Guard line wins because its measures lapse: strain 0 at D120 with trust 90-100% (the low-trust best repeats public addresses while the weakest reservoir is under 0.2 - an established scripted policy, noted as an assumption). The Guard lines carry permanent strain (88-102) and end at 0-6% trust. The suppression and consent constants are not the cause: all four suppression shapes and all four consent weights give the same clause outcomes, so no constant was changed. The failing clauses are the rung's marginal value and the no-Guard line already being optimal, which is a trust-economy question, not a street-suppression or consent-weight one.

## Parked product calls (not decided here)

Trust recovery (0.005 / 0.01), strain threshold re-scale, cash run threshold, sealed names, share-code cap, wire ticker, archive shelf.
