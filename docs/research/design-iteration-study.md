# Design iteration study - Dollar Flu

**Status:** living document, revision 1 (2026-12-19). Revised after each prototype batch.
**Scope:** the game at branch `design/iteration-dec19` (worktree `/home/sredshaw/Work/doller-flu-design`), all systems.
**Lens:** game designer - loop, clarity, tension, fairness, replayability - with a deliberately deeper pass on UI/UX.

## How to read this

Every finding carries an evidence tag:

- **[E]** evidence: I read it in the file named, saw it on the running board, or measured it with a script.
- **[I]** inference: my reasoning from evidence; plausible, not proven.

Prior research is synthesised, not repeated. Where the continuity audit, the dark-zone synthesis, the
pandemic-measures reports or the prose sweep already established something, I say so and cite them.
Agreements, disagreements and additions are marked.

## Revision log

- **rev 1** (start): full study of the branch.
- **rev 2** (after batches 1-3): telegraph lifetime strain; archive chronology rule; palette and
  ledger; balance experiments (containment vs trust, money dial).
- **rev 3** (after batches 4-6): severity per measure (and the Guard inversion it exposed); arrival
  live region; primitive A/B; Dark Zone text prototype; condition-settle motion.
- **rev 4** (after batch 7): width ladder consolidated, codex line, canon cash multiplier 400, strain
  display cap, Guard suppression 0.35; the one-page digest written.
- **rev 5** (the concept pass): every major surface concepted two or three ways in the Design Lab
  (13 surfaces plus the glyph language, ~40 built concepts), judged, and re-read. The instrument
  bands landed; the rest are parked with their options. The icon direction and the desk-line
  word-versus-mark judgement are recorded in the concept-pass section.
- **rev 6**: the owner's calls - canon end, Dark Zone, cash intent, vaccine, strain clamp, codex,
  share-code cap - and the Guard ladder acted on. The information-visibility rule is added.

## Method and sources

Read in this session: `docs/voice-bible.md`, `docs/content-canon.md`, `docs/continuity-audit.md`,
`docs/architecture.md`, `docs/architecture-audit.md`, `docs/prose-marks.md`,
`docs/content-overhaul-plan.md`, `docs/research/dark-zone-synthesis.md`,
`docs/research/pandemic-measures/README.md` and `08-game-mapping.md`, plus the sim, store, lib, kit and
period UI sources it cites below, and the eight e2e specs.

Run and measured: the dev server and the live board at D000-D003 (desktop 1440x900), the full vitest
suite (131 files, 1,056 tests, green), `scripts/balance-sweep.ts` (3 seeds x 4 presets x 5 policies,
60 days), `scripts/decision-sweep.ts` (running; results appended when it lands).

Outside research folded in and cited in the sections it sharpens: interesting-decision theory
(Meier; Hiwiller), dashboard information hierarchy (Dashboard Design Patterns), game onboarding
(BBC GEL; Idris), WCAG 2.2 (W3C) and the Xbox accessibility guidelines.

## What the prior research already established

- **Voice and prose.** The voice bible fixes three registers (ISAC machine, SHD analyst, human document)
  and five rules (assume ignorance, felt not filed, frantic but reasoned, clinical but personal, unified
  feel). The continuity audit found the corpus clean at the reference level (all ids resolve, no cycles)
  but with act-stamp inversions, duplicate archive bodies and anachronistic citations. `content-canon.md`
  records the decisions, and spot checks show they landed: `world-active-500m` is now act 4
  (`src/sim/events/mirror.ts:2147`), the daily sheet is 154 days in `06-aftermath.ts:578`, and COVID-19 is
  gone from `src/data/threads.ts`. [E]
- **Dark zones.** The synthesis separates what the game may borrow from Division canon (the wall as
  jurisdiction, checkpoints as SHD gates, rogue as a legal status) from what it must hedge (DC-62, exact
  dates, Hunter origins). This game's Dark Zone is a permanent cordon order, which is the "borrow"
  reading, not the fan-fiction one. [E]
- **Measures.** The pandemic-measures folder established the evidence base the simulator calibrates to:
  bundled NPIs cut Rt by 77% (67-85), masks are contested (10-30% for a mandate, not 40%), adherence
  decays with a ~54-day half-life, trust correlates weakly (rz 0.11), and most behaviour change is
  voluntary. `08-game-mapping.md` maps each to a concrete constant. [E]
- **Architecture.** The architecture audit records the gate as green at 1,056 tests, 33 e2e tests, a
  622.2 kB gzip bundle against a 660 kB budget. I re-ran the unit suite: green. [E]

## 1. What the game is

Dollar Flu is a single-player, turn-of-the-desk outbreak strategy game: you are the SHD analyst on the
New York outbreak desk, one layer of command between a deterministic epidemic simulation and the
agencies that act on it. You do not treat patients or drive anything. You read filings, price orders,
issue or hold, and live with the returns. [E: BriefingDialog.tsx; the running board]

