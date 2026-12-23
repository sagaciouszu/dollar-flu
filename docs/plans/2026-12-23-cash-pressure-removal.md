# Cash pressure removal - implementation plan

> **For agentic workers:** execute the batches in order and tick the ledger as they land.
> Each batch keeps the full gate green before its commit.

**Goal:** Retire cash pressure as a variable: money keeps its canon role as the seed
vector (fixed fomite multiplier, bank-note archive family, bank relief orders) but no
longer produces a weighted score, a three-state regime, event gating or a disease
scaling factor.

**Architecture:** `src/sim/money.ts` keeps only the fomite constant and its evidence.
`disease.ts` scales the fomite term by the fixed `cashRouteMultiplier` and local
prevalence. The event runtime loses the cash-transition machinery and the three regime
events; the bank-run fiction that survives is carried by ordinary events gated on
legible state (deaths, relief measures) and by the canon story beat. The UI condition
ladder and the systems wall read only capacity, trust and strain.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright, Biome, bunx.

**Spec:** session brief, 2026-12-23. Design direction from the user (authority on the
fiction, not to be relitigated):

- "Cash should not be a variable."
- "The contagion only starts on money."
- "Humans are the primary transit though, only a few bills were ever contaminated to
  get it out there."

## Decision: REMOVE the ladder entirely (not display-only)

Evidence from this checkout:

1. The weights (deaths 0.5 / distrust 0.3 / strain 0.2), the thresholds (hoarding 0.45,
   run 0.8) and the relief credit (0.35) are self-declared placeholders with confidence
   "low" (`MONEY_EVIDENCE`, `src/sim/money.ts`).
2. The disease model consumes the continuous score, not the label
   (`src/sim/disease.ts`, `pFomite = CASH_FOMITE_K * multiplier * pressureFactor * prevalence`),
   so the three-state ladder carries no unique disease information.
3. The ladder's only real jobs are event gating (the `cashTransition` branch plus four
   dependent events) and one band in the UI condition ladder. Both are proxies for
   deaths, trust and strain that the game already reads directly.
4. The fiction says money is a fixed seed, not a gauge. A display-only score would keep
   presenting placeholder-weighted precision on the SHD wall for no player decision.

What stays: `CASH_FOMITE_K`, `cashRouteMultiplier` (canon 100), the bank-note
archive family, the `bankHoliday` / `depositGuarantee` orders and their real effects
(contact reduction, trust, events), and all canon bank-run prose.

What goes: `CashPressure`, `CashPressureInput`, `cashPressure`, `cashPressureScore`,
`cashPressureFactor`, `cashRelieved`, `CASH_PRESSURE_THRESHOLDS`,
`CASH_RELIEF_CREDIT`, the three weights, `STRAIN_SATURATION`, the `cashTransition`
event mechanism, the cash dimension of the condition ladder, the cash intro, the Cash
system cell and the cash columns of the decision sweep.

## Global constraints

- No threshold retuning: the ladder is removed, not rebalanced.
- SHD look and game voice preserved; no restyling, only content and readout removal.
- Deletions only when proven dead: `rg` every symbol before removing it.
- One conventional commit per batch on `master`, gate green before each.
- Gate (per batch, with `bunx`; bun lives at `~/.bun/bin/bun`):

```bash
bunx vitest run
bunx playwright test
bunx tsc -b
bunx biome check .
bunx vite build
~/.bun/bin/bun run scripts/check-bundle-size.ts
```

## Review focus

- **Cash route off** (most presets, `cashRouteMultiplier` 0 or absent): the fomite term
  must stay off and consume no draw; step output byte-identical (`money.test.ts`).
- **Cash route on, quiet patch**: no local outbreak means no fomite infections
  (`money.test.ts`).
- **Cash route on, active patch**: infections still rise with prevalence, and the term
  no longer moves with deaths, trust or strain (`money.test.ts`).
- **Relief orders**: guarantee/holiday must still change trust/contact and still fire
  their own events, but must no longer change the fomite term (`events.test.ts`).
- **Bank failure without a prior regime event**: fires on its own legible predicate
  (`events.test.ts`).
- **Phone width**: the systems wall without the Cash cell must still fit and pass the
  mobile spec (Playwright phone project).
