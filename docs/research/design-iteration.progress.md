# Design iteration - progress log

Session: design/iteration-dec19 (worktree /home/sredshaw/Work/doller-flu-design)
Started: 2026-12-19

## Phase A - the study

- [x] Environment: deps installed, baseline green (131 files / 1056 tests), dev server run and the board read at D000-D002.
- [x] Prior research read: voice bible, content canon, continuity audit, architecture, architecture audit, dark-zone synthesis, prose marks, pandemic-measures README.
- [ ] Sim core read (engine, balance, measures, money, resources, severity, directives, runtime, stories)
- [ ] UI deep read (period desk, kit, dialogs, archive, map) + running checks at desktop and phone widths
- [ ] Outside research (decision-driven games, information hierarchy, onboarding, accessibility) folded in
- [ ] docs/research/design-iteration-study.md written

## Phase B - the plan

- [ ] Read the reference plan (arrs-navidrome-oidc) for format
- [ ] docs/plans/2026-12-19-design-iteration.md
- [ ] docs/plans/2026-12-19-design-iteration.progress.md

## Phase C - prototypes

- Batch 1 committed (ce2f477 docs, 1410b64 code). Gate: tsc, biome (infos only), vitest 131 files / 1,058 tests, playwright 33, build, bundle 622.4 kB gzip (budget 660).
  - Task 1 (partial): `useOrderProjection` gains `strainAfter30d` (daily severity accrual net of the 0.25 decay over 30 days); the telegraph shows "30D ≈ N" for orders with severity. Variant A only; the A/B with variant B (a separate lifetime line under the telegraph) is pending in the Design Lab.
  - Task 17: removed `pixi.js`, `@dnd-kit/*` and `@tanstack/react-table` (zero imports); About credits corrected and its test now asserts their absence. Engine evaluation: React + DOM/SVG stays; a canvas engine would cost the accessibility tree, text selection and native focus for no gain in a decision game (recorded in the study 4.15).
  - Task 19: horizon verdict copy 720 -> 365 days; mask mandates now ramp (0.75 -> 1 over 30 days) instead of holding flat, with a test.
- Batch 2 committed (Design Lab + route split). Gate: tsc, biome exit 0, vitest 131 files / 1,058 tests, playwright 35, build, bundle 618.5 kB gzip (down 3.9 kB).
  - Design Lab added at `?proto` (`src/components/design-lab/DesignLab.tsx`), a lazy dev route with three A/B pairs, judged on explicit criteria.
  - A/B verdicts: telegraph A kept (B put the month cost one row away and repeated the footer); map A at board width with B's scope label kept, B alone on a phone; onboarding B kept (slips at the moment of need) with A's ordered checklist staying in the re-openable briefing. Full rows are on the lab page.
  - Route split: `isKitRoute`/`isDesignLabRoute` moved to `src/lib/routes.ts`; KitGallery no longer re-exported from `kit/index.ts`. The Vite "dynamic import is also static" warning is gone and the main chunk lost ~4 kB gzip.
- Batch 3 committed. Gate: tsc, biome exit 0, vitest 133 files / 1,063 tests, playwright 35, build, bundle 619.0 kB gzip.
  - Task 5 (palette commands): RUN group (advance, clock, briefing, archive, verdict) + ORDERS group for the open file. A standing order is only selected from the palette; the hold ritual is never bypassed (tested).
  - Task 6 (promise ledger split): Owed list and an "If you sign" preview list; the preview shows only the selected order, never actions[0] (tested).
  - Task 7 (archive): chronology is chapter-first then timeline - the audit's S14 was a sort-rule bug; graph pages 60 at a time. Two existing tests rewritten because they encoded the old cross-chapter order (the honest cost of a rule fix).
  - Task 3 (balance report): scripts/design-experiments.ts + docs/research/design-iteration-numbers.md. Containment cuts canon deaths ~300x but zeroes trust; legitimacy-only matches passive; repression halves deaths at strain ~741. No constant changed: the next experiment is trust recovery and strain normalisation.
  - Study revised with the prototype results (4.2, 4.4, 4.7) and the plan's living results log updated.
- New findings from batch 1:
  - `src/lib/scenario.ts:211` still caps a scripted beat at day 720; tightening it to the 365 horizon would reject old share codes - PARKED (options: keep permissive and clamp at load; or tighten and accept the break).
  - `vite build` warns that KitGallery is dynamically imported by App but statically imported by `kit/index.ts`, so the lazy route does not split. Candidate fix in the UI batch.
  - `bunx tsx scripts/check-bundle-size.ts` downloaded tsx on first use; the project does not depend on it (the gate command in the docs assumes it).