The design promise, in the game's own words: "Keep the numbers, let the adjectives go" and "If you
can't say all four out loud, don't give it" (what it buys, costs, how long it takes, what it does to Rt).
That is a promise of _informed_ decisions, which is the interesting-decision criterion in the
literature - informed, consequential, genuinely difficult (Hiwiller, _Players Making Decisions_;
Meier's GDC 2012 framing of games as sets of interesting decisions). [E/I]

## 2. The loop

**Core loop** (minutes): `read the day's filings -> weigh the open file's orders -> issue (press or hold)
or hold the file -> the day resolves -> the wire reports the deltas -> a return is promised`.

**Watch loop** (hours-minutes): the watch head walks the day's tape hour by hour to the next stop - an
unread transmission, a promised return, or midnight - and midnight closes the day
(`src/store/watch.ts`, `src/lib/watch-line.ts`). Advance ("walk") is the primary clock action.

**Run loop** (a session): acts 0-5 across a 365-day horizon (`ACT_LABELS`, `src/sim/events/runtime.ts:96`;
`HORIZON_DAYS = 365`, `src/sim/interventions.ts:9`), ending contained, protected, at the horizon or
collapsed (`endReasonFor`, `src/lib/verdict.ts`).

**Meta loop** (across runs): a run ends -> the verdict ranks it S-D on lives, containment, legitimacy and
readiness and names the weakest line with a coaching note (`runRanking`, `src/lib/verdict.ts`) -> the
archive codex persists in localStorage (`src/lib/archive-unlocks.ts`) -> the next run starts with more
documents readable and a share code that reproduces this one exactly.

**Feedback map** (closed paths that matter):

| Loop               | Path                                                                       | Type                                   | Where                                       |
| ------------------ | -------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- |
| Epidemic growth    | more infected -> more active -> more hospitalised -> more deaths           | reinforcing until susceptibles deplete | `src/sim/disease.ts`                        |
| Voluntary response | deaths -> panic contact cut (cap 30%) and travel fall at full load         | balancing                              | `panicModifier`, `src/sim/engine.ts`        |
| Distrust spiral    | strain -> trust drift down -> adherence down -> more cases -> more strain  | reinforcing                            | `driftTrust`, `src/sim/severity.ts`         |
| Strain relief      | strain decays 0.25/day; reassurance eases it                               | balancing                              | `STRAIN_DECAY_PER_DAY`                      |
| Cash fomite        | deaths + distrust + strain -> cash pressure -> fomite infections -> deaths | reinforcing                            | `src/sim/money.ts`, `cashPressureFactorFor` |
| Overload           | ward load > 1 -> public-health trust drifts down -> adherence down         | reinforcing                            | `driftTrust`                                |
| Hospital ceiling   | surge raises beds, but load-dependent CFR ramp raises fatality             | balancing                              | `src/sim/capacity.ts`, `src/sim/disease.ts` |

The meta loop is knowledge, not power: unlocks make documents readable, never the simulation easier.
That is the right bridge for a game about understanding - it expands decisions instead of raising
numbers. [I]

## 3. Headline findings

What works:

1. **The core verb is reading, and the interface is built for it.** The desk metaphor, the file sheet,
   the watch cursor and the document forms (`src/components/period/*`, `src/components/shd/kit/*`) make a
   text-heavy game navigable. The SHD fiction is the interface's own logic, not a skin. [E]
2. **Numbers are previewed before they are committed.** The telegraph (`LiveBeat.tsx` OrderLadder), the
   amber ghosts on the instrument line (`InstrumentWall.tsx`), and the promise/preclusion projection
   (`PromiseLedger.tsx`) answer "what will this do" before the order is signed. [E]
3. **State is never colour alone, and accessibility is engineered, not asserted.** Severity carries an
   sr-only word beside the glyph (`TransmissionFeed.tsx`), the SVG boroughs are keyboard buttons with
   accessible names (`BoroughPlate.tsx`), hold-to-confirm is reduced-motion-safe and tolerates finger
   drift (`HoldButton.tsx`), a text-scale setting exists, and the e2e suite gates axe, 320px, landscape
   and 44px targets (`e2e/a11y.spec.ts`, `e2e/mobile.spec.ts`, `e2e/rail.spec.ts`). [E]
4. **Content is large and governed.** 282 events, 207 archive entries, 203 thread follow-ups, 86
   directives, 9 presets; document word budgets are linted (`src/sim/model/documents.ts`) and prose is
   checked against a voice bible and a canon decision log. [E]
5. **The evidence ledger is a first-class artifact.** Measure constants carry provenance (research,
   canon, placeholder) and confidence (`src/sim/model/measures.ts`), the balance table is visible in the
   debug dialog, and a test flags placeholders (`src/sim/__tests__/balance.test.ts`). [E]
6. **Consequences are persisted, not narrated.** Flags, scheduled returns, promises with owners and
   deadlines, and preclusion make a choice come back as a later file or a closed door
   (`src/lib/threads.ts`, `src/components/period/PromiseLedger.tsx`). [E]
7. **The verdict is a teaching instrument**, not a score screen: rank with its rubric documented, the
   weakest dimension, the next-run suggestion, the directive ledger with each order's 7-day outcome, and
   who paid. [E]

What does not work yet:

8. **Onboarding is a wall of text, and the opening is slow by design.** The briefing is seven sections
   read before the first move; the opening window admits one beat a day for eight days
   (`ACT_ZERO_WINDOW`, `src/lib/pacing.ts`), and the briefing itself admits "I won't pretend the opening
   is fast". [E]
9. **The order economy may punish engagement.** In the 60-day sweep, the "balanced" order-issuing
   heuristic did worse than doing nothing on deaths and trust in canon and smallpox-realistic [E:
balance sweep]. The agencies also act without the player (`src/lib/auto-response.ts`), so the player's
   marginal order competes with an automatic baseline while paying trust and strain.
10. **Trust is presented as one number with a slash** (`28 / 45`) while it is two reservoirs spent by
    different orders (`InstrumentWall.tsx`, `src/sim/resources.ts`), and the briefing says "the lower
    reservoir limits you", which is only true when both kinds are in play. [E/I]
11. **Containment by measures alone is mathematically out of reach early in canon.** The bundle cap is
    0.78 (`BUNDLE_REDUCTION_CAP`, `src/sim/interventions.ts`), so contact never falls below 0.22, and
    `patchRt` = R0 x S/N x modifier (`src/sim/rt.ts`) gives Rt >= 0.77 at R0 3.5 before immunity - above
    the 0.7 containment line. The CONTAINED ending waits for the wave to burn out. [E/I]
12. **The command palette does not command.** Ctrl/Cmd+K searches files, archive and presets only
    (`CommandPalette.tsx`); no order, no measure, no setting can be run from it. [E]
13. **Small but real interface defects**: the horizon verdict copy said "seven hundred and twenty
    days" against a 365-day horizon (`RunVerdict.tsx:41` - fixed); masks declared a rising adherence
    curve that nothing implemented (`adherenceCurve: "ramp"` - now implemented); eleven distinct CSS
    breakpoints across the stylesheets (still open). [E]
14. **The promise ledger mixes what is owed with what might be owed** - before an order is selected it
    previews the first option's follow-ups as "On sign" (`PromiseLedger.tsx`). [E]
15. **The headline Rt instrument ignored every measure.** `kpis(snapshot, "WORLD", params)` was called
    without the contact modifier in the instruments, the goals and the store, so the Rt on the board was
    R0 x S/N while the telegraph priced the modified Rt - two different Rt values on one screen, and the
    "Rt at or below 0.7 is containment" objective unreadable. Fixed in batch 9: Rt now carries the same
    contact modifier and vaccine protection everywhere, and the vaccine defaults to the susceptibility
    channel. [E]

## 4. System by system

### 4.1 The watch board

**Intent.** Make time something you read, not a slider: a head that walks the day's tape to the next stop,
so a day is a small narrative of quiet and interruption. [E: `src/store/watch.ts`, `src/lib/watch-line.ts`]

**What works.**

- The walk is the single primary action. "Advance" is disabled while a decision is open
  (`PeriodHead.tsx` via `useOpenUnissued`), so the board never lets you skip a decision by accident. [E]
- Midnight is a real stop: the day is reconciled, the head resets, and the walk reports the closed day.
  The watch owns only where the head stands, never run state (`useWatch` comment, `watch.ts`). [E]
- The year track doubles as a scrubber with arrow-key support and a "365 LEFT" readout
  (`TimeInstrument.tsx`); a PAST bracket and "Return to live" recover you from review
  (`NowBracket` in `LiveBeat.tsx`). [E]

**What doesn't.**

- The opening is a queue of near-identical low-stakes files (D000 information, D001 information,
  D002 priority) and the board admits it: "I won't pretend the opening is fast" (briefing). The act-0
  window admits one beat a day for eight days (`ACT_ZERO_WINDOW`, `pacing.ts`). [E] [I: a first-time player
has eight days of one-file-per-day before the game demonstrates its range.]
- Scrub-to-past is powerful and under-explained: the track looks like a progress bar, but it seeks the
  engine back and marks files PAST. Nothing in the footer says what a click will do until it happens. [I]
- The queue is the only inbox; there is no "mark all read" or filter by patch beyond the ATTACHED patch.
  At D002 the queue already holds 3 open files and "ONE OPEN AT A TIME" (`QueueColumn.tsx`). [E]
  Batch 14 added an ORDERS filter (files that ask for a decision, separated from pure reads) with a
  test; patch filtering and bulk triage remain open.

**Design opportunity.** An act-0 "guided first week" that teaches the desk's own loop (read one, weigh
one, watch one return) using the existing single-beat cadence, instead of a seven-section briefing.

**Prototype result (batch 10).** Built in the game as `DeskSlip`: one teaching note at a time in the
file dock during the opening week - READ when a file opens, WEIGH when an order ladder appears,
REMEMBER when a promise exists - each dismissed for good into localStorage, with the briefing kept as
the reference. The lab A/B had preferred the slips over the stepped overlay; this is that winner.
Three component tests cover the order and the dismiss.

### 4.2 Issues and decisions

**Intent.** Every decision is a file: read the page, see the price, issue or hold. Holds are priced,
not free. Returns come back through threads. [E: `FileSheet.tsx`, `LiveBeat.tsx`, `runtime.ts`]

**What works.**

- The decision anatomy is excellent: option rows with number, label, PRESS/HOLD, and a one-line price;
  a telegraph table with Rt before/after, the trust reservoir it spends, strain and condition after;
  a footer with the response window, commitment type and refusal reason (`OrderLadder`, `IssueBar`). [E]
- Irreversible orders require a 600 ms hold with a percentage readout, pointer capture, drift slop and
  keyboard parity (`HoldButton.tsx`); the e2e test drives real touch events with an 8 px drift
  (`mobile.spec.ts`). This is better than most shipping games. [E]
- The "0 No order" row states its price plainly: trust -7%, strain +3, "the situation continues".
  Holding is a decision with a cost, not a skip (`LiveBeat.tsx`, `HOLD_TRUST_COST` / `HOLD_STRAIN_COST`). [E]
- Response windows give decisions a deadline (`responseWindow`, `src/lib/deadline.ts`), and the file says
  when orders can no longer be issued while the hold remains available. [E]
- Triage tiers (interrupt / queue / log) with a configurable interrupt budget per category is a mature
  answer to interruption fatigue (`src/lib/triage.ts`). [E]

**What doesn't.**

