# Design Iteration Implementation Plan

> **For agentic workers:** Required sub-skill: executing-plans (this plan is executed inline by the design-iteration session). Steps use checkbox (`- [ ]`) syntax. Keep the study and the ledger current: both are living documents.

**Goal:** Redesign Dollar Flu from the design study - the decision economy, onboarding, archive, map, money and UI - and prove each redesign with a verified prototype.

**Architecture:** One task per system. A prototype either lands in the game's real code (`src/sim`, `src/lib`, `src/components`) with deterministic tests, or lives in a lazy-loaded Design Lab route (`?proto=`) for side-by-side A/B variants; balance variants are simulated with bun scripts and recorded as numbers. Survivors are committed in reviewable batches on `design/iteration-dec19`, each batch logged in the progress ledger.

**Tech Stack:** React 19 + Vite 8 + TypeScript 7, Tailwind 4, Base UI primitives, Zustand, Vitest 5, Playwright, Bun via `bunx`.

**Spec:** `docs/research/design-iteration-study.md` (this plan argues from it; executors read both).

## Global Constraints

- Work only in `/home/sredshaw/Work/doller-flu-design` on `design/iteration-dec19`; the main checkout `/home/sredshaw/Work/doller-flu-uno` is READ-ONLY.
- `bun` is not on PATH: use `bunx` for node tools; `~/.bun/bin/bun` only for direct scripts.
- No new dependency without a written trade-off and a prototype that proves it; the framework core (React, Vite, Tailwind, Vitest, Playwright) does not change.
- Preserve the SHD look (`shd-interface` skill) and the game's voice (`docs/voice-bible.md`, `docs/prose-marks.md`): no exclamation marks in in-game prose, no "suddenly".
- Every order's full cost must be legible before commit - the informed-decision rule.
- Semantic colour tokens only; state is never colour alone.
- Motion: at most one entrance per view, `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`, transform/opacity only, `motion-reduce` always.
- Any prototype that changes gameplay behaviour needs a deterministic (seeded) test proving before/after.
- Every A/B pair is judged against explicit criteria - clarity, tension, fairness, cost, SHD feel - and the loser is recorded with the reason it lost.
- Full gate before each commit: `bunx vitest run`; `bunx playwright test`; `bunx vite build`; `bunx tsx scripts/check-bundle-size.ts`.
- After each batch, revise the study and this plan (what the prototype taught, what to drop, what to add) and update `docs/plans/2026-12-19-design-iteration.progress.md`.
- A prototype that needs a product decision is parked in the progress ledger with its options; the work moves on.

## Review Focus

1. **Hidden lifetime cost.** A standing order's daily severity accrual must never surprise a player after they commit - the telegraph shows what is charged now, not what is charged for a month.
2. **Severity by directive, not by measure.** The same act (troops on a street) currently costs differently depending on which event offered it; any unification must keep the authored intent of each order.
3. **Containment math.** With the 0.78 bundle cap, canon Rt cannot go below ~0.77 before immunity (`patchRt` = R0 x S/N x modifier). Any cap, threshold or adherence change is simulated across seeds and presets, never eyeballed.
4. **Phone at 320px with larger text.** The dock, issue bar, queue and archive must stay scrollable and tappable - the existing e2e gates (44px, no page scroll, 55% dock) are the floor, not the goal.
5. **Command layer safety.** If Ctrl+K can issue orders, it must not bypass the hold-to-confirm ritual for standing orders, or the "cannot be re-decided" promise is broken by a shortcut.

---

### Task 1: Decision telegraph shows the lifetime cost

**Problem (study 4.2/4.3):** `useOrderProjection` projects only the immediate strain delta (`strainAfter = strain + cost.strain`); a standing order's daily severity accrual is invisible at the moment of choice, while it is the largest cost of the order.

**Prototype:** extend the projection with a 30-day accrual estimate from `strainPerDay(entry)` (net of `STRAIN_DECAY_PER_DAY`), and render it in the telegraph's strain cell as "now → after 30d", with the immediate delta kept. Two variants in the Design Lab: (A) one number with a horizon label, (B) a two-line "now / 30d" cell. Judge on clarity and honesty.

**Files:**

- Modify: `src/components/command/useOrderProjection.ts`
- Modify: `src/components/dashboard/LiveBeat.tsx`
- Test: `src/components/command/__tests__/useOrderProjection.test.tsx` (or the nearest existing projection test)
- Lab variant: `src/components/design-lab/`

**Interfaces:**

- Produces: `strainAfter30d: number | null`, `strainLine: string` on the projection return; the telegraph renders `strainLine`.

- [ ] **Step 1: Write the failing test** - a standing order with severity `{restriction: 3, enforcement: 1, coverage: 0.6}` projects a 30-day strain strictly greater than the immediate delta, and a non-severity order projects `null`.
- [ ] **Step 2: Run it** - `bunx vitest run src/components/command/__tests__ -t "lifetime"`; expected FAIL (no such field).
- [ ] **Step 3: Implement** the accrual in `useOrderProjection` using `strainPerDay` and `STRAIN_DECAY_PER_DAY`; render in the telegraph.
- [ ] **Step 4: Verify** - the same test passes; `bunx tsc -b`; `bunx biome check .`.
- [ ] **Step 5: A/B judge** the two telegraph variants in the Design Lab against clarity, honesty and SHD feel; record the winner and why the loser lost.
- [ ] **Step 6: Commit** with the batch.