- Batch 14: queue triage - ORDERS filter tab with count, separating decision files from reads (tested). Patch filtering and bulk triage remain open.
- Batch 13: utilities cause display - a non-nominal system reads "FAILING · DEMAND" in the strip, cause words from the utilities model (utilityCellValue, tested).
- Batch 12: compact formatter consolidated into src/sim/format.ts (runtime and lib re-export; test asserts identity); unused isac/worst removed from useSystems. Study 4.15, plan results and digest updated.
- Batch 11: hud-meta/hud-meta-sub contrast fixed at the recipe level (0.85 / 0.75) with the ?proto route added to the axe gate; severity vocabulary unified into kit/severity.ts (feed and desk file had two languages and two success glyphs). Two existing tests updated to the one language. Study 4.15 and the plan's results log updated.
- Batch 10: onboarding slips built (DeskSlip, 3 tests), map scope plate built (ScopePlate, 1 test), instrument count rounding fixed with a test (fractional people), duplicate compact formatter recorded. Study updated in 4.1, 4.9 and 4.15.
- Batch 9: vaccine channel default switched to susceptibility (product call) with the Rt readout updated everywhere in the same change; found and fixed that the headline Rt instrument had ignored all active measures; contact channel kept selectable and compared in the lab; cash threshold kept at 0.8 (product call).
- Batch 8: vaccine channel A/B (prototype behind a config flag; contact = 0 extra protection at the cap, susceptibility = 30% fewer deaths) - default unchanged, recommendation recorded. Dark Zone spike (pure model src/lib/dark-zone.ts, 5 tests, working lab panel). Cash threshold sweep (run fires at 0.72/D109, 0.70/D103, 0.65/D90; never at 0.8/0.75). Codex and trust instrument A/Bs added to the lab.
- Batch 7: breakpoint consolidation (760->860, 420->480, 640/600->620, 1010/1007-> width < 1008; ladder documented in index.css; 320-1280 width sweep added). Codex shelf as a counts-only line. Parked re-check decided: canon cash multiplier 400, strain readout 100+, Guard suppression 0.35 (does not flip its sweep verdict), share-code cap kept. Digest written (docs/research/design-iteration-digest.md).
- Batch 6: primitive A/B in the lab (Base UI Select vs styled native select - native wins semantics, keyboard, mobile, cost; Base UI wins popup styling and SHD feel); Dark Zone text prototype (gate books; A adopted in principle, B wins clarity/fairness/cost; not built); condition-settle motion (200ms once per rung change, none under reduced motion, e2e verified). Study revision 3 and the plan's results log updated. Gate green before commit.
- Batch 5 (docs only): phone check at 320x568 with 125% text - no page overflow, dock 58%, issue bar inside the viewport, desk lines fit; the structural phone work stands, the rest is subjective type size.
- Batch 4 committed. Gate: tsc, biome exit 0, vitest 134 files / 1,065 tests, playwright 35, build, bundle 619.1 kB gzip.
  - Task 2 (severity unification): `MEASURES.guardDeployment` now carries a severity and `severityForDirective` resolves order-or-measure in one place; the issue path uses it (tested).
  - Task 15 (a11y): `ArrivalAnnouncer` - one polite live region for arrivals, keyed by `lastArrivalKey`, mounted in the shell (tested). This closes the study's "no live region for arrivals" gap.
  - Decision sweep re-run for cordon-line after the severity fix: guard-the-cordon now costs strain 67.8 and trust 2%, and unrest rises instead of falls. The fix exposed a balance inversion (repression cannot buy calm).
- Batch 3 addendum: money experiment (numbers doc §2) and reassurance variants. The cash multiplier works as a dial; the run regime never fires (max score 0.74 vs threshold 0.8). Study revised again: 4.4 (reassurance recovers trust to a 16% steady state) and 4.13 (the money dial measured).

- **Batch 15 - the concept pass (rev 5).** The user's correction: the gathered notes and research had
  not been concepted at breadth. The Design Lab is now a 14-section concept review (13 surfaces plus
  the glyph language, ~40 concepts), each concept built as working React with real data shapes
  (real directives through `previewDirective`, real borough geometry, the real Dark Zone model, the
  real kit) and judged in its note.
  - Landed in the game: the instrument bands. `InstrumentWall` groups the readings OUTBREAK /
    LEGITIMACY; `.q-inst-band` hides the labels below 860. tsc, biome, 144 files / 1,104 tests,
    38 browser tests, build and bundle (623.6 kB gzip) green.
  - The glyph language: `src/components/shd/marks.tsx`, 18 custom SHD marks. Desk-line A/B: words
    keep, mark+count parked, marks-only dropped.
  - Parked product calls (options in the plan): watch-floor shell, queue triage, file margin, map
    lens board, wire ticker/hour rail, ledger timeline, verdict scorecard, archive shelf/margin
    notes, briefing tabs, Dark Zone inset, SHD chart, phone thumb sheet.
  - Dropped: file brief, marks-only desk line, three-bucket ledger, headline+detail instruments,
    library-default chart.