- The telegraph projects the immediate strain delta only; a standing order's daily severity accrual
  (e.g. Guard deployment's ~1.9 strain/day) is not in the projection (`useOrderProjection.ts:88`). The
  biggest cost of a permanent order is invisible at the moment of choice. [E]
- Decisions cannot be re-opened once resolved; the queue can hold several open files while only one is
  read. There is no "read all" or triage-all affordance. [E `QueueColumn.tsx`]
- The option numbering is 1, 2, 0: the do-nothing row is last and zero-priced in the UI. It is thematic,
  but it makes "0" a hotkey for the most consequential fallback. [I]
- The hold cost is flat (-7% trust, +3 strain) regardless of stakes; a minor information file costs the
  same to hold as a collapse. [E]

**Design opportunity.** Show the _full_ cost of an order (immediate + projected daily accrual over its
lifetime) in the telegraph; let a hold's price scale with severity.

**Prototype result (batch 1-3).** The telegraph now carries "30D ≈ N" in the strain cell (inline variant
kept in the A/B; the footer variant lost because it sat one row away from the number it qualified).
Writing it exposed a deeper inconsistency: the projection reads severity off the _directive_, so the
same act previews differently through different orders - the unification in 4.3 is the real fix. [E]

### 4.3 Directives and measures

**Intent.** 86 named orders over 22 intervention kinds, each with a real-world evidence anchor, a
runged strength ladder, adherence fatigue and a severity profile. [E: `directives.ts`, `measures.ts`]

**What works.**

- The measure registry is the best-documented part of the codebase: every constant carries
  provenance, confidence and a source, and the comments explain the calibration (bundle 77%, masks
  10-30%, lockdown 13%/55% rungs). This is a model of evidence-led design. [E]
- Costs are principled: "every order carries a cost: a quarter of its positive effect" (`directiveCost`).
  Trust is per-reservoir (government for contact measures, public health for medical ones). [E]
- Severity separates restriction, enforcement, legality and coverage (`src/sim/types.ts`), so a curfew
  and a cordon are not the same kind of act even at similar contact reduction. [E]
- Permanent orders exist and scar the run (Guard, mandatory vaccination, Dark Zone), which gives the
  late game its irreversible choices. [E]

**What doesn't.**

- The same intervention ordered through different paths carries different severity: `deploy-guard`
  (agency order) has R3/E1/L2/C0.6 and accrues ~60 strain over 45 days, while `guard-the-cordon` (event
  order) has no severity profile and only a one-off 7 (`directives.ts:135`, `:260`; measured in the
  decision sweep). Two orders that both put troops on the street have incomparable hidden bills. [E]
  **Prototype result (batch 4):** severity is now inherited per measure (`severityForDirective`), and
  the unification immediately showed Guard deployment as a pure loss in the sweep - with its real
  strain, unrest rises (0.41 vs 0.30) instead of falling (0.12 before), because strain feeds unrest
  more than the militarised flag suppresses it. Decision (batch 7): the militarised suppression in `unrestOf` rose 0.25 -> 0.35 (tested). It makes
  troops more effective without erasing the strain signal, but it does not flip the sweep's verdict - the
  67.8 strain from daily severity still dominates. Lowering the Guard's severity is parked.
- Trust costs are large relative to recovery: a canon run in the sweep falls from 28% to 8% after one
  lockdown and never recovers within the run; reassurance restores +10% per use. [E sweep]
- 86 directives but no way to browse the catalogue: you only meet an order when an event offers it, and
  the archive does not index orders. Replay knowledge of the catalogue is not supported in the UI. [E/I]

**Design opportunity.** One severity source per measure (not per directive), so the same act costs the
same however it is ordered; a codex page for orders met and orders issued.

### 4.4 Statistics and balance

**Intent.** A deterministic SEIR + hospital engine calibrated to real epidemiology, with a balance
contract and evidence table, and readouts the player can act on. [E: `engine.ts`, `balance.ts`]

**What works.**

- The engine is deterministic and seeded; share codes reproduce a run; A/B compare exists. [E]
- The balance table in `balance.ts` is a complete manifest of every tunable with evidence
  (research / canon / placeholder) and confidence; the Debug dialog shows it. [E]
- The condition ladder turns six numbers into one legible state with a named cause and, where a trend
  exists, days to failure (`condition.ts`) - and it honestly refuses to project trust and strain
  because no history is kept for them. [E]
- The two objectives are graded from the same numbers the verdict reads (`goals.ts`), so the board and
  the after-action report cannot disagree.

**What doesn't (measured).**

- **Passive canon is survivable-ish at 60 days, but "balanced" play is worse than passive.** Sweep,
  60 days, 3 seeds: canon passive deaths 2,255 / 4,799 / 5,082; canon balanced 4,993 / 11,276 / 12,179,
  with trust 27% vs 28%. Smallpox-realistic passive 23.3-24.9M deaths; balanced 74.2-76.2M and peak
  load 114-119%. [E] The balanced policy is a crude heuristic (`scripts/balance-sweep.ts`), so this is
  not proof the game punishes play - but it is a warning that the order economy's trust and strain
  costs can dominate its epidemic benefit over a 60-day horizon. [I]
- **A coherent early bundle is enormously strong - and it zeroes trust.** 120-day experiment
  (`scripts/design-experiments.ts`, `docs/research/design-iteration-numbers.md`): isolate + gatherings +
  schools + lockdown from day 8 cuts canon deaths from 1.22-2.17M (passive) to 4.1-8.3k, and smallpox
  from ~200k to ~9k - but every effective policy ends at 0% trust. A "legitimacy" policy (address,
  surge, isolate) is indistinguishable from passive on deaths while keeping 16-32% trust. [E] So the
  game does reward play on the epidemic axis; the failure is on the legitimacy axis - trust is spent
  faster than it can be recovered. A reassurance variant does recover it: addressing the city every
  15 days holds trust at 16% and halves the deaths again (2.0-3.6k vs 4.1-8.3k), so the economy is
  playable - but its steady state is far below the 28% start. [E]
- **Strain saturates meaninglessly.** The repression policy ends at strain ~741 after 120 days, far
  past every condition threshold (collapsed at 90), because permanent orders accrue daily severity
  faster than the flat 0.25/day decay. [E] The readout needs a ceiling or a normalisation. [I]
- **The canon curve is an extinction curve.** Seed 42, no player: 4.69M active at day 120, 873.6M at
  day 210, peak hospital load 1,189% at day 200, 5.41B dead by day 300. The condition ladder would be
  collapsed long before. [E] This matches canon (Green Poison, 80-90% intended mortality) - but it
  means most canon runs end in collapse, not in containment, unless the player is very effective. [I]
- **The namesake vector is a minor term.** Cash-route share of active cases in canon: 1% at day 60, 3%
  at 90-120, 4% at 150, 5% at 180 (`decision-sweep` cash section). "Dollar Flu" is mostly respiratory
  spread with a money garnish. [E]
- **The cash "run" regime is nearly unreachable.** Score = 0.5*deaths + 0.3*distrust + 0.2*strain, with
  the deaths term saturating at 1e6 deaths. In the canon curve the regime reaches hoarding at ~day 258
  and never a run (`cash hoarding 258d run 0d`). [E] To run, you need strain >~14 or much lower trust -
  i.e. the money crisis is driven by your restrictions, not by the outbreak. [I]
- **Cross-context dominant options exist.** In the decision sweep, `surge-beds` dominates
  `open-hotel-wards` in every context, and `publish-the-weekly-count` dominates
  `hold-the-weekly-count` in every context; `share-the-doses` dominates `order-mandatory-vax` in all six
  contexts. These are not interesting decisions by the literature's definition (one option clearly
  better). [E sweep; I against Meier/Hiwiller]
- **Irreversible orders are priced as pure loss in every context**: mandating the booster, guarding the
  block, replacing morgue staff all lose on trust, strain, unrest and cash where chosen; only the Dark
  Zone is ever in a best set. If permanent choices are never worth it, the game's "what stays" promise
  is hollow. [E sweep + I]

**Design opportunity.** Re-price the order economy so that a well-played order is net-positive on
outcomes but costly on legitimacy (the theme). ~~Strengthen the cash route so the title's vector
matters in the back half.~~ Superseded by the owner's call (rev 6): cash is the ignition vector, not an
ongoing resource loop to tune.

**Prototype result (Task 3).** The balance report is `design-iteration-numbers.md`: at 120 days containment cuts canon deaths about 300x but zeroes trust; legitimacy-only is indistinguishable from passive; repression halves deaths at strain ~741. Addressing the city every 15 days keeps trust at 16% and halves containment deaths again. No constant changed from the report alone; the run threshold, cash multiplier and strain clamp are parked with their numbers. A later clamp experiment (numbers doc 4) shows clamping at 100 leaves deaths, trust and active cases identical - only re-scaling the thresholds would change play.

### 4.5 Progression by day, act and chapter

**Intent.** A 365-day horizon with a six-act dramatic structure behind the events, six archive chapters as the visible spine, and endings that can come early (contained, protected) or late (horizon, collapse).

**What works.**

- Ends have priority and meaning: collapsed > protected > contained > horizon (`endReasonFor`,
  `verdict.ts`), with an offer banner for earned early ends rather than an automatic stop. [E]
- The archive chapter is a real progression: each chapter unlocks from a first entry
  (`CHAPTER_UNLOCK_ENTRY`, `src/sim/model/archive.ts`) and only activated entries are visible
  (`visibleArchive`, `archive-view.ts`). [E]
- The horizon instrument names the next thing (failure, expiring measure, scheduled transmission)
  (`nextHorizon`, `horizon.ts`) - a good "what's coming" line.

**What doesn't.**

- Acts exist in the data (0-5, labelled Emergence..Endgame) but are never shown anywhere; `ACT_LABELS`
  has no consumer outside events. The player cannot feel the act structure except through content
  density. [E]
- PROTECTED needs 70% immune among survivors (`PROTECTED_THRESHOLD`); in a canon run the wave peaks
  around day 200+ (`decision-sweep` canon curve), so the threshold is reached only after most of the
  deaths - an "early end" that is usually later than collapse. [E/I]
- CONTAINED needs 14 zero-active days; with the 0.78 bundle cap and Rt floor ~0.77 at R0 3.5, zero
  active is unreachable early and depends on the wave burning out. [E/I: `patchRt` + cap]
- The daily cadence scales with outbreak size (1-3 beats/day, `cadenceFor`), so the busiest days - when
  the player most needs to act - deliver the most reading. There is no "desk overwhelmed" affordance
  other than the interrupt budget. [I]

**Design opportunity.** Expose acts as a quiet framing (archive section headers, a line in the verdict), so the authored structure is felt.

