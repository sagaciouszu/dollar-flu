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

| #   | item                                                                     | status        | commit      | evidence                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------ | ------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Three-line ledger (Now / After / Foreclosed) on every Guard rung preview | landed        | b7cb989     | Preview text only; no model or balance change.                                                                                                                                                                                                                                                                                                  |
| 2   | Concave suppression: unrest reads the Guard stage                        | landed        | this commit | Proposed shape 0.55/0.72/0.86/1.0 of the 0.35 term = -0.19/-0.25/-0.30/-0.35. Both scripts reproduced the baseline tables row for row (the scripts measure deaths and trust, not the unrest read); the unrest unit test pins the concave order.                                                                                                 |
| 3   | Split LEGITIMACY (consent) from TRUST (competence) in the verdict        | landed        | this commit | Consent = trust - 0.5 x coercion (proposed weight); rank now reads LEGITIMACY (consent) and TRUST (competence) as separate lines. Guard trust deltas unchanged: the competence dividend depends on the parked trust-recovery numbers.                                                                                                           |
| 4   | Real recall: one rung down over a transition at a public price           | landed        | this commit | Recall hands the line down one rung after 10 days: the JTF rung ends the deployment, higher rungs keep the lower stage, the battalion refuses. guard-ladder and trust-recovery tables are unchanged from the item-2 run: no scripted policy recalls.                                                                                            |
| 5   | Command-integrity readout and autonomous-Guard thresholds                | landed        | this commit | Command integrity = 100 - 45 x strain/100 - 35 x (1 - trust) - 5 x stage (proposed weights), printed in the systems strip as value and band. Two one-off events read the same bands: the checkpoint that moved (loose) and the line's own court (own agenda). guard-ladder and trust-recovery tables unchanged from the item-4 run.             |
| 6   | Renewing contracts: renewal event and incident cards                     | landed        | this commit | renew-the-contract keeps the contractor rung at -0.03 trust / +2 strain; guard-renewal fires after 20 days on the rung with renew vs recall; two contractor incident cards and two renewal cards ride the existing branch follow-ups. guard-ladder and trust-recovery tables unchanged: the renewal window closes before the scripted LMB step. |
| 7   | Community compact: clinics, block committees, liaisons                   | not attempted |             |                                                                                                                                                                                                                                                                                                                                                 |
| 8   | Gate the LMB stage by a refusable chain                                  | not attempted |             |                                                                                                                                                                                                                                                                                                                                                 |

## Parked product calls (not decided here)

Trust recovery (0.005 / 0.01), strain threshold re-scale, cash run threshold, sealed names, share-code cap, wire ticker, archive shelf.
