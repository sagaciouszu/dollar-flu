# Dollar Flu - polish and debug plan

> **For agentic workers:** execute the batches in order, one gated commit each. Tick the
> ledger as they land. A batch is done only when the full gate is green and the acceptance
> check passes. Batches marked BLOCKED wait on an owner decision - do not decide them here.

**Goal:** Decide what needs doing next in Dollar Flu and start it: polish what the player
sees and feels, debug what is wrong or rotting, without reopening settled calls.

**Architecture:** Master (this checkout) is the live line; `design/iteration-dec19` in
`/home/sredshaw/Work/doller-flu-design` is the design line that prototyped the remaining
adopted concepts. Ports happen one concept per batch, adapted to master - never a branch
merge. Every batch keeps the SHD look and game voice and leaves the gate green.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright, Biome, bunx
(`~/.bun/bin/bun` is not on PATH).

**Spec inputs:**

- `docs/research/design-concept-calls.md` - the twelve adopted concepts and where each landed.
- `/home/sredshaw/.local/share/opencode/files/docs/dollar-flu-map-interactive-brief.md` - the map
  brief; section 5.5 (selection hierarchy) and 13.8 (legend) drive the plate batches.
- `docs/architecture-audit.md` and the merged architecture review
  (`/opt/vault/tmp/opencode/architecture-review-2026-12-23T04-57-51-891Z.html`) - 16 deepening
  candidates, none dispatched.
- The playthrough audit ledger
  `/home/sredshaw/Work/doller-flu-design/docs/plans/2026-12-22-playthrough-audit.progress.md`
  (it lives on the design line, not here): PROTECTED / CONTAINED endings unreached,
  22 of 291 events unobserved, stale harness scripts.
- The five owner cards still waiting: passive trust recovery, strain thresholds, Guard
  deployment severity, sealed chapter names, share-code day cap.

## Baseline (master 8f172d8, 2026-12-23)

The gate is green before anything in this plan runs:

- unit: 130 files / 1036 tests passed
- Playwright: 33 passed (desktop + phone projects)
- tsc: clean; biome: exit 0 (111 infos, 0 errors)
- build green; main chunk 1942.0 kB raw / 626.0 kB gzip of the 2050 / 660 budget

## Settled - do not reopen

- Cash is no longer a variable: removed (56c2627..57aeac8, follow-ups b7626ad). Money is a
  fixed seed route only.
- Queue (the stack) and wire (tally and rows) are built here (4584d87, d4e9f82, 8f172d8).
- The other adopted concepts are prototyped only on the design line (see the calls table).

## Review focus (failure modes this work can introduce)

1. A legend row with no mark on the plate, or a mark with no row - the brief's rule is
   "every row has a mark on the plate or is deleted".
2. The pin/patch target split double-firing or losing keyboard reachability.
3. The watch-floor grid squeezing the map below a usable size at 320 / 600.
4. A port dragging design-line CSS classes that master does not define.
5. A repaired sweep still reading a removed field later in the file.
6. Any batch changing more than its own concern - master's unrelated files stay alone.

## Waiting on you

These are the five cards already on the table. They are not decided here; each batch that
depends on one is marked BLOCKED and names the card.

| Card                      | Options on the table                                     | What it changes                                                                                                    | Blocks                                        |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Passive trust recovery    | none / 0.005 / 0.01 per day                              | Whether a run can survive containment; PROTECTED / CONTAINED endings; Guard trust floor; the trust-recovery events | B20 endings, B21 event coverage, Guard tuning |
| Strain thresholds         | re-scale the bands                                       | Strain events, unrest, measure costs, the strain readouts                                                          | Balance sweeps, strain-event coverage         |
| Guard deployment severity | suppression 0.55 / 0.72 / 0.86 / 1.0, consent weight 0.5 | Whether the Guard ladder helps or is a trap                                                                        | Guard line balance                            |
| Sealed chapter names      | the sealed titles                                        | Codex / archive chapter content                                                                                    | Codex polish                                  |
| Share-code day cap        | how many days a code carries                             | Share-code length and decode tests                                                                                 | Share-code batch                              |