**Prototype result (batch 10).** The opening week now teaches in slips: `DeskSlip` shows one note at a time (READ, WEIGH, REMEMBER), dismisses for good, and the briefing stays available as reference. The guided-week A/B lab was not built, so variant B is the only one judged; A remains untested.

### 4.6 Events

**Intent.** 282 authored events: the spine (scripted story beats), mirror (threshold reactions to the numbers), ambient (vignettes), decisions (order briefs), dark-zone and utilities. Deterministic detectors file documents; some carry orders; some carry effects (trust, params, measures).

**What works.**

- The mirror file is a genuinely clever system: the same thresholds at many scales produce documents that feel authored at the right moment (deaths in tens/hundreds/thousands, world active, vaccine states), with repeat and instance support (`runtime.ts`).
- The cash regime has its own transition events (`cashTransition`), so a regime change is narrated.
- Content is quarantined by register and form: documents have kinds and word budgets (`documents.ts`),
  and the prose tests enforce the voice (`src/sim/__tests__/prose-register.test.ts`, `prose-gaps.test.ts`).
  The voice bible's "assume ignorance" rule is enforced by the continuity audit and canon decisions. [E]
- Decisions are authored with a stat block, two options and lore (`decisions.ts`), and each action must
  have a branch (`branch-contract.test.ts`). [E]

**What doesn't.**

- Event volume vs. reading budget: at 3 beats/day over 365 days the ceiling is ~1,000 beats; 282 authored
  events plus mirror repeats is the right order, but the act-0 trickle and the late flood are very
  uneven. [I]
- Some events are pure lore with no order, and the queue does not distinguish "read and close" from
  "decide" beyond severity. The walk stops at every unread event. [E]
- The mirror formula ("X is at N. The evidence is... What is unknown... Recommend...") is a voice, but
  the continuity audit found it formulaic across 100 analyst bodies; that is still true by design. [E
prior audit]

