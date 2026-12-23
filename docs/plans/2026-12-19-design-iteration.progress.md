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

- Task 1: complete - 30-day strain in the telegraph ("30D ≈ N"); inline cell kept.
- Task 2: complete - severity inherited per measure; one severity map in the UI.
- Task 3: report complete - balance and decision sweeps in the numbers doc; constants decided or parked below.
- Task 4: complete - onboarding A/B in the lab; B kept (the DeskSlip in the file dock), A's ordered checklist stays in the re-openable briefing.
- Task 5: complete - the palette runs the clock and desk actions and the open file's orders; a standing order is only selected there.
- Task 6: complete - the promise ledger splits Owed from If you sign.
- Task 7: complete - chapter-first chronology, graph paging, counts-only codex line (7c).
- Task 8: complete - map A/B in the lab (A at board width keeping B's scope label, B alone at phone); ScopePlate ships.
- Task 9: partial - cash multiplier 400 decided from the dial measurement; the run threshold is parked (kept at 0.8 by call).
- Task 10: complete - susceptibility is the default vaccine channel and the Rt readout carries it; contact stays selectable.
- Task 11: complete - the Dark Zone books are wired into the run in four batches (engine state + strip readout, orders, balance hooks, end-state events with archive entries); details in the plan log.
- Task 12: lab A/B complete - native select wins 4 of 6 for short settings rows; Base UI stays where the popup carries rich content; no further production swap.
- Task 13: complete - one breakpoint ladder, documented once, width-sweep guard.
- Task 14: verified - 320x568 at 125%: no overflow, dock 58%, issue bar in view; the queue gained a stacked patch filter.
- Task 15: complete - one arrival live region; the meta type meets contrast at the recipe.
- Task 16: complete - condition settle, reduced-motion verified.
- Task 17: complete - unused deps removed, credits corrected, engine evaluation recorded.
- Task 18: complete - the run ledger (A) in localStorage, listed in the verdict with a seed replay; the codex shelf (B) dropped because the count line already exists.
- Task 19: complete - horizon copy 720 -> 365; the mask adherence ramp implemented and swept.
- Task 18: complete (run ledger A: the last 12 ended runs in localStorage with rank, reason, day, preset and seed; the verdict lists them and replays the newest seed. B (codex shelf) not taken - the codex count line already exists)
- Task 4: partial (variant B landed as the DeskSlip teaching notes; the A/B lab route was not built)
- Task 8: partial (ScopePlate draws WORLD/US/boroughs from the atlas; the lens/layer A/B not run)
- Task 14 follow-up: the queue has a stacked patch filter (the map's selection as a toggled text tab), tested. Bulk triage parked: the only safe bulk action is "mark read", which would clear slips without reading them, against the one-file-at-a-time ritual
- Task 3 follow-up (strain): clamping at 100 changes no outcome - the repression run is identical in deaths, trust and active cases (numbers doc 4). Every consumer already normalises, and the readout shows "100+"; only re-scaling the thresholds would change play. Decision still parked

- Map tilt prototype (2026-12-22): three CSS-only variants in the lab's map surface - A 3° lean (parked: hero only), B 11° board depth (dropped: no information, far-edge targets compress ~3%), C pointer-follow that settles (parked: reduced motion stays at 0°, touch suppressed). No dependency added; the borough plane stays the only hit target at 390 and 1440.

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

## Review pass (fresh-context reviewer on the last eleven commits)

- Fixed: the run ledger records automatic ends too - horizon and collapse set `runEnd` directly, so a normal run never reached the ledger. Asserted in both end-state store tests.
- Fixed: a lost zone is no longer "stabilised" (the latch clears on loss), so the cordon's strain discount cannot outlive the zone. Model test added.
- Fixed: a priority beat no longer consumes the daily cadence budget (tested), so it cannot starve a later family.
- Fixed: run-history rejects a preset id that no longer exists (it would crash the replay) and de-duplicates ids on load.
- Fixed: the queue's patch toggle is an `aria-pressed` button beside the tablist, counts within the active tab, and return rows carry their patch.
- Fixed: the zone readout only exists once the cordon stands (a scheduled future start no longer shows it), and the verdict replays only an entry it shows.
- Corrected the numbers doc section 3 to the shipped extraction constants (one supply, no cast rescue).
- Deferred (minor): two same-day zone orders collapse into one book effect while both are charged; the gate-leak and lost-spill engine calls are covered at the pure function, not end to end; `clearRunHistory` has no UI.
- Task 3 follow-up (trust recovery): a what-if sweep in the numbers doc 5 - passive recovery while strain is under 60 at 0.005/day keeps trust at 49% and cuts D120 deaths from 9.5k to 2.4k. Not a constant; a report for the owner.
