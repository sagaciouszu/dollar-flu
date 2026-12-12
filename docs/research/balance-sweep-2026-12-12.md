# Balance sweep, 2026-12-12

Harness: `scripts/balance-sweep.ts`, deterministic, three seeds (7, 42, 1234), three presets, two policies. Run with `~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/balance-sweep.ts`. No tuning was applied to the disease presets in this pass.

## Contract under test

```text
For a first-time player on the canon preset over the first 60 days,
hospital load should cross 80% at least once,
at least one unrest event should be reachable by day 30,
trust should be recoverable from 0.25 with two or fewer orders,
and no single directive should cut contacts by more than 55% alone.
```

## Results (canon, 60 days)

| Policy          | First 80% load | Peak load | First unrest | Trust end | Deaths |
| --------------- | -------------- | --------- | ------------ | --------- | ------ |
| passive         | D23            | 2374%     | D14          | 28%       | 2.48B  |
| hold everything | D22            | 2515%     | D12          | 0%        | 2.71B  |
| balanced        | D24            | 2327%     | D14          | 32%       | 2.40B  |
| lockdown only   | D25            | 1170%     | D12          | 8%        | 1.28B  |

Other presets, 240 days:

| Preset             | First 80% load | Peak load | Deaths   |
| ------------------ | -------------- | --------- | -------- |
| smallpox-realistic | D199-201       | 241-273%  | 133-149M |
| mild               | never          | 1%        | 44-55k   |

Invariants:

- Single-directive contact reduction: lockdown 45%, gathering limit 34%, schools 22%, masking 17%, isolation 17%. All under the 55% cap.
- Recovery from 25% trust with two calming orders: 25% to 41%. The contract's recovery clause holds.

## Findings, ranked

1. **Canon is decided before the player can act.** Hospital load peaks over 20x capacity by day 23 and deaths reach billions in 60 days under every policy. Balanced play changes deaths by about 3% and peak load by about 2%. The management fantasy collapses into a spectator apocalypse.
2. **The other presets are inert in the short window.** Mild never leaves 1% load; smallpox-realistic first pressures hospitals around day 200. A player sees nothing to manage for three months.
3. **Trust barely responds to play.** It stayed at its starting 28% in every passive run. Only orders and a handful of events move it. The adherence loop's trust input is not closed by the outbreak itself.
4. **Unrest was a false alarm from the calibrated start.** With trust starting at 28%, the confidence event fired on day 12 in every preset. Fixed in this pass: it now needs strain 40 or trust below 25%, and unrest follows the outbreak (canon D14, smallpox D62, mild D225).
5. **Guard deployment is a true one-way door.** It cannot be lifted, it drains trust to zero in the sweep, and the occupied-city backlash repeats. Working as designed, but the permanent cost is steep enough that it should stay rare.

## Tuning proposal (one bundle, needs a decision)

Hypothesis: canon's transmission is tuned so high that capacity is irrelevant. Change one lever at a time and re-run the sweep:

1. `PRESETS.canon.params.r0`: 6 to 4.5 (the extrapolated value already in the codebase).
2. `initialInfections`: 500 to 50.
3. If still saturated, `hospFraction` 0.4 to 0.3.

Expected movement: first 80% load from day 23 to day 60-120, 60-day deaths down an order of magnitude, and a real spread between passive and balanced.

Rollback: revert the preset values; the sweep is a report and gates nothing.

Separately for trust: add a small daily trust drift from strain or deaths so bad outcomes erode legitimacy without an order. That is a mechanics change and needs explicit approval.

## What would change these conclusions

Playtests with first-time players, and telemetry on where runs end. The sweep proves the model is deterministic and the spread is real, not that the numbers feel right.

## Tuning applied after this report

The partner approved the bundle. Canon now runs R0 3.5 (smallpox range 3.5-6), 10 initial infections and a 0.3 hospitalised fraction, and legitimacy drifts down daily with social strain (0.0015 at full strain) and with sustained hospital overload for public health.

| Canon, 60 days  | First 80% load | Peak load | Deaths |
| --------------- | -------------- | --------- | ------ |
| passive, before | D23            | 2374%     | 2.48B  |
| passive, after  | D29            | 528%      | 880M   |
| balanced, after | D29            | 499%      | 829M   |

What moved: the first pressure day by six days, peak load by a factor of 4.5, deaths by two thirds, and balanced now leads passive by about 6% of deaths instead of 3%. What did not move: canon still saturates capacity and wipes out roughly a tenth of the population inside 60 days. That is the canon apocalypse working as designed, not a solved curve. Further flattening would need the incubation or the infectious period, both lore-backed, so the decision stops here.

Trust drift is visible in the long presets: smallpox-realistic ends at 24% trust passive against 20% balanced, because sustained restriction spends legitimacy. Canon passive has no restrictions, so no strain, so no drift; a deaths-driven drift term remains a proposal.