**Prototype result (batches 11-14).** One severity map now serves the feed, inbox, dossier and desk file (they had disagreed on the same severity's word and glyph); the queue filter row is ALL / ALERTS / ORDERS / RETURNS; the systems strip names a non-nominal utility's cause from the model's own words. Patch filtering and bulk triage remain open.

### 4.7 Archive

**Intent.** A six-chapter codex of in-world documents that doubles as the game's memory: entries are activated by events, read in an index or a graph, and persist across runs.

**What works.**

- The archive is the game's soul: 207 entries, three registers, provenance-tagged, cross-referenced by
  related ids, and searchable by id, title, body and subject (`ArchiveIndex.tsx`). [E]
- The graph view draws chapters as columns and edges between activated entries, with zoom, pan and a
  keyboard path; it never spoils a sealed entry (`ArchiveGraph.tsx`). [E]
- Cross-run persistence (localStorage) gives the meta loop a purpose that is not power. [E]
- Continuity work landed: act stamps, duplicate bodies and anachronisms were fixed per
  `content-canon.md` (spot-checked: mirror.ts:2147 act 4; aftermath 154 days; no COVID-19 in threads). [E]

**What doesn't.**

- Chronology sort is still wrong for at least two entries: `timelineOrder: 22` in `02-seal.ts:78` and
  `11.5` in `03-dark-zone.ts:91` sort late-chapter documents into Chapter I - the continuity audit's S14,
  only partly repaired. [E]
- The graph stops at 60 entries and tells you to search to narrow; on a mature codex that is most of it
  hidden (`GRAPH_ENTRY_LIMIT`). [E]
- The archive is read-only: no notes, no marks, no "what I concluded" - the player's own reading is not
  kept, though the game is about analysis. [I]
- Chapter summaries exist but chapters stay sealed until their first activation; there is no visible
  "six chapters, N read" map of the codex as a whole. [I]

**Design opportunity.** A codex overview (chapters as a shelf with read counts), a per-entry margin note the player can leave, and a graph that pages instead of truncating.

**Prototype result (batch 3).** Chronology is now chapter-first, then timeline (`archive-view.ts`): the
audit's S14 turned out to be a sort-rule bug, not two bad numbers - a single stray `timelineOrder` could
file a Dark Zone document inside Chapter I. The graph now pages instead of truncating at 60. Two UI
tests that encoded the old cross-chapter order were rewritten, which is the honest cost of a rule fix.
The codex shelf is deferred: the index already groups by chapter, and the shelf needs a decision about
naming sealed chapters (a spoiler risk). [E]

### 4.8 Threads

**Intent.** Choices persist as flags; flags schedule follow-ups; follow-ups can open promises with owners and deadlines; some returns are precluded by later choices. [E: `src/lib/threads.ts`, `PromiseLedger.tsx`]

**What works.**

- The model is pure and deterministic (no RNG in branches), so share codes reproduce the consequence tree. [E]
- Preclusion is real and legible in the ledger: "Precluded · By <order> · D<day>". This is the most
  Division-like idea in the game - choices close doors and the desk remembers.
- Promises have owners and deadlines and can be renegotiated or settled (`renegotiatePromise`,
  `settlePromise`); the queue shows the next due day.

**What doesn't.**

- The ledger previews the _first_ option's follow-ups before the player selects anything ("On sign"),
  and the alternative's as "If issued" - all in the same list as real obligations. The list mixes
  hypothetical and actual states with only a word to separate them. [E]
- Branch outcomes are chosen by `branchFor(directiveId, seed)` - deterministic but opaque: the same
  order in two runs of different seeds can promise different things, and nothing tells the player. [E]
- Threads grow unbounded; no cap or summary of "what is still open" beyond the ledger's count. [I]

**Design opportunity.** Separate the ledger into "Owed" and "If you sign"; show the branch's follow-up titles in the telegraph.

**Prototype result (batch 5).** The promise ledger is split into Owed and "If you sign", and the first option is no longer previewed by default (tested).

### 4.9 Map

**Intent.** A situation map that is also a scope selector: five real borough silhouettes, active counts, filed-event pins, and a scope key at phone width. [E: `BoroughPlate.tsx`, `SituationField.tsx`]

**What works.**

- Real Census-derived borough geometry drawn with d3-geo and topojson, as a hairline silhouette rather than a choropleth; the worst borough carries one dot, and the count line names all five. [E]
- Every SVG path is a keyboard button with a spoken name ("Brooklyn patch, 6 active, opens ..."), and at phone width the silhouette becomes a stamp with five 44px borough keys. The e2e tests tap them. [E `mobile.spec.ts`]
- The day-sweep animation is skipped under reduced motion (`useReducedMotion`), and an sr-only line explains the codes and names the worst borough. [E]
- Pins are filed events per patch; a borough with a pin opens its newest event instead of selecting scope - a sensible double duty. [E]

**What doesn't.**

- There is only one map: the NYC borough plate. At level 0 (WORLD) and 1 (US) the instruments read world/US aggregates but the map still draws New York; there is no in-game control to change level except an event's patch or a borough tap. The world-atlas and us-atlas geometry is imported only for centroids and travel. The README's "three-level sandbox" is true of the data model, not of the map experience. [E: `src/data/geo.ts`, `setLevel` callers]
- `src/data/nyc-basemap.json` is parked and unused (also noted in the architecture audit). [E]
- The dot marks the worst borough by active count but is not interactive; the pin dots are not focusable either. [E]

**Design opportunity.** Honour the three levels: a world/US scope built from the atlas geometry already shipped, or explicitly retire the level fiction in the copy.

**Prototype result (batch 10).** `ScopePlate` now renders the world, the US or the borough plate to match the level being read, from the atlas geometry already shipped, in the same hairline language; the wider plates are read-only figures, not fake buttons. The lab verdict was A at board width with B's scope label; the label is kept in the wider plates' scope line.

### 4.10 Dark zones

**Intent.** The Division's signature place, translated as a permanent cordon: contacts inside halve, travel nearly stops, strain accrues daily, and it cannot be lifted. [E: `darkZone` in `measures.ts`; `directives.ts` "Seal the Dark Zone"; briefing "What stays"]

**What works.**

- It is the right borrowing from the source material per the dark-zone synthesis: the wall as jurisdiction, not a villain lair. The order is irreversible and its description is honest about what it costs. [E]
- There is a content chain around it: 9 dark-zone events, a 60-entry archive chapter, a chain test (`dark-zone-chain.test.ts`) and dedicated directives (seal, supplies, pull the named, landing curfew, leave the zone). [E]
- The decision sweep finds declaring the Dark Zone is in the "best available" set of irreversible orders in all six contexts, despite losing trust, strain, unrest and cash - i.e. the least-bad permanent choice. [E sweep]

**What doesn't.**

- Mechanically it is one more contact modifier (0.5) inside the bundle cap, plus a travel term; the zone has no separate population, no checkpoints, no extraction, no rogue status - the parts of the Dark Zone the synthesis says a game may borrow. It is a lockdown with a name. [E + prior synthesis]
- Its archive chapter is large (32 entries of 207) relative to its mechanical footprint. [E]

**Design opportunity.** Give the zone a minimal internal economy (a gate, a contamination level, an extraction decision) or accept it as a named cordon and stop growing its archive.

**Prototype result (batch 6).** The text prototype in `design-iteration-numbers.md` §3 models the gate
books (contamination, supplies, a one-way gate, one extraction decision, two end states). A/B: A wins on
tension and SHD feel, B on clarity, fairness and cost. Adopted in principle - contamination + gate +
one extraction - and spiked as real code in batch 8: the pure model `src/lib/dark-zone.ts` (five unit
tests) with a working panel in the Design Lab (orders drive contamination, supplies, the gate's travel
leak, loss and stabilisation). It is now wired into the run (batch 14): the books advance while the cordon
stands, the zone's orders move them, the gate's leak is part of the cordon's travel scale, a
stabilised zone halves the cordon's daily strain, a lost one spills contact for a month, and the
systems strip prints the books. The two end states are priority events with their own archive
entries.

### 4.11 The vaccine arc

**Intent.** A multi-stage narrative-mechanical arc: a failed trial, a retrial offer, a trust-branched result, a credited efficacy ceiling, a misinformation wave, distribution that ramps below the player-directed campaign, and a booster question. [E: `vaccine-arc.test.ts`, `VACCINE_ARC_CEILING`, `src/sim/events/{spine,mirror,ambient}.ts`]

**What works.**

- The arc is genuinely gated and tested: it fires only on a 30-day campaign with an ineffective vaccine; it never edits a parameter on failure (it pauses the measure and takes trust); it credits the ceiling to readouts and gates nothing above it; it caps the misinformation wave so it cannot keep suspending the retrial (`vaccine-arc.test.ts`). [E]
- 45% ceiling / 30% provisional keeps the vaccine question open: partial protection that does not reach the NPI bundle cap. [E `interventions.ts`]
- Canon's `vaccineEfficacy: 0` makes the vaccine arc _the_ canon experience - mass vaccination does not work in the Green Poison world, which matches the source fiction. [E `presets.ts`]

**What doesn't.**

- Efficacy lives inside `combinedModifier` under the same 0.78 bundle cap as NPIs, so the arc's payoff competes with the measures rather than complementing them. At high NPI use the vaccine adds little. [E `interventions.ts`]
- The failure branch is trust-branched, but the player is not told which reservoir or threshold will decide it; the retrial "reads out after 60 days" - a long wait with little visible state meanwhile. [I]

**Design opportunity.** Give the vaccine its own channel (susceptibility, not contact), so the arc's value does not collapse under a full NPI bundle - and make the retrial's progress visible.

**Prototype result (batch 8).** Both channels now exist behind `RunConfig.vaccineChannel` (default
"contact", so nothing changed by default) and were measured on the same canon seed and bundle: the
contact channel's vaccine row is identical to no vaccine (56 active, 69 deaths at D120), while the
susceptibility channel gives 37 active and 49 deaths. The cap was swallowing the vaccine entirely.
Decision (batch 9): susceptibility is now the default (`RunConfig.vaccineChannel` undefined), with the
Rt readout updated in the same change (the instruments, goals, store, telegraph, engine and attribution
all include the protection); "contact" stays selectable for comparison and is exposed in the Design Lab
with both channels' live numbers.

### 4.12 Severity

**Intent.** Model the cost of coercion: restriction, enforcement, legality, coverage per order; daily strain; adherence fatigue shortened by hard restriction; unrest; trust drift. [E: `severity.ts`, `measures.ts`, `unrest.ts`]

**What works.**

- Four separate axes, not one "badness" number; strain accrues per day as coverage x (1+enforcement) x (1+restriction/5); severity at R3+ halves the adherence half-life (45 / 35 days). [E]
- Unrest is a read of strain, trust, active share and militarisation, not an authored counter (`unrestOf`). [E]
- Holding a decision costs trust and strain (`HOLD_TRUST_COST` 0.07, `HOLD_STRAIN_COST` 3). [E]

**What doesn't.**

- Severity was attached per directive, not per measure, so the same act had different severity through different paths (see 4.3). Fixed in batch 4; the fix exposed that repression now cannot even buy calm. [E]
- Restriction only bites the fatigue half-life at R3+; R0-R2 have no differential cost, so a mild curfew and a mask mandate fatigue identically. [E `fatigueHalfLife`]
- Strain's decay (0.25/day) is slower than a single day of a mid-severity order (~1/day), so permanent orders ratchet strain up with no real relief path beyond reassurance (-14) and the end of measures. [E/I]

Decision (batch 7): the strain instrument shows "100+" past the ceiling rather than a four-month
running total (every consumer saturates at 100 and the condition bands end at 90), so the readout stays
honest without changing the model. Clamping the engine itself is parked.

**Prototype result (batch 11).** Severity is inherited per measure and read through one map (`kit/severity.ts`) on every surface; success is a diamond so it cannot read as info. After unification, Guard deployment is worse on every axis including unrest - parked as a balance decision (unrest weight vs Guard severity).

### 4.13 Money

**Intent.** The canon vector as a pressure system: contaminated cash amplifies transmission as the outbreak grows; bank holidays and deposit guarantees buy calm; distrust and strain spoil the currency. [E: `money.ts`, `engine.ts` cashPressureFactor]

**What works.**

- The mechanism is clean and well-documented: score = 0.5 deaths + 0.3 distrust + 0.2 strain, thresholds 0.45/0.8, relief credit 0.35, fomite k with a per-susceptible daily probability. [E]
- The bank measures are cheap and thematic (bank holiday contact 0.08; guarantee confidence-only) and the guarantee measurably lowers cash pressure (sweep: 0.72 -> 0.37 at canon-d120). [E sweep]
- Regime transitions are narrated by their own events. [E `cashTransition`]

**What doesn't.**

- The title vector is a minority share of infections (1-5%) even in canon with the multiplier at 100. [E sweep]
- The "run" regime is nearly unreachable (never in the canon curve; hoarding at day ~258), because the deaths term saturates at 1e6 deaths and trust rarely falls below ~14%. [E/I]

**Prototype result (batch 3).** Measured at 120 days, seed 42: the multiplier is a real dial -
active at D120 runs 4.53M (off) / 4.69M (canon 100) / 5.22M (400) / 6.57M (1000), i.e. +45% at 1000 - but
the cash score peaks at 0.74 against the 0.8 run threshold in every variant, so a run never fires. The
vector can be made to matter by turning the dial; the regime needs a threshold or weighting change.
Decision (batch 7): canon's multiplier is raised 100 -> 400, the measured dial that takes the vector
from 1-5% to ~15% of active cases by D120. The run threshold stays 0.8 (parked: it is a pacing call). [E]

- The bank holiday/guarantee are almost always dominated by other orders in their decision context in the sweep (press-the-mint dominates guarantee-deposits in both trust contexts). [E sweep]

### 4.14 Utilities

**Intent.** A third infrastructure pressure: power, heating and plumbing each decay under demand, deferred upkeep and distrust; orders repair, requisition or share crews; failure raises contacts and cuts hospital capacity. [E: `utilities.ts`]

**What works.**

- Differentiated demand weights (power is load-driven, heating is upkeep- and deaths-driven, plumbing is hospital-driven) follow the archive's own analysis (COL-ANL-029), and the evidence note is explicit that every magnitude is a placeholder with no corpus number. [E]
- The systems strip gives one line (POWER · HEATING · PLUMBING NOMINAL) and the reading carries cause and integrity per system. [E]
- Orders are priced in trust and strain and have a real 30-day requisition reserve. [E]

**What doesn't.**

- The player-facing readout was a single status word per system; the cause line existed in the
  reading but the strip showed only rung words. Fixed in batch 13: a non-nominal system reads
  "FAILING · DEMAND", with the cause words taken from the utilities model itself (tested). [E]
- The model is transposed from money with placeholder evidence; it adds a fourth pressure to a game already carrying beds, trust, strain and cash. [I]

**Prototype result (batch 13).** A non-nominal system in the strip names its cause from the model's own words (`UTILITY_CAUSE_WORDS`) through a tested helper, so the strip and the ISAC line cannot name the same cause differently.

### 4.15 UI/UX (deep pass)

The interface is the game. I read the desk components, the kit, the dialogs and the archive, ran the
board at 1440x900 and 390x844, and measured the phone layout. This section judges it at the level of
hierarchy, flow, focus, motion and feel, and it is where I give the most detail.

#### The SHD feel

**What works.** The fiction is the interface's logic, not a skin. The language is the Division's own -
"SHD // ISAC", "OUTBREAK DESK, NEW YORK", "FOUO // SHD EYES", "ORDER RECEIPT", "MEMO · CLIPPED TO THE
STAMP" (`PeriodHead.tsx`, `FileSheet.tsx`, `EventDossier.tsx`) - and the layout behaves like a document
system: a mast, a situation field, desk lines, a wire, one open file in a dock, keys. Nothing is a card
inside a card; separation is hairlines and whitespace (`PeriodShell.tsx` doc comment). The orange
primary with semantic tokens, Borda display + Chakra Petch + Share Tech Mono, and the bracket/chevron
vocabulary read as SHD software rather than a themed dashboard. [E]

**What doesn't.** The one place the fiction turns into cosplay is density for its own sake: `hud-meta`
labels in tracked uppercase appear on nearly every row, so the genuinely important meta (AGE 24H,
WINDOW CLOSED) competes with decorative ones (SHD-7, FOUO, CONTROL ids). The eye has to learn which
small caps matter. [I; cf. dashboard research: hierarchy must follow attention and consequence]

#### Information hierarchy

**What works.**

- One place for the numbers. `SituationField.tsx` says it outright: "It is the only place the
  outbreak numbers are printed." The instruments (Rt, Active, Ward load, Deaths, Trust, Strain) are six
  glyph+label+value readings, with amber ghosts only while an order is selected (`InstrumentWall.tsx`). [E]
- The condition line, next horizon and systems status form one reading line under the instruments -
  orientation, then what changed, then what matters (the four-layer hierarchy the dashboard literature
  describes: orientation, change, significance, response). [E/I]
- The file sheet is a document with a fixed anatomy: severity head, identity line, SOURCE/FILED/PATCH/
  CONTROL fields, body, stats, desk assessment, links. A player always knows where they are on the page.
  [E `FileSheet.tsx`]
- Severity is one language across feed, inbox, arrival and dossier (`SEVERITY_META`,
  `TransmissionFeed.tsx`) and is never colour alone. [E]

**What doesn't.**

- The board rests on a strong claim - "nothing that another component also owns" - but the same facts do
  appear in several registers: queue count in the desk line, the queue page header and the wire tally;
  trust in the instrument line, the telegraph and the briefing. Some repetition is deliberate (state
  across surfaces), but it blurs what is authoritative. [E/I]
- Severity had two languages: the feed said INFO/WARNING/DANGER/SUCCESS with a dot for both info
  and success, while the desk file said Information/Priority/Critical/Resolved with a diamond for
  success (`TransmissionFeed.tsx` vs `periodChrome.ts`). Unified in batch 11 on one map
  (`kit/severity.ts`) with distinct glyphs; the plain words win because "PRIORITY" is also the flag
  for pivotal traffic, so the desk's vocabulary would have printed "PRIORITY · PRIORITY". [E]
- The same quantity could read differently in two places. Found and fixed in batch 10: the instrument
  line printed fractional people ("Active 20.82") while the wire, borough counts and verdict round to
  whole people. Also closed in batch 12: the compact number formatter existed twice - `compact` in
  the sim's event runtime and `formatCompact` in `lib/series` - so it now lives once in
  `src/sim/format.ts` and the lib re-exports it (a test asserts they are the same function, not two
  that agree). The unused `isac`/`worst` derivation in `useSystems` was removed: the strip groups
  every cell, and announcements belong to the arrival region and the condition readout, one per
  change. [E]
- The watch instrument (no file open) shows goals and Rt, while the instruments above already show Rt;
  the dock's default state repeats the field. [E]

#### The watch board

**What works.** The head/tape metaphor is coherent and implemented (`watch.ts`): the walk stops at the
oldest unread transmission, then at promised returns, then at midnight; the day closes and reconciles;
Advance is disabled while a decision is unissued; a PAST bracket and "Return to live" recover from
review; the year track has keyboard support. [E]

**What doesn't.**

- The year track looks like a progress bar but is a seek control. Its aria-label explains it; the
  visual does not. [I]
- The walk is the only way to move; there is no "skip this file" or "next unread" - you must open what
  the head finds. [E]
- Act 0's one-beat day (eight days) makes the board feel empty before it feels dense; the first order
  arrives at D002-D003 in the observed run. [E]

#### The issue/decision flow

**What works.**

- The full price is on the page: option rows (label, PRESS/HOLD, effect, cost, forecast), the telegraph
  (Rt, trust target, strain, condition), the commitment line, the response window and the refusal
  reason. This is the informed-decision criterion met concretely. [E `OrderLadder`, `IssueBar`]
- Irreversible orders hold: a 600 ms press with a live percentage, keyboard and touch parity, drift
  tolerance, reduced-motion-safe progress (`HoldButton.tsx`; `mobile.spec.ts` proves it with CDP touch).
  The confirmation ritual matches the fiction ("Hold to confirm") and the stakes. [E]
- The do-nothing row is explicit and priced, and after signing, a receipt prints the order, the file,
  the promise, the return and what it precluded (`Receipt`, `FileSheet.tsx`). [E]
- The issue bar is sticky inside the dock and stays in the viewport on a phone (`mobile.spec.ts`). [E]

**What doesn't.**

- The strain projection is immediate-only; the daily severity accrual of a standing order is hidden at
  decision time (`useOrderProjection.ts:88`). [E]
- The hold price is flat across files regardless of severity. [E]
- The order rows do not show the follow-up they will promise; the promise ledger does, but it is a
  separate page and it mixes hypotheticals with obligations. [E]
- After issuing, the file closes and the receipt prints - but the next file is not opened; the player
  must walk again. In a stacked queue this is an extra action per decision. [E]

#### Dialogs and popups

**What works.** `TerminalDialog` is consistent everywhere (briefing, command palette, settings, compare,
verdict, archive): Base UI Dialog, backdrop blur, a prompt header with a tick rule, ESC keycap, a
scrollable body that is keyboard reachable (the axe rule `scrollable-region-focusable` is handled with a
biome-ignored tabIndex), and a footer for actions. [E]

**What doesn't.**

- The dialog opens focused on the CLOSE button (`initialFocus={closeRef}`). Safe, but it means the first
  focused control is always the exit; for the briefing and verdict that is defensible, for any future
  decision dialog it would be wrong. There is one dialog component for both cases. [E/I]
- Dialogs stack (archive over board, compare over run menu) and rely on Base UI for focus return; the
  run menu adds a `finalFocus` hack to avoid restoring focus to a hidden item (`OperationsDeck.tsx`).
  It works, but it is a symptom that the menu/dialog stack is complex. [E]
- The command palette is navigation only: files, archive, presets. It cannot run an order, change a
  setting or open the briefing (`CommandPalette.tsx`). A "command" palette that cannot command is a
  naming promise it does not keep. [E]

#### The map

**What works.** The borough plate is a real map of real geometry, drawn as a hairline rather than a
heatmap, with one dot on the worst borough and one count line naming all five (`BoroughPlate.tsx`).
Every borough is a keyboard button with a spoken name, the phone gets five 44px scope keys, the day
sweep respects reduced motion, and an sr-only line explains the codes. Pins double as event openers.
This is the most accessible map I have seen in a hobby-scale game. [E]

**What doesn't.** There is only one map: at WORLD and US scope the instruments read the wider
aggregates but the plate still draws New York; level changes only through an event's patch, a borough
tap or a deep link (`setLevel` callers). The world and US atlas geometry that ships in `geo.ts` is
used for centroids, not drawing. The map is also small by design - `clamp(64px, 8vw, 110px)` in the
single-column layout, growing only at board width - so the "map hero" is mostly a scope widget. [E]

#### Desk lines and the bottom bar

**What works.** The desk lines are the system index in one row: Queue (count, oldest age), Promises
(count, next due), Archive (filed count), each a toggle for the dock page with `aria-expanded` and
`aria-controls` (`DeskLines.tsx`). The keys footer is generated from the same keybind table the app
listens to (`keybindsFor`, `PeriodKeys.tsx`), so it can never advertise a shortcut that does not exist -
a principle many games get wrong. Version and commit link sit at the right.

**What doesn't.** The footer is hidden below `sm` and replaced by a keycap sheet (`KeycapSheet`), so the
phone player has no persistent key hints; the touch UI is discoverable only by exploration. The
operations deck above it repeats order keycaps for the open file, so two strips of keys can appear at
once. [E]

#### Desktop and mobile layouts

**What works.** One breakpoint scale governs the board: at `min-width: 861px` the desk becomes a
two-column grid (map/field left, dock right at `clamp(380px, 32vw, 480px)`); at phone width the dock
takes the majority of the viewport - measured 77% at 390x844 with a decision open (the e2e floor is
55%) - and the chrome folds to a 48px mast and 55px keys. The e2e suite gates no page scroll at 320,
600, 860, 861, 1008 and 1280 widths, and at 320x568, 390x844 and 844x390 (`rail.spec.ts`,
`mobile.spec.ts`). [E] This is a genuinely responsive terminal, not a desktop app with a media query.

**What doesn't.** Eleven distinct max-width breakpoints live across `operational.css` and
`quiet.css` (380, 420, 480, 600, 620, 640, 760, 860, 1007, 1010, 1180) beside the named 1008 board
breakpoint and Tailwind defaults (`@theme --breakpoint-board`, `index.css`). Each was added for a
real case, but the set is a maintenance and consistency risk: two adjacent values (1007/1010) already
coexist. [E]

#### Focus and keyboard

**What works.** A skip link; Space as the one primary key (walk to the next thing, or stop/start the
clock); arrows for the year track and the archive list; 1-4 speed; Esc as a stack (archive, dossier,
map focus, selection - per the README); N and R for return-to-live and rewind; Enter to commit an order,
held 600 ms for standing orders; `aria-keyshortcuts` on the advance control; dialogs trap focus through
Base UI and open focused. [E]

**What doesn't.** The focus target on dialog open is the close button; the archive list uses arrow keys to move focus but the graph's buttons are only reachable by Tab; the year track's key handling is local (`ArrowLeft/Right`) and could collide with the archive when both are mounted. [E/I]

#### Accessibility

**What works.** axe is a CI gate on the board, the open file, the archive and two dialogs
(`e2e/a11y.spec.ts`); state is never colour alone; every icon button has a label; the phone targets
are 44px and tested; text can scale to 125% and the rail test asserts the header still fits; reduced
motion is honoured across the sweep, the pin flicker, the graph transform and the dialog fades. The
palette passes AA with room: foreground 15.4:1, muted 8.9:1, primary 6.7:1, warning 14.1:1,
destructive 5.9:1, success 9.6:1, info 10.6:1 against the background - all above 4.5:1 (computed from
the tokens in `index.css`). [E]

**What doesn't.** No gamepad/controller support (WCAG does not require it; a console-style player would);
no high-contrast mode beyond the dark theme; no screen-reader-specific live region for new arrivals that I
could find (the arrival beat uses animation and a last-arrival key; the status role exists on the receipt
and offer). [E/I] Against the skill's own checklists (Xbox GAG 101 text size, 102 contrast) the text-size
case is the weakest: 12px meta at 1080p is below the console guidance, though it meets the PC 18px rule
only at the body sizes.

Found in batch 10 and fixed at the recipe in batch 11: `.hud-meta` (muted-foreground at 0.72 opacity,
12px) and `.hud-meta-sub` (0.6) computed under the 4.5:1 floor on the default ground; the desk's own
stylesheets override opacity to 1 in the places the a11y gate visits, which is why the gate was green
while the kit recipe was not. Raised to 0.85 and 0.75 (effective ~0.64 and ~0.56), which keeps the tier
difference by opacity and tracking, and the `?proto` lab route is now in the axe gate so an unguarded
recipe use fails in CI.

#### Motion

**What works.** The motion budget is tight and deliberate: one 400 ms flicker on the newest feed row
only, no stagger on rows, a day sweep on the map, pin flicker, 150-200 ms eased transitions on the
archive plane and collapsibles, and every one has a `motion-reduce` counterpart (`TransmissionFeed.tsx`,
`BoroughPlate.tsx`, `ArchiveGraph.tsx`, `MapInstrument.tsx`). Nothing animates the numbers.

**What doesn't.** The SHD feel would support a little more purposeful motion at two places - the arrival
of a new file and the change of condition rung - and both currently relied on text change alone (plus
the flicker). [I]

**Prototype result (batch 6).** The condition readout now runs one 200ms settle per rung change (the
span is keyed by the condition id) and nothing under reduced motion - verified in `e2e/board.spec.ts`
by computed style. The arrival bracket's one-shot flicker was already there.

#### Typography and density

**What works.** Three faces with clear jobs (Borda display, Chakra Petch body, Share Tech Mono data), no
text below Tailwind's 12px `text-xs`, a user text-scale setting, and tabular numerals for every count. [E]
**What doesn't.** Almost everything is uppercase tracked micro-type; long prose sections (archive
entries, mirror analyst bodies of 100-170 words) are set in the same small data sizes as metadata, which
is tiring over a 365-day run. The file body uses larger prose sizes, but the feed and ledger do not. [I]