Other parked calls, not among the five: the wire ticker / hour rail, the archive shelf, the
Dark Zone budget, and the six digest cards on the design-iteration page.

## Batch order

Priority is player value first, then rot, then blocked work. "Polish" is what the player sees
and feels; "debug" is what is wrong or rotting.

| #   | Batch                                                             | Kind   | Status             | Why here                                                         |
| --- | ----------------------------------------------------------------- | ------ | ------------------ | ---------------------------------------------------------------- |
| B01 | Repair `scripts/decision-sweep.ts` after the cash removal         | debug  | done - 126268e     | Small rot, running it proves the fix                             |
| B02 | The plate's marks mean one thing each                             | polish | done - d9e8868     | Brief 5.5; fixes a real colour collision and a click trap        |
| B03 | The map legend names every mark on the plate                      | polish | done - ec20a29     | Brief 13.8; MapInstrument is built but unused                    |
| B04 | Watch-floor shell: map hero only while no file is open            | polish | done - a751e32     | Adopted concept, smallest port, clears the shell for later ports |
| B05 | Briefing tabs: the wall first read, tabs on re-open               | polish | done - 2f1fc89     | First screen every player meets                                  |
| B06 | Verdict scorecard: 2x2 grades with the last-run delta             | polish | done - 4477c1f     | End of every run                                                 |
| B07 | Phone thumb sheet: orders in a bottom sheet                       | polish | done - b1a8d94     | Phone is a first-class width                                     |
| B08 | Map lens board (one lens + layer toggles)                         | polish | done - 1f19fc1     | The main surface; the five-group legend depends on it            |
| B09 | Dark Zone cordon + legend (gate and books deferred)               | polish | done - 1e4d84c     | Content depth on the plate                                       |
| B10 | SHD chart instrument (hand-ruled frame, capacity line, event pin) | polish | done - 0041a89     | Verdict/curve legibility                                         |
| B11 | Archive margin notes (persisted per entry)                        | polish | done - 60438f3     | Depth for the lore readers                                       |
| B12 | Docs ledger refresh (test and bundle counts)                      | debug  | done - this commit | The audit ledger's current numbers are stale                     |
| B13 | Event coverage census in this repo                                | debug  | baseline - 82f33cc | 279 events here; 42 unobserved, 4 provably trust-gated           |
| B14 | Flaky-test watch (repeat the suite, record any flake)             | debug  | done - no flakes   | The 60s timeout lesson; no flake is known today                  |
| B20 | Ending reachability (PROTECTED / CONTAINED)                       | debug  | BLOCKED            | Needs the trust-recovery card                                    |
| B21 | Guard line balance                                                | debug  | BLOCKED            | Needs Guard deployment severity (and trust recovery)             |
| B22 | Strain threshold pass                                             | debug  | BLOCKED            | Needs the strain card                                            |
| B23 | Sealed chapter names                                              | polish | BLOCKED            | Needs the sealed-names card                                      |
| B24 | Share-code day cap                                                | debug  | BLOCKED            | Needs the share-code card                                        |
| B25 | Wire ticker / hour rail                                           | polish | BLOCKED            | Parked concept row                                               |
| B26 | Archive shelf                                                     | polish | BLOCKED            | Parked concept row                                               |
| B27 | Architecture deepening candidate                                  | debug  | BLOCKED            | You pick one of the 16 below                                     |

## Ready batches

Each batch: write the failing test when behaviour changes, run the full gate, commit once
with a conventional message.

### B01 - Repair `scripts/decision-sweep.ts` after the cash removal

