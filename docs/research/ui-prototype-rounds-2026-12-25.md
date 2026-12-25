# UI prototype rounds (iterative) - 25 Dec 2026

Owner objective: audit the existing research (games, systems, UI/UX, human
behaviour / pandemic response, storytelling) and prototype a dozen rounds
of UI parts that are repetitive, lack a reason to exist, or need better
representation and clarity.

Method correction (owner, 25 Dec): rounds must be iterative, not sequential.
A first pass built fourteen one-shot A/Bs (commit af3fd87); that was a
catalogue, not iteration, and this document supersedes it. The dozen rounds
below are three problem tracks taken through four rounds each - today, v1,
v2, v3-converged - where every round's stated losses become the next round's
design input. Built in the Design Lab (?proto, surfaces 15-17,
src/components/design-lab/boards/RoundsBoard.tsx). Lab-only: nothing lands
in the game without an owner call.

Audits feeding the tracks: three parallel read-only audits on 25 Dec
(systems duplication, desk repetition, story surfaces) against the corpus
in docs/research/design-iteration-study.md, design-iteration-numbers.md,
design-iteration-digest.md, dark-zone-synthesis.md and
pandemic-measures/. Findings that did not become tracks are listed as the
backlog pool at the end, honestly un-iterated rather than dressed as rounds.

## Track A - order pricing (rounds 1-4)

Problem: the selected order's Rt/trust/strain price prints as wall ghosts,
a wall projection line, and a telegraph table simultaneously
(InstrumentWall, useOrderProjection, LiveBeat telegraph/row/footer),
against LiveBeat's own never-three-times rule.

- Round 1 (today): three formats at once. Baseline.
- Round 2 (v1): telegraph sole numeric table, wall direction glyphs only.
  Loss carried forward: magnitude vanishes from the wall, and Rt - the most
  rechecked number - has no magnitude anywhere but the file.
- Round 3 (v2): Rt stays numeric on the wall, trust/strain become glyphs.
  Loss carried forward: mixed formats read as inconsistency; two numeric
  authorities persist.
- Round 4 (v3, converged): wall shows selected label + direction only, no
  numbers at any width; telegraph is the sole exact price, pinned as a
  strip on the phone. Land candidate.

## Track B - today's beat and scheduled returns (rounds 5-8)

Problem: the newest beat is told as desk-line tape, wire row and queue row
in three vocabularies, DeskLines and queue counts drift on precluded
returns, and one scheduled return is worded across queue, ledger, receipt
and the period-unmounted file record.

- Round 5 (today): tape + wire + queue, returns x4. Baseline.
- Round 6 (v1): wire owns the beat, ledger owns returns, compact tape
  deleted. Loss carried forward: desk line goes silent about urgency when
  the queue is closed and the wire scrolled past.
- Round 7 (v2): urgency returns as a new-kind dot in the desk line, queue
  returns collapse to one count row, receipt shrinks to stamp + link.
  Loss carried forward: the dot is a second vocabulary in miniature.
- Round 8 (v3, converged): desk lines are counts only, from the one shared
  formula (precluded returns count only in the ledger); beat on the wire,
  action in the queue, returns in the ledger. Land candidate.

## Track C - the verdict page (rounds 9-12)

Problem: beneath the landed scorecard, ~10 equal-weight blocks restate
objectives three times (goals line, met-count, rows), measures as ledger
dates, levels as statistics, prior runs as the scorecard delta; the
coaching line is buried mid-scroll.

- Round 9 (today): scorecard over flat appendix. Baseline.
- Round 10 (v1): de-duplicate in place (measures into ledger columns,
  levels under statistics, archive as count + door, objectives once).
  Loss carried forward: still flat - the lesson sits below the record.
- Round 11 (v2): coaching line promoted under the rank. Loss carried
  forward: record-first readers pay a full scroll; auditors punished.
- Round 12 (v3, converged): rank + coaching + vs-last-run delta, then
  scorecard and curve, then the de-duped record folded under FULL RECORD.
  Land candidate.

## Corpus mapping

- Games / interesting decisions: a price legible once at the moment of
  choice (track A); teach at the moment of need, not broadcast (the
  DeskSlip verdict rounds 6-8 extend).
- Systems: one owner per quantity - one numeric home (A), one count
  formula and one returns owner (B), one threshold system (backlog round
  below). The numbers doc's trust-recovery sweeps (0.005 no rescue, 0.01
  adopted 23 Dec) are why cause-and-countdown surfaces matter: recovery
  only acts under strain 60, so a projected crossing is actionable.
- UI/UX hierarchy: grouping and locality over new facts; each track's
  converged form spends the same pixels on fewer, single-sourced facts.
- Human behaviour / pandemic response: adherence decays and most behaviour
  change is voluntary (pandemic-measures corpus), so pressure must read as
  caused and timed. Track A direction glyphs and the shipped per-rung
  Guard friction follow the same principle.
- Storytelling: the verdict is a lesson before it is a record (track C);
  returns are promises kept and should be owned by the ledger that promised
  them (track B). No round contradicts the shipped Dark Zone lore call
  (abandonment; extraction by seats only).

## Backlog pool (audited, not iterated - next cycles)

- Phantom SystemsStrip outbreak cells on rival thresholds (60/80, 0.95/0.8
  vs condition ladder): delete-the-cells is already justified; iterate
  only if a second strip is ever wanted.
- Condition word x2 with cause/days-to-failure never shown: one-line
  readout (CRITICAL - SOCIAL STRAIN - 2D) is ready-shaped; needs its own
  4-round cycle.
- Flat TRUST map lens (one % on five boroughs): active-share lens is the
  candidate; needs per-borough denominator work.
- Full period log built then unreachable; key hints x3 (footer/rows/bar);
  briefing first-read weight (core open, reference as ledes); archive
  paragraph collapse + bare-id related links; resolution-memo filler rows;
  return-page dual-unit header without door/record. Each is one cycle of
  the same method, in that order.

## Verification

Prototype-only change (Design Lab board + index): tsc, biome, vitest,
playwright design-lab/a11y renders, vite build within the 660 kB gzip
budget - recorded at commit time.