#### Libraries and component choices (honest evaluation)

- **React + Vite + Tailwind + DOM: keep.** This game is dense, text-first, decision-driven UI with a
  handful of small interactive regions. A canvas engine (PixiJS, Phaser, Three.js, Babylon, Kaplay,
  Excalibur) would take away text selection, the accessibility tree, native focus and the CSS design
  tokens, and buy nothing the SVG plate needs. PixiJS is a listed dependency and credited in the About
  dialog, but no source file imports it; the map is d3-geo + SVG. It should be removed (or the map
  reconsidered) - currently it is ~400 kB of install weight for a credit line. [E]
- **Base UI: keep.** It is doing real work (Dialog focus/stacking, Select, Collapsible) in 14 files, and
  its unstyled primitives match the SHD look. Radix/Ariakit would be a lateral move with a migration
  cost; there is no missing capability I found that justifies it. [E/I]
- **shadcn/ReUI: keep as the pattern layer.** The project's AGENTS.md rules and the installed `reui`
  components are part of how the UI is maintained; the SHD kit wraps them. No swap needed. [E]
- **Unused dependencies: remove.** `pixi.js`, `@dnd-kit/core`, `@dnd-kit/modifiers`, `@dnd-kit/sortable`,
  `@dnd-kit/utilities` and `@tanstack/react-table` are in package.json and imported nowhere in `src`
  (grep). They cost install time and bundle risk, not features. [E]