- **Batch 16 - the owner's calls and the Guard ladder.** Recorded in the study rev 6:
  - Canon end: collapse stays canon's lesson; "hold the line" added; containment possible but hard;
    the Green Poison stays mysterious and deadly.
  - Dark Zone: a system. Confirmed.
  - Cash: the ignition vector, not a resource loop. No further threshold/multiplier tuning. The
    systems strip's CASH cell is flagged as the one HUD surface that frames money as managed.
  - Vaccine: susceptibility. Confirmed. Codex: counts only. Confirmed. Share-code day cap: keep.
    Confirmed.
  - Strain: clamped at 100 in the engine (`setStrain`), tested; the readout's "100+" is the ceiling.
  - Guard: the ladder is real code - JTF / federalize / contract / LMB with per-stage severity,
    trust and strain. `scripts/guard-ladder.ts` measured it: L1 is at or below passive deaths on
    every seed; L4 and the full ladder are worse than passive; every stage ends at 0% trust. The
    lab's surface 14 concepts it. Escalation is a trap, not a dominant option.
  - Still parked: strain threshold re-scale, sealed chapter names, share-code tightening.
- **Batch 17 - information visibility (the new rule).** A future event is shown only when the player
  could know it; anything the player set in motion keeps its countdown prominently.
  - Fixed: the promise ledger (precluded returns lose title and day; the unselected order is never
    previewed; preclusion is a count line), the queue (precluded rows lose title, day and patch), the
    horizon line (a closed gate is skipped, without hiding the next real item), the file record and
    slips, the year-track ticks, the receipt's PRECLUDES row (a count), the session tape closure, the
    return page, the day report's pending count and the dossier's resolution memo.
  - Kept, with the source proven: sealed returns keep their day (the player's own order scheduled it;
    the memo names the day, the title stays sealed), measure expiry (the player ordered it),
    condition failure (the condition instrument prints it) and response windows (the file prints
    them).
  - One test per fixed surface (nine test files). tsc, biome, vitest, playwright, build and bundle
    green on the batch.
### Parked · the options (each is a product call, not a bug)

| Parked concept       | Option 1                                                 | Option 2                                         | What decides it                              |
| -------------------- | -------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------- |
| Watch-floor shell    | map hero only when no file is open, at board width       | keep the document shell everywhere               | whether the opening needs drama              |
| Queue triage         | DECIDE / READ / RETURNS lanes                            | sort decision files first, keep the current tabs | how often several decisions stack            |
| File margin          | stats + assessment in a right margin at board width only | keep the single column                           | wide-screen reading comfort                  |
| Map lens board       | one lens (cases / trust / orders) + layer toggles        | the three scope plates as they are               | per-borough trust data and a layer model     |
| Wire ticker / hours  | one-line ticker, or the day grouped by hour              | the tally and rows as they are                   | phone height vs narrative order              |
| Ledger timeline      | promises on a day axis                                   | the owed / if-you-sign lists                     | whether distance-to-due is worth the axis    |
| Verdict scorecard    | 2x2 grades with a vs-last-run delta                      | the report as it is                              | whether the delta beats the prior-run list   |
| Archive shelf        | six chapters with read counts, sealed named              | the counts-only line                             | the spoiler call on sealed names             |
| Archive margin notes | a note field per entry, persisted                        | read-only entries                                | where notes live and whether they cross runs |
| Briefing tabs        | tabs for re-open, the wall for the first read            | the wall always                                  | how often the briefing is re-opened          |
| Dark Zone inset      | the cordon, gate and books drawn on the plate            | the strip line and panel                         | map space and zoom rules                     |
| SHD chart            | hand-drawn frame, capacity line, event pin               | recharts under a styled shell                    | the next time the curve is touched           |
| Phone thumb sheet    | orders in a bottom sheet with the hold ritual            | the sticky issue bar                             | one-handed playtesting                       |
### The concept calls answered (owner, 22 Dec 2026)