### Task 2: One severity per measure

**Problem (study 4.3/4.12):** `deploy-guard` carries R3/E1/L2/C0.6 and accrues ~60 strain over 45 days, while `guard-the-cordon` carries no severity and costs 7 once. The same act has two prices.

**Prototype:** move the severity default onto the measure (`MEASURES.guardDeployment.severity`) with per-order overrides only where the fiction justifies it (e.g. a named guard at a door is lighter than a cordon). Keep authored overrides explicit, and add a test that every directive using a kind either inherits the measure severity or declares its own.

**Files:** `src/sim/model/measures.ts`, `src/sim/directives.ts`, `src/sim/types.ts`, `src/sim/__tests__/directives.test.ts`.

- [ ] **Step 1: Failing test** - for every directive, `severityOf(directive)` is defined and equals the measure default unless the directive declares an override.
- [ ] **Step 2: Run it** - expect FAIL for the guard kinds.
- [ ] **Step 3: Implement** the inheritance in `applyIntervention`/store issue path (one place), not in each call site.
- [ ] **Step 4: Verify** the test passes; re-run the decision sweep and record how many irreversible orders change their best-available verdict.
- [ ] **Step 5: Commit.**

### Task 3: Balance - is containment reachable, and are there dominant options?

**Problem (study 4.4):** `BUNDLE_REDUCTION_CAP = 0.78` makes Rt >= 0.77 at R0 3.5 before immunity, so CONTAINED waits for the wave to burn out; the sweep names cross-context dominant options (`surge-beds`, `publish-the-weekly-count`, `share-the-doses`); irreversible orders are pure loss almost everywhere.

**Prototype:** a simulation report, not a code change yet. Write `scripts/design-experiments.ts` (or extend the existing sweeps) that runs fixed-seed policies over canon and smallpox for variants: (a) baseline; (b) bundle cap 0.85; (c) trust cost x0.6; (d) hold cost severity-scaled; (e) cash pressure x2 after day 90. Report deaths, peak load, trust, strain, condition-days and rank per variant.

**Files:** `scripts/design-experiments.ts` (new), output in `docs/research/design-iteration-numbers.md`.

- [ ] **Step 1:** Write the report script with fixed seeds `[7, 42, 1234]`, 120-day horizon, the same policy set as `balance-sweep.ts`.
- [ ] **Step 2:** Run it: `~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/design-experiments.ts`.
- [ ] **Step 3:** Record the table in the numbers doc; mark which variant improves containment without erasing legitimacy cost, and which flattens the dominant options.
- [ ] **Step 4:** Bring the winning one or two variants into `balance.ts` constants with their evidence rows updated, run the balance contract test, and record the decision in the progress ledger.
- [ ] **Step 5: Commit.**

### Task 4: Act-0 guided week (onboarding)

**Problem (study 3.8/4.1):** a seven-section briefing wall before the first move, then eight one-beat days. Research: teach with the moment, essentials only when needed, integrated into the fiction.

**Prototype:** a Design Lab route `?proto=onboarding` with two variants of a guided first week: (A) a stepped overlay that names one verb per day and waits for it (read → weigh → issue → return); (B) the briefing split into contextual slips attached to the first file, queue and promise. Both reuse the existing copy. Judge on time-to-first-order, comprehension and SHD feel; a 5-person read-aloud heuristic if no players are available.

**Files:** `src/components/design-lab/OnboardingLab.tsx` (new), route in `src/App.tsx` next to `?kit`, variants in `src/components/design-lab/variants/`.

- [ ] **Step 1:** Stand up the Design Lab route (lazy, dev-only like `KitGallery`).
- [ ] **Step 2:** Build variant A and variant B with the same copy source.
- [ ] **Step 3:** Add a Playwright check that both render at 1280 and 390 without scroll, and that the first actionable element is reachable by keyboard.
- [ ] **Step 4:** Judge against criteria; keep the winner in the game (wire it behind the existing briefing-seen setting), record the loser.
- [ ] **Step 5: Commit.**

### Task 5: Command palette that commands

**Problem (study 4.15):** Ctrl+K searches files, archive and presets only; it cannot issue an order, hold, start/stop the clock or open settings.

**Prototype:** add run actions to the palette: advance/pause, open briefing, archive, settings, and the open file's orders (routed through the same issue path as the issue bar, so standing orders still require the hold). Actions are grouped and labelled with their keybinds.

**Files:** `src/components/command/CommandPalette.tsx`, `src/components/command/__tests__/CommandPalette.test.tsx`.

- [ ] **Step 1: Failing test** - with a decision open, the palette lists its orders; choosing a measure order issues it; choosing a standing order does not issue on Enter (it focuses the hold control).
- [ ] **Step 2: Run it** - FAIL.
- [ ] **Step 3: Implement** the action group through the store's `issueDirective` path; never bypass `HoldButton`.
- [ ] **Step 4: Verify** the test passes; keyboard-only walk with Playwright (`e2e/keyboard.spec.ts` extended).
- [ ] **Step 5: Commit.**

