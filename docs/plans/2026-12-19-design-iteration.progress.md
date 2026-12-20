# Ledger - plan: docs/plans/2026-12-19-design-iteration.md

Living ledger. One line per task, rulings recorded as they are made.

## Phase A - the study

- Study v1 written: docs/research/design-iteration-study.md (19 sections, prior research synthesised, [E]/[I] tags).
- Baseline gate: 131 test files / 1,056 tests green before any change.
- Balance sweep run (canon/passive 2.3-5.1k deaths at 60d; canon/balanced 5.0-12.2k; smallpox-realistic passive 23-25M vs balanced 74-76M).
- Decision sweep run: dominant options named (surge-beds, publish-the-weekly-count, share-the-doses, ...); irreversible orders are pure loss in nearly every context; lockdown halves canon deaths at d30/d90 but trust 28->8 / 20->5.

## Phase B - the plan

- Plan v1 written: 20 tasks, one per system, each with a prototype and a verify path.

## Phase C - prototypes

(none yet)

## Task status

- Task 1: complete (30-day strain in the telegraph; inline variant kept)
- Task 2: complete (severity per measure; Guard inversion found and parked)
- Task 3: report complete (numbers doc; no constant changed yet)
- Task 5: complete (palette runs the clock/desk and the open file's orders; standing orders only selected)
- Task 6: complete (ledger split Owed / If you sign)
- Task 7: complete (chapter-first chronology, graph paging, counts-only codex line)
  Task 13: complete (breakpoint ladder consolidated and documented; width sweep guard)
  Task 9: partial (canon cash multiplier 400 decided from the dial measurement; run threshold parked)
  Task 6 (severity follow-up): Guard suppression 0.35 decided; severity reduction parked
- Task 10: complete (susceptibility is the default, Rt readout updated; contact selectable; cash threshold kept at 0.8 by call)
  Task 11: spike complete (pure model + lab panel); wiring under way
- Task 11 wiring batch 1: the books live in the engine (advance while the cordon stands, Manhattan cases, queued orders consumed once) and the systems strip prints contamination and gate; 4 engine tests
- Task 11 wiring batch 2: the zone orders move the books (supplies + gate, extraction, crews/seal, look-away opens); one store test proves the path from issueDirective
- Task 11 wiring batch 3: the balance hooks - gate leak in the cordon travel scale (tested at the scale), stabilised zone halves cordon strain (engine test), lost zone spills 20% contact for 30 days (pure helper tested)
- Task 11 wiring batch 4: the events - the books' end states are priority beats (lost: "The books run out"; stable: "The ledger balances") with two new archive entries, and the event context carries the reading; priority is a runtime field so a state-end beat is not starved by the cadence budget
- Task 12: lab A/B complete (native select wins 4/6 for settings; no swap yet)
- Task 14: verified (320px + 125% text: no overflow, dock 58%, bar in viewport)
- Task 15: complete (one arrival live region)
- Task 16: complete (condition settle, reduced-motion verified)
- Task 17: complete (unused deps removed, credits fixed, engine evaluation recorded)
- Task 19: complete (horizon copy 720->365, mask ramp)
- Task 18: complete (run ledger A: the last 12 ended runs in localStorage with rank, reason, day, preset and seed; the verdict lists them and replays the newest seed. B (codex shelf) not taken - the codex count line already exists)
- Task 4: partial (variant B landed as the DeskSlip teaching notes; the A/B lab route was not built)
- Task 8: partial (ScopePlate draws WORLD/US/boroughs from the atlas; the lens/layer A/B not run)
- Task 14 follow-up: the queue has a stacked patch filter (the map's selection as a toggled text tab), tested. Bulk triage parked: the only safe bulk action is "mark read", which would clear slips without reading them, against the one-file-at-a-time ritual
- Task 3 follow-up (strain): clamping at 100 changes no outcome - the repression run is identical in deaths, trust and active cases (numbers doc 4). Every consumer already normalises, and the readout shows "100+"; only re-scaling the thresholds would change play. Decision still parked

## Parked product decisions

- Whether canon is meant to be winnable by containment or collapse is the canon end (study section 6). Options: keep collapse as canon's lesson; make containment reachable with a full bundle; add a "hold the line" achievement ending. Not answered by anyone in this session.
- Dark Zone: system vs set piece (Task 11). Parked until the text prototype is judged.
- Cash route: whether to raise `cashRouteMultiplier` (canon 100 -> 400?) and/or lower the run threshold (0.8 -> ~0.72) so the "run" regime can fire. Options: A) threshold only (cheap, makes the regime narrative-event driven), B) multiplier only (more infections, no regime change), C) both (the vector matters and the crisis happens). Numbers in the study 4.13.
- Vaccine channel: keep it in the contact bundle (current, tested as "mass vaccination moves Rt") or move it to a susceptibility channel (protects even at the 0.78 bundle cap, but changes the Rt readout contract and several vaccine-arc tests). A lab/numeric comparison is needed before committing. Not decided.
- Guard deployment: after severity unification it is worse on every axis including unrest (see study 4.3). Options: A) raise the militarised suppression weight in `unrestOf` so troops really calm the street, B) lower the Guard measure severity, C) accept that repression is a trap and say so in the fiction. Not decided.
- Strain: raw strain reaches ~741 in a 120-day repression run against a 90 collapse threshold. Options: A) clamp the engine at 100 (matches every consumer's calibration), B) normalise the display only, C) re-scale the thresholds. Not changed.
- Codex shelf (archive): naming sealed chapters is a spoiler risk; options: counts for opened chapters only, or a "N of 6 opened" line. Deferred.
- Share-code scripted beat day cap (720 vs the 365 horizon): tighten and break old codes, or keep and clamp at load. Parked.

## Rulings (Task 20)

- Ruling: the Dark Zone's lost state stays terminal for the books; orders after loss still act on the wider run. The A/B chose tension as the zone's value, and a failure state that supplies can undo is not one. Cost if wrong: a player may spend supplies on a file that cannot recover.
- Ruling: a state-end event is exempt from the cadence budget via `priority` on EventDef. The probe showed both Dark Zone end events were starved on busy days, so the wake-up would have been silent. Cost if wrong: two extra events can land on a busy day.
- Ruling: the Dark Zone books are run state, not share input (like trust and strain). A share code replays a start, not a history. Cost if wrong: a shared run will not reproduce its zone books.
- Task 20: every 4.x study section now has a prototype-result line, and the plan ends with a re-ranked standing order (answered / still open / added by the prototypes).