**Files:** `scripts/decision-sweep.ts`
**Reason:** the cash removal deleted the cash metrics from the sweep's metric set, but the
row printer still reads `m.cash`, `m.cashPeak`, `m.cashMean` - the script dies with
`TypeError: undefined is not an object (evaluating 'm.cash.toFixed')` before printing its
report. `balance-sweep.ts` still runs (verified today).
**Acceptance:** `~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/decision-sweep.ts <one-event>`
prints the full report with exit 0, and no removed field is read (`rg 'cashPeak|cashMean|m\.cash'`).
**Gate:** full gate; the script itself is not part of the gate.

### B02 - The plate's marks mean one thing each

**Files:** `src/components/period/BoroughPlate.tsx`, `src/quiet.css`,
`src/components/period/__tests__/BoroughPlate.test.tsx`
**Reason:** brief 5.5 names a real collision: the selected borough (amber 16% fill + amber
stroke), the worst-borough dot and the filed pins are all amber, so three meanings share one
colour. The same section calls opening the newest event on a patch click "a trap for order
placement" - split the targets: the patch path selects the patch, the pin opens the event.
**Acceptance:** at most one amber mark on the plate; a borough with a pin still selects its
patch on path click and opens the file only from the pin mark; keyboard does both; the axe
e2e stays clean.

### B03 - The map legend names every mark on the plate

**Files:** `src/components/period/BoroughPlate.tsx` (render `MapInstrument` under the plate),
`src/components/period/__tests__/BoroughPlate.test.tsx`
**Reason:** `MapInstrument` exists in the kit but only the gallery uses it. Brief 13.8: the
legend is the catalogue - collapsed to one summary line, expanded into groups base to
situation, and every row must have a mark on the plate (delete the rest). This plate draws
SCOPE (borough hairline, selected patch) and EVENTS (filed pin, worst-borough dot): four
encodings. ORDERS / ZONE / READING rows arrive with B08 / B09.
**Acceptance:** collapsed by default with `LEGEND` and the count in the summary; each row's mark
exists on the plate and each plate mark has a row (a test asserts the two sets are equal);
no invented group.

### B04 - Watch-floor shell: the map is the hero only while no file is open

**Files:** `src/App.tsx`, `src/components/period/SituationField.tsx`, `src/quiet.css`,
`src/components/period/__tests__/SituationField.test.tsx` (port of design-line 80d30e8)
**Reason:** adopted concept "Watch-floor shell A - the document". With a file open the map
should step back to a stamp at board width; it currently stays full width.
**Acceptance:** `SituationField` carries `data-file="open|closed"` from the same `fileOpen`
rule that picks `FileSheet`; the CSS demotes the plate to `clamp(64px, 8vw, 110px)` only when
a file is open; the width ladder 320 / 600 / 1008 / 1280 keeps the document readable.

### B05 - Briefing tabs

**Files:** `src/components/command/BriefingDialog.tsx` + its test (port of design-line 996d7ce)
**Reason:** the briefing is a seven-section wall on every load; the call is "the wall on the
first read, tabs on a re-open".
**Acceptance:** first open renders the wall unchanged; a re-open renders tabs with the same
content reachable; the "seen" fact persists like the design line's does.

### B06 - Verdict scorecard

**Files:** `src/components/command/RunVerdict.tsx`, `src/lib/run-history.ts` + tests (port of 577e299)
**Reason:** the run ends in a flat verdict; the call is a 2x2 graded scorecard against the last run.

### B07 - Phone thumb sheet

**Files:** `src/components/period/FileSheet.tsx`, `src/lib/use-media-query.ts`, `src/quiet.css` + tests (port of 2a5ab97)
**Reason:** adopted "Phone C - thumb sheet": orders in a bottom sheet, the hold ritual kept.

### B08 - Map lens board

**Files:** `src/components/period/BoroughPlate.tsx`, `src/quiet.css` + tests (port of 5402605 + 7586515)
**Reason:** adopted "Map C - lens board": one lens active (cases / trust / orders) plus layer
toggles. The trust lens has no per-borough value - it shows the city number unramped.