### Task 6: Promise ledger - owed vs hypothetical

**Problem (study 4.8):** the ledger previews the first option's follow-ups ("On sign") before selection and mixes them with real obligations.

**Prototype:** split the ledger into "Owed" (promises, scheduled returns, precluded) and "If you sign" (the selected order's follow-ups, the alternative's risk, the precluded returns), visible only while a file is open. Default "If you sign" to the selected order, never to `actions[0]`.

**Files:** `src/components/period/PromiseLedger.tsx`, `src/components/period/__tests__/PromiseLedger.test.tsx`.

- [ ] **Step 1: Failing test** - with no order selected, no "would" or "risk" item is rendered; selecting order 2 renders its follow-ups, not order 1's.
- [ ] **Step 2: Run it** - FAIL.
- [ ] **Step 3: Implement** the split with two labelled lists and shared row anatomy.
- [ ] **Step 4: Verify** test, `tsc -b`, `biome check`.
- [ ] **Step 5: Commit.**

### Task 7: Archive truth - chronology, paging and the codex shelf

**Problem (study 4.7):** `timelineOrder: 22` (`02-seal.ts:78`) and `11.5` (`03-dark-zone.ts:91`) still sort late documents into Chapter I (audit S14 partly repaired); the graph truncates at 60; there is no codex overview.

**Prototype:** (a) fix the two timelineOrder values against the chapter's day band and add a test that chronology order is monotone with chapter order within a tolerance; (b) page the graph instead of truncating (show 60, button "draw 60 more"); (c) a chapter shelf in the archive index: six chapters with read counts and a summary line, sealed ones dimmed but named.

**Files:** `src/sim/model/archive/02-seal.ts`, `03-dark-zone.ts`, `src/lib/archive-view.ts`, `src/components/shd/kit/ArchiveIndex.tsx`, `ArchiveGraph.tsx`, tests.

- [ ] **Step 1: Failing test** - `sortArchive(entries, "chronology")` is consistent with chapter order for every entry that has a timelineOrder.
- [ ] **Step 2: Run it** - FAIL on the two entries.
- [ ] **Step 3: Fix** the values and implement graph paging + the shelf.
- [ ] **Step 4: Verify** - tests, `tsc -b`, axe on the archive (`e2e/a11y.spec.ts`).
- [ ] **Step 5: Commit.**

### Task 8: Three-level map, or an honest one-level map

**Problem (study 4.9):** the map is always the NYC borough plate; WORLD/US aggregates are shown in the instruments but never drawn, though the atlas geometry ships.

**Prototype (A/B):** (A) a scope plate that draws the world or US silhouette from `world-atlas`/`us-atlas` when level is 0/1 (d3-geo, same hairline language, patches as regions with active dots), (B) keep the NYC plate and add an explicit "desk scope: New York" label so the fiction is honest. Build both in the Design Lab and compare legibility, cost and SHD feel at 1280 and 390.

**Files:** `src/components/design-lab/MapLab.tsx`, possibly `src/components/period/ScopePlate.tsx`, `src/data/geo.ts`.

- [ ] **Step 1:** Export world/US features from `geo.ts` (they already exist for centroids).
- [ ] **Step 2:** Build A and B with the same tokens and a shared legend.
- [ ] **Step 3:** Playwright: both render, no overflow at 390, borough/region keys focusable.
- [ ] **Step 4:** Judge; integrate the winner in the situation field; record the loser.
- [ ] **Step 5: Commit.**

### Task 9: Money - give the title vector a second half

**Problem (study 4.13):** cash route is 1-5% of active cases in canon; the "run" regime is never reached; bank measures are dominated.

**Prototype:** simulate a pressure curve that rises with the outbreak (e.g. pressure factor not linear but superlinear after hoarding, or the strain weight raised) and a new cash-crisis decision chain (a run event that offers bank holiday vs guarantee vs nothing). Compare shares and regime days across seeds with the numbers script; then land the winning constants with evidence rows.

**Files:** `src/sim/money.ts`, `src/sim/events/mirror.ts` (cash transitions), `scripts/design-experiments.ts`.

- [ ] **Step 1:** Baseline numbers (share, hoarding day, run day) for 3 seeds.
- [ ] **Step 2:** Two variants simulated; record the table.
- [ ] **Step 3:** Implement the winner; keep `MONEY_EVIDENCE` honest (placeholder).
- [ ] **Step 4:** `bunx vitest run src/sim/__tests__/money.test.ts` and the full gate.
- [ ] **Step 5: Commit.**

### Task 10: Vaccine arc on its own channel

**Problem (study 4.11):** vaccine efficacy is multiplied into `combinedModifier` under the same 0.78 cap as NPIs, so the arc's payoff collapses under a full measure bundle.

**Prototype:** credit vaccine efficacy to susceptibility (S -> S x (1 - efficacy x coverage)) or as a separate post-bundle factor, and simulate the arc's value with a full NPI bundle. Keep the 45% ceiling and the provisional 30% readout.

**Files:** `src/sim/disease.ts`, `src/sim/interventions.ts`, `src/sim/engine.ts`, `src/sim/__tests__/vaccine-arc.test.ts`.