- **recharts: keep for now.** Two charts (the epidemic curve and the compare panel) use it; a hand-drawn
  SVG curve could be lighter and more SHD, but that is a later optimisation, not a current problem. [I]

**Primitive A/B result (batch 6).** One settings control built twice - Base UI Select vs a styled
native `<select>` - judged in the Design Lab: native wins on semantics, keyboard conventions, mobile
and code cost; Base UI wins on popup styling and SHD feel. Verdict: native for the four short-list
settings usages, Base UI where the popup carries rich item content. No swap made yet; the lab proves
it first.

**Prototype result (batches 5-12).** The command palette now runs the clock and desk actions and the open file's orders; a standing order is only selected there, never issued, so the palette cannot bypass the hold ritual (tested). The breakpoint and contrast passes are recorded above.

### 4.16 Content and prose

**Intent.** Three registers, one scenario, no exclamation marks, no "suddenly"; documents are forms with word budgets, and every archive entry is in-world.

**What works.** The voice is distinctive and disciplined: found documents (intake pages, voicemails, graffiti, newspaper columns) are formatted by `DocumentBody` into shapes that match their kind, and the register tests plus the continuity audit keep the corpus honest [E: `documents.ts`, `prose-register.test.ts`; prior audit]. The archive carries real weight: 207 entries across six chapters, cross-linked, with a provenance model. The best prose (06-aftermath per the audit) is genuinely literary. [E prior]

**What doesn't.** Voice drift between human titles and analyst bodies was the audit's B2, and spot checks show it repaired, but the underlying pattern - analyst essays dominating the register mix - remains in the mirror and utilities files [E prior audit + file reads]. The forumlaic mirror body is a known cost of scale. Prose marks are documented and rendered but not linted for overuse. [I]

**Prototype result (Task 19).** The horizon copy now says 365 days, not 720, and the mask adherence ramp is implemented (adherence rises with time under masking) with a test; the balance sweep was re-run after it.

### 4.17 Mobile

**What works.** Playable at 320x568, 390x844 and 844x390 landscape; dock keeps >=55% (measured 77%); primary targets >=44px; the hold-to-confirm works with real touch drift; the issue bar stays in the viewport; the archive is reachable without horizontal scroll at 320; the map becomes five 44px keys. This is better phone support than most desktop-first strategy games. [E `mobile.spec.ts`; my 390x844 run]

**What doesn't.** The keycap footer is hidden on phones; the 12px metadata is the smallest type on the smallest screen; the briefing is a long read before any play; and horizontal scrolling remains for the wire strip and the archive graph (by design). Phone play is proven possible, not yet comfortable. [E/I]

**Prototype result (Tasks 13-14).** The breakpoint ladder is consolidated (760 -> 860, 420 -> 480, 640/600 -> 620, 1010/1007 -> the named 1008 board breakpoint) and documented once in `index.css`, guarded by a width sweep from 320 to 1280. At 320x568 with larger text: no overflow, dock 58% of the viewport, issue bar inside it.

### 4.18 Replayability and the meta game

**What works.** Nine presets (canon, extrapolated, smallpox-realistic, mild, plus five response archetypes), three map levels, share codes, A/B compare, archive persistence across runs, rank with a documented rubric and coaching, and 37 swept decisions that each resolve differently by context. The branch table gives different follow-ups per seed. [E `presets.ts`, `verdict.ts`, decision sweep]

**What doesn't.** There is no run history, no leaderboard, no daily seed, and no record of "what I learned" between runs beyond the archive. Presets are parameter sets rather than scenarios: `no-response`, `aggressive`, `voluntary`, `cordon` and `border-only` differ only in auto-response and starting measures. The meta loop is knowledge, which is right, but it is invisible: no codex overview, no completion state. [E/I]

## 5. The redesign thesis (what the game should become)