- **Share codes**: `cashRouteMultiplier` still round-trips and no retired field leaks
  into the encoding (`money.test.ts`).

## Batch ledger

| batch | scope                       | gate evidence                                                                                                         | commit        | result |
| ----- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------- | ------ |
| 0     | baseline gate before edits  | unit 129 files / 1037 tests; Playwright 33; tsc clean; biome 0 errors (115 infos); build ok; bundle 1947.3 / 627.5 kB | -             | pass   |
| 1     | UI readouts                 | unit 129 / 1036; Playwright 33; tsc clean; biome 0 errors; build ok; bundle 1946.5 / 627.2 kB                         | `4b2c90d`     | pass   |
| 2     | event gating                | unit 129 / 1031; Playwright 33; tsc clean; biome 0 errors (111 infos); build ok; bundle 1941.4 / 625.8 kB             | `b9dab61`     | pass   |
| 3     | core route + ledger + sweep | unit 129 / 1028; Playwright 33; tsc clean; biome 0 errors; build ok; bundle 1939.8 / 625.3 kB                         | `f111139`     | pass   |
| 4     | docs                        | unit 129 / 1028; Playwright 33; tsc clean; biome 0 errors; build ok; bundle 1939.8 / 625.3 kB                         | (this commit) | pass   |

Plan commit: `56c2627`. Unit tests retired: 9 (cash ladder, cash event transitions, cash intro).

---

## Task 1: Retire the cash readout from the UI (batch 1)

**Files:**

- Modify: `src/lib/condition.ts`, `src/lib/__tests__/condition.test.ts`
- Modify: `src/lib/advisor.ts`, `src/lib/__tests__/advisor.test.ts`
- Modify: `src/lib/verdict.ts`, `src/stores/runStore.ts`
- Modify: `src/components/command/ConditionInstrument.tsx`,
  `src/components/command/useOrderProjection.ts`
- Modify: `src/components/period/useSystems.ts`
- Modify: `src/lib/labels.ts`, `src/components/sandbox/ControlsDialog.tsx`,
  `src/components/sandbox/AboutDialog.tsx`,
  `src/components/sandbox/__tests__/AboutDialog.test.tsx`

**Interfaces:**

- Consumes: nothing from other tasks; `money.ts` is untouched in this batch.
- Produces: `ConditionInput` without `cash`; `IntroRead` = `{ strain: number }`;
  `SituationReadout` without `cash` or `usDeaths`.

- [ ] **Step 1: Write the failing tests.**
  - `condition.test.ts`: drop `cash` from `base`; keep every existing expectation.
  - `advisor.test.ts`: replace the cash cases with
    `expect(firstIntro({ strain: 0 }, none)).toBeNull()` and
    `expect(firstIntro({ strain: 12 }, none)?.id).toBe("strain")`.
  - `AboutDialog.test.tsx`: expect the new copy
    `/no macro-economic model/i`.
- [ ] **Step 2: Run them to verify they fail.**
      `bunx vitest run src/lib/__tests__/condition.test.ts src/lib/__tests__/advisor.test.ts src/components/sandbox/__tests__/AboutDialog.test.tsx`
      Expected: FAIL - `cash` is still required by the types (tsc) and
      `firstIntro({ strain: 0 })` still returns the cash intro at runtime.
- [ ] **Step 3: Implement.**
  - `condition.ts`: drop the `CashPressure` import, `cash` from `ConditionInput`,
    `cash: "CASH PRESSURE"` from `CONDITION_CAUSES`, and the cash dimension in
    `dimensionsOf`.
  - `ConditionInstrument.tsx`: drop `cash`/`usDeaths` from `SituationReadout`, the
    `cashPressure`/`cashRelieved` call and the `activeKinds`/`money` imports if they
    become unused; pass no `cash` to `conditionOf`.
  - `useSystems.ts`: drop `cash` from the readout destructure and the Cash cell.
  - `useOrderProjection.ts`: drop the `cash` computation and the money import.
  - `runStore.ts`: drop `cash` from `conditionInput()` and the money import.
  - `verdict.ts`: drop the `cash` computation and the money import.
  - `advisor.ts`: `IntroRead` becomes `{ strain: number }`; delete the cash intro.
  - `labels.ts`: bank holiday - "Close the banks for 14 days. Withdrawals stop and the
    queues move to the corner stores; branches and queues carry their own cost. 1933
    lasted 9 days, Greece in 2015 about 21." Deposit guarantee - "Insure deposits beyond
    the $250K limit so a run stops. No direct contact effect; it steadies trust."
  - `ControlsDialog.tsx`: Money hint -> "The banknote seed and the banks".
  - `AboutDialog.tsx`: "no macro-economic model (the banknote route is a fixed seed and
    the bank orders are narrative), no hospital allocation".