- [ ] **Step 1: Failing test** - massVax at the arc ceiling adds protection even when the NPI bundle is at its cap.
- [ ] **Step 2: Run it** - FAIL.
- [ ] **Step 3: Implement** the separate channel; keep determinism and the share code contract.
- [ ] **Step 4: Simulate** the arc's effect on deaths/peak with and without a full bundle; record.
- [ ] **Step 5: Commit.**

### Task 11: Dark Zone - a system or a set piece

**Problem (study 4.10):** the Dark Zone is a permanent cordon (contact 0.5, travel 0.9) with 60 archive entries and no internal economy - a lockdown with a name. The synthesis says the borrowable parts are the wall as jurisdiction, checkpoints, extraction and rogue status.

**Prototype (decision + small build):** A/B the smallest internal economy: (A) a gate counter - the zone has a contamination level that rises with cases inside and falls with supplies, with one extraction decision ("pull the named out" vs "hold the line"); (B) keep it a named cordon and stop growing its archive (scope-down). Implement A behind the existing dark-zone events if it survives a text prototype; otherwise park with options.

**Files:** `src/sim/events/dark-zone.ts`, `src/sim/model/archive/03-dark-zone.ts`, `docs/research/design-iteration.progress.md`.

- [ ] **Step 1:** Text-prototype A's state table (gate, contamination, supplies, extraction) in the numbers doc.
- [ ] **Step 2:** Judge A vs B on tension, cost of build, clarity; if A wins, add the state to the engine as a small module with a deterministic test.
- [ ] **Step 3:** If parked, write the options in the ledger and move on.
- [ ] **Step 4: Commit** whatever survives.

### Task 12: UI primitives A/B (Base UI vs the alternatives)

**Problem (study 4.15):** Base UI is doing real work, but the primitives are open by direction - and the SHD kit may be better served by another primitive layer.

**Prototype:** one representative interactive component - the archive/dialog focus stack or the ChoiceControl select - implemented twice in the Design Lab: Base UI (current) and one alternative (Radix or Ariakit; pick by current docs via Context7). Judge on focus management, styling freedom, API friction, bundle cost and SHD feel. Do not migrate unless the alternative wins on at least two criteria and the migration size is written down.

**Files:** `src/components/design-lab/PrimitiveLab.tsx`, trade-off note in the study.

- [ ] **Step 1:** Read the current Base UI usage inventory (`grep -r "@base-ui/react" src`).
- [ ] **Step 2:** Build the two variants with identical styles.
- [ ] **Step 3:** Keyboard + axe checks on both.
- [ ] **Step 4:** Record the verdict (likely keep Base UI); if a swap wins, write the migration size before committing to it.

### Task 13: Breakpoint consolidation

**Problem (study 4.15):** eleven max-width breakpoints plus the named 1008 board breakpoint and Tailwind defaults.

**Prototype:** map every media query to a named purpose, then reduce to a documented set (phone <=480, desk <=860, board <=1008, wide >=1180 or similar) without changing any verified layout. Each removed breakpoint must be shown equivalent by a Playwright size sweep before/after.

**Files:** `src/operational.css`, `src/quiet.css`, `src/index.css`.

- [ ] **Step 1:** Inventory all media queries with their purpose.
- [ ] **Step 2:** Propose the reduced set and the mapping.
- [ ] **Step 3:** Apply; run `bunx playwright test e2e/rail.spec.ts e2e/mobile.spec.ts`.
- [ ] **Step 4:** Record the mapping in the study; commit.

### Task 14: Phone comfort pass

**Problem (study 4.17):** playable, not comfortable: no key hints at <sm, 12px metadata, long briefing.

**Prototype:** (A) a compact touch hint row in the issue bar and a short first-run phone briefing; (B) leave as is and rely on the keycap sheet. Judge at 320 and 390. Also test text scale "larger" on the phone and fix any overflow it reveals.

**Files:** `src/components/period/PeriodKeys.tsx`/`KeycapSheet.tsx`, `src/quiet.css`, `e2e/mobile.spec.ts`.

- [ ] **Step 1:** Reproduce with text scale larger at 320: which elements overflow?
- [ ] **Step 2:** Build A and B in the lab / behind a setting.
- [ ] **Step 3:** Playwright at 320/390 with both text scales; no page scroll, targets 44px.
- [ ] **Step 4:** Judge; keep the winner; commit.

### Task 15: Accessibility - arrivals and high contrast

**Problem (study 4.15 a11y):** no live region for new arrivals that I could find; no high-contrast mode; 12px meta below console text-size guidance.

**Prototype:** an `aria-live="polite"` status announcing "New file: <title>, D<day>" once per arrival (not per render), plus a `prefers-contrast: more` token set that raises muted text and border contrast. Verify with axe and a manual screen-reader-style text dump.

**Files:** `src/components/period/PeriodShell.tsx` or `App.tsx` (one announcer), `src/index.css`.

- [ ] **Step 1: Failing test** - a DOM test that an arrival produces exactly one live-region text update.
- [ ] **Step 2: Implement** the announcer keyed by `lastArrivalKey`.
- [ ] **Step 3:** Add `@media (prefers-contrast: more)` tokens; recompute the contrast table (all text >= 7:1).
- [ ] **Step 4:** axe + e2e; commit.