1. **Teach by playing the first week.** Replace the read-once wall with an act-0 guided week: one file, one order, one return, with the briefing available in pieces. (Supports the onboarding research: essentials at the moment needed, integrated into the fiction.)
2. **Make the order economy legible and net-positive on outcomes, costly on legitimacy.** Full-lifetime cost in the telegraph (immediate + daily accrual), severity per measure not per directive, and a re-price so a good order lowers deaths while raising strain/trust cost - the theme, not a tax.
3. **Give the namesake vector a real second half.** The cash route should climb from garnish to crisis as the outbreak matures (higher pressure factor or a cash-driven event chain), and the "run" regime should be reachable.
4. **Make decisions interesting by removing dominant options and pricing irreversible ones.** The sweep names the dominants; fix those contexts. Permanent orders should sometimes be right.
5. **Honour the three levels or retire them.** Draw WORLD/US when scope is WORLD/US (the geometry ships), or say plainly that the desk sees only New York.
6. **Turn the archive into the player's codex.** Chapter shelf with read counts, margin notes, a graph that pages rather than truncates, and chronology that is actually chronological.
7. **Make the command layer real.** Ctrl+K should run orders, open settings, start/stop the clock, file a hold - not only navigate.
8. **Separate the ledger's owed from the hypothetical**, and show a branch's follow-up titles at decision time.
9. **Keep what is excellent**: the desk-document layout, the previews, the hold ritual, the SHD language, the accessibility engineering, the evidence ledger, the verdict.

## 6. Open questions for the next pass

- Is the intended fantasy "hold the line" (measures are worth their cost) or "the cost is the story" (every order is a tragedy)? The sweep currently says the second; the briefing says the first. This needs a product decision.
- ~~Should canon be winnable by contain, or is collapse the canon end and protected/contained the achievement endings?~~ Answered (rev 6): collapse is canon's lesson, "hold the line" is added, and containment is possible but hard.
- Is the Dark Zone meant to be a system or a set piece? Its archive weight says system; its mechanics say set piece.
- How much of the world level is real? The data is real; the map and the order surface are not.

## The concept pass (rev 5)

Why: the first prototype pass produced seven single-decision A/Bs and a Dark Zone panel. The user's
correction was that the gathered notes and research had not been concepted and prototyped at breadth.
The Design Lab (`?proto`) is now a concept review: 13 surfaces plus the glyph language, each with two
or three working React concepts and a judged note (wins / loses / verdict). Status words: **ADOPTED**
(landed in the game), **KEEP** (the current stays), **PARKED** (a product call, options in the plan
ledger), **DROPPED** (the loser, with the reason).

| Surface                                                                                               | Concepts                                           | Verdict                                                            |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------ |
| Glyph language                                                                                        | words / mark+count / marks only                    | A keep, B parked, C dropped                                        |
| Desk shell                                                                                            | document / watch floor / tape                      | A keep, B parked (state-dependent split), C dropped                |
| Queue                                                                                                 | stack / triage lanes / patch tray                  | A keep, B parked (the insight: decisions sort first), C parked     |
| File sheet                                                                                            | sheet / margin / brief                             | A keep (phone), B parked (board width only), C dropped             |
| Instruments                                                                                           | six readings / two bands / headline+detail         | B **adopted**, A baseline, C dropped                               |
| Situation map                                                                                         | three plates / honest plate / lens board           | A kept at board width, B on phone, C parked                        |
| Wire                                                                                                  | tally+rows / ticker / day in hours                 | A keep, B and C parked                                             |
| Promise ledger                                                                                        | two lists / timeline / three buckets               | A keep, B parked, C dropped                                        |
| Verdict                                                                                               | report / after-action brief / scorecard            | A keep, B and C parked                                             |
| Archive                                                                                               | index / shelf / reader's margin                    | A keep, B and C parked (naming; note storage)                      |
| Briefing                                                                                              | wall / slips / field manual                        | B **adopted** (already in the game), A kept as reference, C parked |
| Dark Zone                                                                                             | gate books / named cordon / map inset              | A **adopted** (already wired), B kept as fallback, C parked        |
| Charts                                                                                                | library default / SHD instrument / small multiples | A dropped, B and C parked                                          |
| Phone                                                                                                 | dock-forward / file above map / thumb sheet        | A keep, B and C parked                                             |
| **Landed from this pass:** the instrument bands - the six readings grouped OUTBREAK (Rt, Active, Ward |
| load, Deaths) and LEGITIMACY (Trust, Strain), the labels hidden below the 860 desk breakpoint so the  |
| numbers keep their width. The briefing slips and the Dark Zone books were re-judged: already adopted, |
| now with a concept beside them.                                                                       |
| **What the pass taught.**                                                                             |
1. The recurring winner is grouping and locality, not new facts: the instrument bands, the queue's
   triage, the ledger's owed/hypothetical split, the file's margin. New state is rarely the answer.
2. Every layout restructure pays the same tax: two layouts at 320, and the phone is where the wide
   ideas die. The shell, file margin, verdict grid and phone sheet all hit it.
3. The empty state is the weakest part of the shell: the watch floor (map hero when no file is open)
   is the only concept that gives the opening drama without touching the working state.
4. A default library chart is not an SHD instrument; the hand-drawn frame, capacity line and event
   pin are what make a curve part of the desk.
   **The icon direction (user, rev 5).** Heavy, dense, glyph-forward HUD in the Division's own language:
   angular monoline marks, one signal accent, icons carrying meaning rather than decoration. Tabler is
   the installed set and stays the base; marks with no Tabler equivalent are drawn in the kit -
   `src/components/shd/marks.tsx`, 18 marks on the 24px grid, 2px stroke, square caps. Words stay where
   an icon reads slower, and every icon-only control keeps its accessible name (`aria-label` or a
   `title`). The desk line is the worked example: words keep (A), mark+count is parked for returning
   players (B), marks only is dropped (C) because three unlearned glyphs are a puzzle, not an interface.
## The owner's calls (rev 6)

The parked product calls answered by the owner. These are decisions, not prototypes.

- **Canon end.** Collapse stays canon's lesson. The "hold the line" ending is added and containment is
  genuinely possible but hard; the Green Poison stays mysterious and incredibly deadly in fiction and
  numbers. CONTAINED is an achievement ending, not the canon default.
- **Dark Zone.** A system. Confirmed - the gate books stay.
- **Cash.** Cash is the ignition vector, not an ongoing resource loop: human-to-human transmission
  was engineered so high that the money only lights the wick. Directive 51 gives agents latitude;
  the mission is "to save what remains". Do not tune the run threshold or the multiplier further.
  Flag: the systems strip still prints a CASH state - the one HUD surface that frames money as a
  managed resource. It is kept because it reads a real model state, not because the desk manages it.
- **Vaccine.** The susceptibility channel. Confirmed.
- **Strain.** Clamp the engine at 100. Done: `setStrain` enforces the ceiling, so the number shown
  (the readout's "100+") is the number used.
- **Codex.** Counts only. Confirmed (already shipped).
- **Share-code day cap.** Keep. Confirmed.
- **Guard.** Acted on: a four-stage ladder with a face at each stage - JTF, National Guard,
  contractors, the Last Man Battalion - each with its own strength, severity, trust and strain, so the
  choice is where to stop. Measured at 120 days on canon, seeds 7/42/1234: passive 1.34/2.30/2.37M
  deaths at 20% trust, L1 1.29/2.19/2.27M at 0% trust and strain 29, L4 alone 1.52/2.60/2.71M at
  strain 76, the full ladder 1.49/2.53/2.63M at strain 88. L1 is the only defensible stage; the
  escalation is a documented trap. Every stage ends at 0% trust: a permanent militarized measure
  drifts it there. That is the trust economy's ceiling, and trust recovery is the open balance
  question, not a ladder defect.
- **Still parked:** the strain threshold re-scale, the codex sealed names, the share-code tightening.

**Information visibility (new rule).** A surface may show a future event, promise or countdown only
when the player could actually know it - a promise they signed, an order they issued, a fact the game
told them. Never an inferred or hidden future event, and never a countdown that spoils an event the
player has not been told about. If a surface prints a day-due or ends-in number, the player must know
its source. Applied across the promise ledger, queue, horizon line, telegraph and countdown displays;
see the progress ledger for what leaked and what was fixed.

## References (outside research used)

- Sid Meier, GDC 2012 talk summary: https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
- Hiwiller, _Players Making Decisions_, summarised at https://gdad.wiki/wiki/game-design/systems-design/meaningful-decisions
- "The More You Know: Making Decisions Interesting in Games": https://www.gamedeveloper.com/design/the-more-you-know-making-decisions-interesting-in-games
- Dashboard Design Patterns (Bach et al.): https://dashboarddesignpatterns.github.io/patterns.html and https://arxiv.org/html/2205.00757
- "Dashboard UX Design: Hierarchy and Density": https://allinclusive.llc/blog/dashboard-ux-design
- BBC GEL, onboarding for games: https://www.bbc.co.uk/gel/features/how-to-design-onboarding-for-games
- Hadjoudj Idris, "Game onboarding: the first ten minutes": https://h-idris.com/blog/game-onboarding-design.html
- WCAG 2.2: https://www.w3.org/TR/wcag22; target size https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum; dragging https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements
- Xbox Accessibility Guidelines (via the game-ui-ux skill notes): https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101

<!-- END -->

**Prototype result (Task 18).** A wins. The run ledger (`src/lib/run-history.ts`) keeps the last 12 ended runs in versioned, corrupt-safe localStorage (rank, reason, day, preset, seed) and the verdict lists the newest six and replays the newest seed. B was dropped: the archive already carries the codex count line, so a shelf would be a second copy of one fact.