- [ ] **Step 4: Run the tests to verify they pass**, then the full gate.
- [ ] **Step 5: Commit.**
      `git add -A && git commit -m "refactor(ui): retire the cash-pressure readout from the desk"`

## Task 2: Retire cash-regime event gating (batch 2)

**Files:**

- Modify: `src/sim/events/runtime.ts`, `src/sim/events/mirror.ts`,
  `src/sim/events/index.ts`
- Modify: `src/sim/model/archive/01-bank-notes.ts`, `src/sim/stories.ts`
- Modify: `src/sim/__tests__/events.test.ts`,
  `src/sim/__tests__/events-foundation.test.ts`,
  `src/sim/__tests__/event-timing.test.ts`,
  `src/sim/__tests__/mirror-thresholds.test.ts`

**Interfaces:**

- Consumes: money.ts untouched.
- Produces: `EventDef` without `cashTransition`; `EventMemory` without
  `cashPressure`; no `cash-pressure-*` event ids.

- [ ] **Step 1: Write the failing tests.**
  - `events.test.ts`: replace the cash-pressure tests with
    `it("fires a bank failure on deaths alone")` -
    `expect(idsFired(makeCtx({ usDeaths: 6_000 }), [])).toContain("bank-failure")` -
    and `it("fires the guarantee beat when the measure is enacted")` with no prior
    run: `expect(idsFired(makeCtx({ interventions: ["depositGuarantee"] }), [])).toContain("deposit-guarantee")`.
  - `event-timing.test.ts`: delete the cash-transition budget test.
  - `events-foundation.test.ts`: keep the court half of "carries the act onto instance
    and cash-transition records", drop the cash half, rename it.
  - `mirror-thresholds.test.ts`: delete the cash-regime transition test and the
    `cashPressure` parameter of the `memory` helper.
- [ ] **Step 2: Run them to verify they fail.**
      `bunx vitest run src/sim/__tests__/events.test.ts src/sim/__tests__/event-timing.test.ts src/sim/__tests__/events-foundation.test.ts src/sim/__tests__/mirror-thresholds.test.ts`
      Expected: FAIL - bank-failure still requires `cash-pressure-run`, and the guarantee
      beat does not fire without it.
- [ ] **Step 3: Implement.**
  - `runtime.ts`: drop the money import, `cashTransition`, `EventMemory.cashPressure`,
    `cashRegimeOf`, `regimeTracked`, `currentRegime`, `previousRegime`, `cashSeen`,
    the cash branch in `evaluateEvents`, the `cashTransition` exemption and the final
    memory assignment.
  - `mirror.ts`: delete `cash-pressure-hoarding`, `cash-pressure-run`,
    `cash-pressure-eased`; drop `requires: ["cash-pressure-run"]` from
    `bank-failure`, `deposit-guarantee`, `cash-bank-holiday`, `cash-guarantee-holds`.
  - `index.ts`: remove the three ids from `EVENT_ORDER`.
  - `01-bank-notes.ts`: remove the three ids from BNK-DOC-002 `unlocks.eventIds`.
  - `stories.ts`: remove `cash-pressure-run` from the canon `suppress` list.
- [ ] **Step 4: Run the tests to verify they pass**, then the full gate.
- [ ] **Step 5: Commit.**
      `git commit -am "refactor(sim): gate bank events on legible state, not a cash regime"`

## Task 3: Retire the pressure score and factor (batch 3)

**Files:**

- Modify: `src/sim/money.ts`, `src/sim/disease.ts`, `src/sim/engine.ts`
- Modify: `src/sim/model/balance.ts`, `src/sim/__tests__/balance.test.ts`
- Modify: `src/sim/__tests__/money.test.ts`
- Modify: `scripts/decision-sweep.ts`