### Task 16: Motion - arrival and condition change

**Problem (study 4.15 motion):** the two moments that most deserve motion (a new file arrives, the condition rung changes) rely on text alone.

**Prototype:** two variants, each a single transform/opacity entrance (200 ms, theatrical ease, reduced-motion off): (A) the arrival bracket pulses once; (B) the condition glyph cross-fades with a one-line tick. Judge on attention without noise; at most one entrance per view.

**Files:** `src/components/dashboard/LiveBeat.tsx` (`NowBracket`), `src/components/period/PeriodHead.tsx`, `src/index.css`.

- [ ] **Step 1:** Build both behind the Design Lab.
- [ ] **Step 2:** Verify reduced motion removes them; no layout shift (bounding boxes stable).
- [ ] **Step 3:** Judge; land the winner.

### Task 17: Dependency hygiene and the engine evaluation

**Problem (study 4.15 libraries):** `pixi.js`, `@dnd-kit/*` and `@tanstack/react-table` are declared and imported nowhere; the About dialog credits PixiJS; the game is DOM/SVG and decision-driven, so a canvas engine is not justified today.

**Prototype:** remove the unused packages, fix the About copy and its test, and write the one-page engine evaluation (PixiJS, Phaser, Three.js, Babylon, Kaplay, Excalibur vs React + CSS) into the study with the criteria and the verdict. Then measure the install/bundle effect.

**Files:** `package.json`, `src/components/sandbox/AboutDialog.tsx`, `src/components/sandbox/__tests__/AboutDialog.test.tsx`, `docs/research/design-iteration-study.md`.

- [ ] **Step 1:** Confirm zero imports (`grep -rn "pixi\|@dnd-kit\|react-table" src`).
- [ ] **Step 2:** Remove from package.json, `~/.bun/bin/bun install`.
- [ ] **Step 3:** Fix the About copy; run its test.
- [ ] **Step 4:** Write the engine evaluation; full gate; commit.

### Task 18: Replayability and the meta loop

**Problem (study 4.18):** no run history, no daily seed, presets are parameter sets, the meta loop is invisible (archive only).

**Prototype:** (A) a run ledger in localStorage: last N runs with rank, end reason, day, preset and a re-play seed; (B) a codex shelf (shared with Task 7) plus a "next run" card on the verdict. Judge on return value vs clutter. Implement the winner.

**Files:** `src/lib/run-history.ts` (new), `src/components/command/RunVerdict.tsx`.

- [ ] **Step 1:** Model the record and its storage (versioned, corrupt-safe like `archive-unlocks`).
- [ ] **Step 2:** Build A and B as lab variants.
- [ ] **Step 3:** Test the storage functions and a verdict render.
- [ ] **Step 4:** Judge; land; commit.

### Task 19: Verdict and copy truth pass

**Problem (study 3.13):** the horizon verdict says "seven hundred and twenty days" against a 365-day horizon (`RunVerdict.tsx:41`); masks declare a rising adherence curve nothing implements (`measures.ts` `adherenceCurve`).

**Prototype:** fix the horizon copy; either implement the mask ramp in `adherence()` or delete the dead field. Prefer implementing the ramp (evidence: mask wearing rises while distancing falls) with a test that masking adherence after 30 days is higher than after 1 day at equal trust.

**Files:** `src/components/command/RunVerdict.tsx`, `src/sim/model/measures.ts`, `src/sim/interventions.ts`, `src/sim/__tests__/directives.test.ts`.

- [ ] **Step 1: Failing test** for the ramp; fix the copy in the same step.
- [ ] **Step 2:** Implement ramp adherence for `adherenceCurve === "ramp"`.
- [ ] **Step 3:** Re-run the balance sweep; masks' effect changed, record the numbers.
- [ ] **Step 4:** Full gate; commit.

### Task 20: Re-study and redesign (the loop closes)

**Problem:** the study and plan are living documents; every prototype above teaches something that must change the next design.

- [ ] **Step 1:** For each completed task, append a "Prototype result" line to the study's system section: what was built, the A/B verdict, the numbers.
- [ ] **Step 2:** Re-rank the remaining tasks; drop what the prototypes made unnecessary; add what they exposed.
- [ ] **Step 3:** Update the progress ledger with rulings and the next batch.
- [ ] **Step 4:** Commit the docs with the next batch.

---

## Self-review against the study