### B09 - Dark Zone inset

**Files:** `src/components/period/BoroughPlate.tsx`, `src/components/period/ZoneBooks.tsx` (if present on the design line), `src/quiet.css` (port of c2c15a7)
**Reason:** adopted "Dark Zone C - inset": the cordon and gate on the plate, the books under it.
**Note:** the Dark Zone budget is a separate parked call - check it before drawing more.

### B10 - SHD chart instrument

**Files:** `src/components/dashboard/EpidemicCurve.tsx` (port of dd1f678)
**Reason:** adopted "Charts B - SHD instrument": hand-ruled frame, capacity line, event pin;
the recharts removal also halved the chunk on the design line - check the bundle after.

### B11 - Archive margin notes

**Files:** `src/components/shd/kit/ArchiveCard.tsx`, `src/lib/archive-notes.ts` + tests (port of 9a07119)
**Reason:** adopted "Archive C - margin notes" - one persisted note per entry, versioned localStorage.

### B12 - Docs ledger refresh

**Files:** `docs/architecture-audit.md`
**Reason:** the ledger's current-state line says 129 test files / 1037 tests and 622.2 kB
gzip; today is 130 / 1036 and 626.0 kB. Historical batch sections stay as written.
**Acceptance:** the numbers match a fresh gate run; no historical section edited.

### B13 - Event coverage census (partly BLOCKED on trust recovery)

**Files:** a new `scripts/event-coverage.ts` or a unit test that drives the registry.
**Reason:** the design line's audit observed 269 of 291 events; this repo has 279 events and
no census. The census lists what never fires, and each unobserved event is either forced by a
test or shown dead. The trust-recovery events (`gov-trust-recovers-60`,
`ph-trust-recovers-55`, `ph-trust-recovers-80`) cannot fire without the trust card.

### B14 - Flaky-test watch

**Files:** none expected.
**Reason:** no flake is known today, but the suite carries full-horizon runs with a 60s timeout.
**Acceptance:** run the unit suite three times (and the Playwright suite twice); record any
test that fails once. A flake found becomes its own debug batch with the seed and trace.
One sighting is already recorded: an a11y color-contrast failure in the open-file/archive
test during B03 that did not reproduce.

## Blocked batches

| #   | Batch                   | Waiting on                                                       | What unblocks it                                            |
| --- | ----------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------- |
| B20 | Ending reachability     | trust recovery                                                   | a card answer; then sweep policies that survive containment |
| B21 | Guard line balance      | Guard deployment severity (+ trust recovery for the trust floor) | a card answer; then the guard-ladder sweep                  |
| B22 | Strain threshold pass   | strain thresholds                                                | a card answer                                               |
| B23 | Sealed chapter names    | sealed names                                                     | a card answer                                               |
| B24 | Share-code day cap      | share-code cap                                                   | a card answer                                               |
| B25 | Wire ticker / hour rail | owner                                                            | the concept row                                             |
| B26 | Archive shelf           | owner                                                            | the concept row                                             |
| B27 | One deepening candidate | owner pick                                                       | the pick below                                              |

## Deepening candidates (awaiting your pick)

From the merged architecture review. Each is a batch when picked; none is dispatched.

| #   | Candidate                                                                    | Tier            |
| --- | ---------------------------------------------------------------------------- | --------------- |
| 01  | The order-issuing gate (one rule ladder for store, palette, IssueBar, Enter) | Strong          |
| 02  | The order price: preview vs commit (one pricing module)                      | Strong          |
| 03  | The Guard stage ladder (one ladder, nine modules)                            | Strong          |
| 04  | The run harness and the audit gate (typechecked scripts, audit as a gate)    | Strong          |
| 05  | Measure liveness (one active predicate)                                      | Worth exploring |
| 06  | The open-decision seam                                                       | Worth exploring |
| 07  | Run state and start state in one config                                      | Worth exploring |
| 08  | EventContext assembled per caller                                            | Worth exploring |
| 09  | The clock's aftermath mode                                                   | Worth exploring |
| 10  | Dark Zone books behind the boundary                                          | Worth exploring |
| 11  | Map click: patch or event                                                    | Worth exploring |
| 12  | Instrument bands in the strip                                                | Worth exploring |
| 13  | Prototype surfaces re-derive the game                                        | Worth exploring |
| 14  | Playwright and the dev server                                                | Worth exploring |
| 15  | The sim/lib seam has no direction                                            | Speculative     |
| 16  | Event registry order                                                         | Speculative     |