**Interfaces:**

- Consumes: UI and events already stopped importing the removed exports.
- Produces: `money.ts` = `MONEY_EVIDENCE` + `CASH_FOMITE_K`; `stepPatch` ctx =
  `{ seed, patch, day, contactModifier, cashRouteMultiplier? }`.

- [ ] **Step 1: Write the failing tests.**
  - `money.test.ts`: delete `describe("money pressure")` and the cash-transition
    describe; keep the multiplier, share-code and `stepPatch` fomite tests, dropping
    `cashPressureFactor` from every ctx. Keep "infects more as cash pressure rises"? No -
    replace it with `it("does not scale the fomite term by deaths, trust or strain")`:
    run 20 days with the same small outbreak and multiplier, once with a high-pressure
    engine config and once with a calm one, and expect the same susceptible count.
  - `balance.test.ts`: remove the threshold/weight/relief expectations; keep
    `cash.fomiteK` in every list it already appears in.
- [ ] **Step 2: Run them to verify they fail.**
      `bunx vitest run src/sim/__tests__/money.test.ts src/sim/__tests__/balance.test.ts`
      Expected: FAIL on the new invariance test (the pressure factor still scales the
      fomite term) and on removed-symbol imports once `money.ts` shrinks.
- [ ] **Step 3: Implement.**
  - `money.ts`: keep `CASH_FOMITE_K` and rewrite `MONEY_EVIDENCE` for that constant
    alone (placeholder, low confidence, "banknote seed, not a pressure gauge"); delete
    everything else.
  - `disease.ts`: drop `cashPressureFactor` from the ctx type and use
    `if (cashMultiplier > 0)` with `pFomite = CASH_FOMITE_K * cashMultiplier * prevalence`.
  - `engine.ts`: delete `cashPressureFactorFor`; pass `cashRouteMultiplier` only.
  - `balance.ts`: import only `CASH_FOMITE_K` and `MONEY_EVIDENCE`; delete the
    threshold, weight, saturation and relief-credit rows.
  - `decision-sweep.ts`: drop the cash metrics (`cash`, `cashPeak`, `cashMean`),
    their metric defs, the `cash` family and primary key (bank orders move to
    `outbreak`), the hoarding/run day counters and the money import; keep the cash-route
    share section.
- [ ] **Step 4: Run the tests to verify they pass**, then the full gate.
- [ ] **Step 5: Commit.**
      `git commit -am "refactor(sim): make the banknote route a fixed seed and drop the pressure score"`

## Task 4: Docs and ledger (batch 4)

**Files:**

- Modify: `README.md`, `docs/architecture.md`, `src/sim/utilities.ts`
- Modify: this plan's ledger.

- [ ] **Step 1:** README Money bullet -> "**Money** - the canon banknote seed: a fixed
      fomite multiplier on the cash route, the bank-note archive family, and the bank relief
      orders (deposit guarantee, bank holiday) that act on handling and trust."
- [ ] **Step 2:** `docs/architecture.md` -> "`money.ts`, `resources.ts`, `utilities.ts`:
      the banknote fomite constant, resources and the utilities ladder."
- [ ] **Step 3:** `utilities.ts` evidence note -> "Transposed from the former
      cash-pressure model: acute demand takes the deaths weight, deferred maintenance takes
      the strain weight, distrust keeps its own." (keep the rest).
- [ ] **Step 4:** Fill the batch ledger with gate evidence and commit hashes.
- [ ] **Step 5:** Final full gate, then
      `git commit -am "docs: record the cash-pressure removal"`.

## Gaps (documented, not fixed)

- The emergent hoarding/run/eased beats are retired. Canon keeps its bank-run beat
  (`canon-bank-run`, day 30) and the archive keeps the bank-note family. If a bank-run
  event is wanted again, it belongs on human behavior (contact/unrest), not on the
  fomite route.
- The run rung was reachable at extreme inputs in this checkout (the unit test drove it
  with 200k US deaths, trust 0.1, strain 80), but its weights were placeholders, so
  reachability was not evidence of a good model.