- Every headline problem (3.8-3.14) has a task: onboarding (4), economy (1, 2, 3), trust display (5 shown in the telegraph; the "28/45" presentation is folded into Task 1's instrument line), containment (3), command palette (5), defects (19), ledger (6), map (8), money (9), vaccine (10), dark zone (11), phone (14), a11y (15), motion (16), deps (17), meta (18).
- Every A/B is judged against the five criteria and the loser recorded.
- Every task ends in a verified artifact or a parked decision, never a claim.

---

## Prototype results (living log)

- **Task 1** - done. `strainAfter30d` shipped in the projection and the telegraph ("30D ≈ N"). A/B:
  inline cell (A) kept; the footer line (B) lost - it sat one row from the number it qualified and
  repeated the commitment footer. Follow-on exposed: severity is read off the directive (Task 2).
- **Task 3** - report done (`docs/research/design-iteration-numbers.md`), no constant changed yet.
  120 days: containment cuts canon deaths ~300x but zeroes trust; legitimacy-only is indistinguishable
  from passive; repression halves deaths at strain ~741. Next experiment: trust recovery and strain
  normalisation, not the bundle cap.
- **Task 5** - done. The palette now runs the clock/desk actions and the open file's orders; a
  standing order is only selected, never issued from the palette (tested).
- **Task 6** - done. The promise ledger is split into Owed and "If you sign"; the first option is no
  longer previewed by default (tested).
- **Task 7a/7b** - done. Chronology is chapter-first (a rule fix, not just data), the graph pages.
  Task 7c (codex shelf) deferred: it needs a decision about naming sealed chapters.
- **Task 17** - done in batch 1. Unused dependencies removed; About credits corrected; the engine
  evaluation is recorded in the study (React + DOM/SVG stays, no canvas engine).
- **Task 19** - done in batch 1. Horizon copy fixed (720 -> 365); mask mandates ramp (tested).
- **Task 9** - experiment done (numbers doc §2): the cash multiplier is a real dial (at 1000 the D120
  active count is 45% above cash-off), but the run regime never fires (score peaks 0.74 vs 0.8). No
  constant changed: the threshold/weight decision is parked for the product owner.
- **Task 3 follow-up** - reassurance variants: addressing the city every 15 days keeps trust at 16%
  and halves containment deaths again (2.0-3.6k vs 4.1-8.3k). The economy is playable; the steady
  state is far below the 28% start.
- **Task 2** - done. Severity is inherited per measure (`severityForDirective`); the same act now
  previews and accrues the same bill. The sweep then showed Guard deployment is a pure loss (unrest
  0.41 vs 0.30 with real strain, was 0.12 without): the act's strain outweighs its calming. Parked as
  a balance decision (unrest weight vs Guard severity).
- **Task 15** - done. One polite live region announces each arrival by title and day; the next
  arrival reuses it (tested).
- **Task 12** - done in the lab. Base UI Select vs a styled native select judged on semantics,
  keyboard, styling, mobile, cost and SHD feel: native wins 4 of 6, Base UI wins the popup styling and
  the SHD feel. Verdict: native for the four short-list settings usages, Base UI for rich item content.
  No production swap yet.
- **Task 11** - text prototype done (numbers doc §3). Gate books: contamination, supplies, one-way
  gate, one extraction, two end states. A wins tension and SHD feel; B wins clarity, fairness, cost.
  Adopted in principle, not built this session; parked as an implementation task.
- **Task 16** - done. The condition readout settles 200ms once per rung change, nothing under reduced
  motion (e2e computed-style check). Arrival already had its one-shot flicker.
- **Task 14** - verified, no change needed. At 320x568 with text scale "larger": no page overflow
  (x or y), dock 58% of the viewport, issue bar inside the viewport (bottom 507 of 568), desk lines fit.
  The remaining phone gap is subjective type size, not a structural break.
- **Task 10** - not landed. The vaccine is a contact-channel intervention by design and the tests
  encode "mass vaccination moves Rt"; moving it to a susceptibility channel is a real redesign with
  test-level consequences. Parked with the two channel options in the ledger.
- **Task 12** - done (see above).
- **Task 13** - done. Consolidated 760 -> 860, 420 -> 480, 640/600 -> 620, and 1010/1007 -> `(width < 1008px)`
  against the named board breakpoint; the ladder is documented once in `index.css`. watch-line.css keeps
  its paired ranges (599/600, 1279/1280) - those are range splits, not duplicates. A width sweep e2e
  (320-1280 every 40px, no page scroll) guards it.
- **Task 7c** - done as counts only: "CODEX · N OF 6 CHAPTERS OPENED · M ENTRIES FILED", no sealed
  chapter named (the spoiler-safe call), tested.
- **Parked re-check (batch 7):** decided - canon cash multiplier 400, strain readout "100+", Guard
  suppression 0.35, share-code day cap kept permissive (a beat past the horizon is inert; rejecting a
  saved code is worse). Still parked - run threshold, vaccine channel, Dark Zone implementation, codex
  sealed names.
- **Batch 8** - the parked decisions made cheap:
  - Vaccine channel: both channels are real code behind `RunConfig.vaccineChannel` (default contact).
    Measured on one canon seed and bundle: contact = no vaccine (56 active / 69 deaths at D120),
    susceptibility = 37 / 49. Recommendation: adopt susceptibility, but only with the Rt readout
    updated in the same change.
  - Dark Zone: spiked as real code - `src/lib/dark-zone.ts` (pure state, five tests) plus a working
    panel in the Design Lab. Wiring into the run is still a separate task.
  - Cash threshold sweep: run fires never at 0.80/0.75, at D109 for 0.72, D103 for 0.70, D90 for 0.65.
    The regime is narrative/readout only; the fomite factor is the continuous score.
  - Codex sealed names and the trust instrument: two more lab A/Bs (codex index wins on clarity and
    motivation but reveals the arc's shape; trust GOV/PH naming wins legibility, loses at 320px fit).
- **Batch 9** - the product call executed:
  - Susceptibility is the default vaccine channel; the Rt readout was updated in the same change
    (`patchRt` carries a protection arg; the instruments, goals, store, telegraph, engine context and
    attribution pass it). "Contact" stays selectable and is compared live in the Design Lab.
  - Found on the way: the headline Rt instrument had been ignoring every active measure (it called
    `kpis` without the contact modifier) - fixed by the same readout change.
  - Cash threshold: kept at 0.8 by product call. The sweep stays in the numbers doc.
- **Batch 10** - the weakest-system loop, two lab winners built:
  - Onboarding: `DeskSlip` in the file dock - one teaching note at a time (READ, WEIGH, REMEMBER) in
    the opening week, dismissed for good, the briefing kept as reference (3 tests).
  - Map: `ScopePlate` draws the world, the US or the boroughs to match the level being read, from the
    atlas geometry already shipped; the wider plates are figures, not fake buttons (1 test).
  - Same-value-two-places hunt: the instrument line printed fractional people ("Active 20.82") while
    every other surface rounds - fixed with a test. The duplicate compact formatter (runtime vs series)
    is recorded, not churned.
- **Batch 11** - the same-value class, fixed at the source:
  - Contrast: `.hud-meta` 0.72 -> 0.85 and `.hud-meta-sub` 0.6 -> 0.75 opacity, keeping the tier
    difference. The `?proto` lab route joined the axe gate, so an unguarded recipe use now fails CI.
  - Severity: one map (`kit/severity.ts`) for the feed, inbox, dossier and desk file. The feed and
    the file had been calling the same severity "WARNING" vs "Priority" and drawing success as a dot
    vs a diamond. Plain words win ("PRIORITY" is also the pivotal-traffic flag), and the success glyph
    is a diamond so it cannot be confused with info.
  - Still open: `useSystems().isac` and `.worst` are derived and never consumed; the duplicate
    compact formatter remains.
- **Batch 12** - the same-value class closed:
  - One compact formatter: `src/sim/format.ts`, re-exported by the event runtime and by
    `lib/series`; a test asserts the two names are the same function.
  - `useSystems().isac`/`.worst` removed rather than consumed: the strip groups every cell and the
    one-live-region-per-change rule gives announcements to the arrival region and the condition
    readout.
- **Batch 13** - utilities cause display: a non-nominal system in the strip now names its cause,
  from the model's own words (`UTILITY_CAUSE_WORDS`), via a tested `utilityCellValue` helper.
- **Batch 14** - queue triage: the queue filter row is now ALL / ALERTS / ORDERS / RETURNS, with the
  ORDERS count and a test (the decision files separated from the reads). Patch filtering and bulk
  triage remain open.
- **Dark Zone wiring, batch 1** - the books live in the engine: advanced only while the
  cordon stands, fed by Manhattan's active cases and by queued orders (each consumed once), and
  kept across days (the gate is sticky). The systems strip prints "DZ <contamination> · <gate>"
  once the zone is declared. Tested at the engine level (4 tests); the pure model's reading now
  carries the rounded book values the strip reads.
- **Dark Zone wiring, batch 2** - the zone orders move the books: send-supplies delivers
  and sets the gate to supply, pull-people-out extracts, tighten-the-seal runs crews and reseals,
  look-away opens the gate. The mapping lives on the directive (tested through the store).
- **Dark Zone wiring, batch 3** - the balance hooks: the gate's leak is part of the cordon's
  travel scale (sealed 0.1, supply 0.145, open 0.325 at level 0/1; level 2 untouched), a stabilised
  zone halves the cordon's daily strain (proved by an engine delta), and a lost zone spills 20%
  contact for 30 days through a pure, tested helper. The spill is global because the engine keeps
  one contact modifier for the whole estimate.
- **Dark Zone wiring, batch 4** - the events: the books' end states are two priority beats
  ("The books run out" on loss, "The ledger balances" on stabilisation), each with its own archive
  entry (DRK-DOC-031, DRK-ANL-032), stats from the live books, and orders that still act on the run.
  The event context now carries the reading. "Priority" is a new runtime field so a state-end beat
  is never starved by the day's cadence budget (the probe showed it was, on both ends).
- **Task 18** - done as variant A. The run ledger lives in `src/lib/run-history.ts`: versioned,
  corrupt-safe localStorage, the last 12 ended runs newest first, de-duplicated by seed + day +
  reason. The verdict lists the newest six with rank, reason, day and preset and can replay the
  newest seed through `applyPreset(id, seed)`. B (the codex shelf) was dropped: the archive already
  shows the codex count line, so the shelf would be a second copy of a fact. Four storage tests and
  one verdict test.
- **Queue patch filter** - the queue's filter row now stacks a patch tab (the map's selected
  borough, toggled) on ALL / ALERTS / ORDERS / RETURNS, so the desk can read one patch's files
  without losing the text filter. Tested. Bulk triage is parked: the only safe bulk action is
  "mark read", which clears slips without reading them.
- **Review pass** - a fresh-context review of the last eleven commits found one real defect: the
  run ledger only recorded ends that went through `endRun`, so the automatic horizon and collapse
  ends were never recorded. Fixed and asserted. Also fixed: the stabilised strain discount outlived
  a lost zone, priority beats consumed the cadence budget, run-history trusted a removed preset id,
  the queue's patch toggle had tab semantics and a whole-queue count, and the zone readout could
  appear before the cordon stood. Deferred minors are in the ledger.
- **The concept pass (rev 5)** - the Design Lab is now a concept review: 13 surfaces plus the
  glyph language, two or three built concepts each, every one judged. It answers the user's
  correction that the first prototype pass was too thin (seven A/Bs and a panel).
  - **Landed:** the instrument bands (OUTBREAK / LEGITIMACY, the labels hidden below 860). The
    briefing slips and the Dark Zone books were re-judged as already adopted.
  - **Parked with options:** the watch-floor shell (B for the no-file state at board width only),
    queue triage lanes (or, cheaper, a decision-first sort), the file margin at board width, the map
    lens board (needs per-borough trust and a layer model), the wire ticker or hour rail, the ledger
    timeline, the verdict after-action page or scorecard (the small version: one "vs last run" line),
    the archive shelf (naming decision) and margin notes (storage decision), briefing tabs for
    re-open, the Dark Zone map inset, the SHD chart, the phone thumb sheet.
  - **Dropped:** the file "brief" (it hides the evidence an order is priced against), the marks-only
    desk line, the three-bucket ledger, the headline+detail instruments, the library-default chart.
  - **Icon direction recorded in the study:** SHD marks in `src/components/shd/marks.tsx` (18 marks,
    24px grid, 2px square caps), Tabler stays the base, words kept where an icon reads slower,
    accessible names always kept.
- **Batch 16 - the owner's calls, and the Guard ladder acted on.** All eight parked calls are
  answered in the study's rev 6 section: canon end keeps collapse as canon's lesson and adds "hold
  the line" (containment possible but hard, the Green Poison still mysterious and deadly); Dark Zone
  confirmed as a system; cash confirmed as the ignition vector, not a resource loop - no further
  threshold or multiplier tuning, and the strip's CASH cell is flagged as the one HUD surface that
  frames money as managed; vaccine susceptibility confirmed; strain clamped at 100 in the engine
  (`setStrain`), the readout's "100+" being the ceiling; codex counts-only confirmed; share-code day
  cap kept. Still parked: the strain threshold re-scale, sealed chapter names, share-code tightening.
  - **Guard ladder (the work item):** `deploy-guard` is now the JTF stage (cheaper: R1/E1/L1/C0.2,
    trust -0.04, strain +3), with `federalize-the-guard`, `contract-the-line` and
    `lmb-runs-the-block` above it, each replacing the guard measure at a higher strength with its own
    severity, trust and strain - so escalation compounds while the contact effect does not stack.
  - **Numbers** (`scripts/guard-ladder.ts`, canon, 120 days, seeds 7/42/1234): passive 1.34/2.30/2.37M
    deaths at 20% trust; L1 1.29/2.19/2.27M at 0% trust, strain 29; L4 alone 1.52/2.60/2.71M at strain
    76; full ladder 1.49/2.53/2.63M at strain 88. L1 is the only defensible stage; escalation is a
    documented trap; every stage ends at 0% trust, which is the trust economy's ceiling (trust
    recovery is the open balance question).
  - **Lab:** surface 14, the Guard ladder - one order (dropped), the ladder with a live cumulative
    bill (adopted), the rogue end (adopted as copy; the unrest inversion is parked on a guard-level
    model).