Note: B02 partially intersects 11 (map click: patch or event) by fixing the click target on
the plate, but the candidate is the wider seam and still awaits your pick.

## Global constraints

- SHD look and game voice preserved; `shd-interface` is the design language (this project
  has no ReUI components installed; the `@reui` registry is configured but unused).
- Gate per batch, in this order: `bunx vitest run`, `bunx playwright test`,
  `bunx tsc -b`, `bunx biome check .` (0 errors), `bunx vite build`,
  `~/.bun/bin/bun scripts/check-bundle-size.ts`.
- `bunx`, never `bun`, for the toolchain.
- Deletions only when proven dead (`rg` first).
- One conventional commit per batch on master.
- Master's unrelated files stay alone; another session may work in parallel.

## Ledger

| Batch | Commit                | Gate evidence                                                                                                                   |
| ----- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| B01   | 126268e               | vitest 130 files / 1036 passed; Playwright 33 passed; tsc clean; biome 0 errors; build green; bundle 626.0 kB gzip of 660       |
| B02   | d9e8868               | vitest 1037 passed; Playwright 33 passed; tsc clean; biome 0 errors; build green; bundle 626.1 kB gzip                          |
| B03   | ec20a29               | vitest 1038 passed; Playwright 33 passed; tsc clean; biome 0 errors; build green; bundle 626.4 kB gzip                          |
| B04   | a751e32               | vitest 131 files / 1039 passed; Playwright 33 passed; tsc clean; biome 0 errors; build green; bundle 626.5 kB gzip              |
| B05   | 2f1fc89               | vitest 1041 passed; Playwright 33 passed; tsc clean; biome 0 errors; build green; bundle 626.7 kB gzip                          |
| B06   | 4477c1f               | vitest 132 files / 1049 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 627.3 kB gzip                     |
| B07   | b1a8d94               | vitest 1050 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 627.9 kB gzip                                 |
| B08   | 1f19fc1               | vitest 1054 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 628.5 kB gzip                                 |
| B09   | 1e4d84c               | vitest 1055 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 628.7 kB gzip                                 |
| B10   | 0041a89               | vitest 133 files / 1057 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 628.5 kB gzip                     |
| B11   | 60438f3               | vitest 134 files / 1061 passed; Playwright 33; tsc clean; biome 0 errors; build green; bundle 629.0 kB gzip                     |
| B12   | this commit           | docs only; the gate below is the final-tree run                                                                                 |
| B13   | 82f33cc               | report script only (not in the gate): 3 policies x 3 seeds -> 237 of 279 events observed, 42 unobserved, 4 provably trust-gated |
| B14   | no commit (no change) | 3 unit runs: 1061 passed each; 2 Playwright runs: 33 passed each; no flakes                                                     |

Gate notes:

- B05 ports the tabs onto master's eight briefing sections (the design line has seven);
  the section content stayed master's, only the tab structure came over.
- From B02 on, `bunx biome check .` over the whole tree is red only because another
  session's untracked `docs/design/favicons/*.svg` carry no title. The gate ran biome over
  `git ls-files` instead; re-run the plain command once those files are committed or gone.
- B14 watch item: one a11y color-contrast failure was seen in the open-file/archive test
  while B03 landed and did not reproduce (two clean re-runs after it).