The parked table above is answered. The implementation lands one gated commit per concept; each
adopted row below is marked as it lands.
**Adopt the lab variant:** watch-floor shell (map hero only when no file is open, board width) **Landed.** ·
map lens board (one lens: cases / trust / orders, plus layer toggles) **Landed.** · verdict scorecard (2x2 grades
with a vs-last-run delta) **Landed.** · archive margin notes (a note per entry, persisted) **Landed.** · briefing tabs (tabs
for re-open, the wall for the first read) **Landed.** · Dark Zone inset (the cordon, gate and books on the plate) **Landed.** ·
SHD chart (hand-drawn frame, capacity line, event pin) **Landed.** · phone thumb sheet (orders in a bottom sheet
with the hold ritual) **Landed.**
**Change:** queue - keep the tabs, sort decision files first. **Landed.**
**Keep as is:** file margin (single column) · ledger timeline (owed / if-you-sign lists).
**Still parked:** wire ticker / hour rail · archive shelf.

### Owner shortform calls (25 Dec 2026)

Answered on the parked cards; the two still-parked lines above are closed by the shelf call
and the wire call respectively.

- **Wire: keep.** The tally + rows stay; no ticker or hour rail is built.
- **Shelf: middle.** Sealed chapters read `CHAPTER N · SEALED (count)` - numbered, not named.
- **Queue: keep single-file; severity-target the filters.** The ALL / ALERTS / ORDERS / RETURNS
  tabs and the patch toggle are gone from the queue (borough scope lives on the map); the tabs
  are ALL / DANGER / WARNING / QUIET on the unified severity language, decision-first within each.
- **Onboarding: DeskSlip.** Variant B stands; the stepped-overlay variant A is closed unbuilt.
- **Glyphs: player decides.** Desk lines take a persisted display setting - both marks and
  words (default), words only, or marks only with full accessible names.
- **Ledger due: keep.** Due days stay as listed; no D-n chip, no timeline.
- **Strain: re-scale, yes.** Condition bands move 30/60/90 -> 20/45/75 so the ladder spreads
  across the reachable range below the 100 ceiling. The trust-recovery line stays at 60 (the
  23 Dec owner card), inside the critical band.
- **Guard unrest: per-rung compounding pressure.** Every rung now carries its own friction on
  top of concave suppression (`GUARD_UNREST_FRICTION`): JTF none (a known force on its own
  streets), federal and contracted rungs rising, the LMB highest - a mercenary battalion under
  Charles Bliss that treats the block as a battlespace rather than a neighbourhood it polices.
  The multiplier compounds the grievance already present, so on a hot street the heavier line
  can read worse than the lighter one. Shape is proposed, not swept.
- **Dark Zone rescue: rewrite the promise (owner lore note, 25 Dec).** In the source lore the
  authority left and the zone was abandoned - Keener's rage is precisely at that abandonment -
  so no named rescue is wired or promised. `pull-people-out` is now an armoured run that pulls
  who fits; the books still spend the supply. Corrected same day (owner): the gate never opens
  for passage (sealed or supply-only; look-away abandons the zone behind its seal), no crews
  work inside the zone (tighten-the-seal is checkpoint work at the line), and extraction is
  rare - three supplies, offered only at the JTF nine-seats, St Clare's and family-at-the-gate
  beats. Builder follow-up, not a product call: model the
  verdict's Guard competence dividend from the adopted trust-recovery numbers (`src/lib/verdict.ts`).

## Observations bag (raw, cite later)

- `src/sim/presets.ts`: nine presets; canon starts 10 infections, cashRouteMultiplier 100, vaccineEfficacy 0; base trust 0.28 government / 0.45 public health.
- `src/sim/measures.ts`: 22 intervention kinds, each with evidence provenance; bundle cap 0.78; adherence half-life 54d default, 45/35 at R3/R4+.
- `src/sim/severity.ts`: strain/day = coverage*(1+enforcement)*(1+restriction/5); hold costs 0.07 trust and 3 strain; strain decays 0.25/day.
- `src/sim/money.ts`: cash pressure = 0.5*deaths + 0.3*distrust + 0.2*strain; hoarding at 0.45, run at 0.8.
- `src/lib/goals.ts`: PUBLIC SAFETY = 0.55*load + 0.45*calm; STOP THE SPREAD = 0.5*Rt + 0.5*active share; HELD >= 70.
- Balance sweep (scripts/balance-sweep.ts, 60 days, 3 seeds): canon passive deaths 2,255-5,082; canon balanced 4,993-12,179 - the "balanced" order policy does worse at 60 days; smallpox-realistic passive ~23-25M deaths, balanced ~74-76M with peak load 114-119%.