- **Re-ranked next:** the final compile pass (Task 20); then the remaining partials (Tasks 4 and 8).

## Re-ranked after the prototypes (Task 20)

The prototypes answered some tasks and changed the weight of others. This is the standing order
after them, not a new task list.

**Answered, no further work.** Task 10 (susceptibility is the default vaccine channel; the Rt
readout carries protection), Task 12 (no production swap: native selects for short settings rows,
Base UI where the popup carries rich item content), Task 18 (run ledger A; the codex shelf is the
existing count line), Task 19 (copy truth and the mask ramp), Task 11 (the Dark Zone books are
wired: engine state, orders, readout, balance, end-state events).

**Still open, in order.**

1. Task 4's guided week: variant A (the stepped overlay) was never built or judged; the DeskSlip is
   B. If the opening week is to be changed again, build A in the lab and compare time-to-first-order.
2. Task 8's scope: `ScopePlate` draws the level being read, but the lens/layer A/B for the map was
   not run. The map is honest; it is not yet decided whether it is three levels or one.
3. Queue triage: patch filtering and bulk triage are the two leftovers from Task 14 (batch 14 did
   ALL / ALERTS / ORDERS / RETURNS).
4. The parked product calls (see the progress ledger): the run threshold, the canon end, the Guard
   balance, the strain clamp, the sealed codex names.

**Added by the prototypes (not in the original task list).**

- Strain normalisation and trust recovery are the next balance experiments (Task 3's report), not
  the bundle cap.
- A "priority" event flag in the runtime: a state-end beat must not be starved by the cadence
  budget. The Dark Zone's two end events use it; any future end-state beat should.
- The Dark Zone's extraction promises to rescue a named cast member; the books spend the supply but
  no cast rescue is wired. That is a content decision, not a bug.
