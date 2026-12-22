# Design iteration - what changed

One page, no ledgers. The full record is `docs/research/design-iteration-study.md`; the work plan and
every ruling are in `docs/plans/2026-12-19-design-iteration.md` and its progress ledger.

## What this was

A six-hour design iteration on Dollar Flu: study every system, write a plan, prototype, then re-study
what the prototype taught. Twenty-eight commits on `design/iteration-dec19`, each behind the
full gate (1,116 unit tests, 38 browser tests, build, bundle budget).

## Headline redesign decisions

1. **Price the whole order, not the stamp.** A standing order's telegraph now shows its 30-day strain
   (daily severity net of decay), and severity is inherited per _measure_ rather than per order, so the
   same act costs the same whichever event offered it.
2. **The archive files by chapter, pages, and remembers.** Chronology is chapter-first (a stray
   timeline value can no longer file a Dark Zone document inside Chapter I), the graph pages instead of
   truncating at 60, and the cross-run codex persists in localStorage.
3. **The command palette commands.** Ctrl/Cmd+K now runs the clock and desk actions and the open file's
   orders - but a standing order is only _selected_ there; the 600ms hold in the file is still the one
   way to commit an irreversible order.
4. **The promise ledger separates what is owed from what might be.** The preview follows the selected
   order and never the first option by default.
5. **One live region per arrival, one settle per condition rung** - both reduced-motion guarded and
   tested.
6. **Stack hygiene.** Removed six declared-but-unused packages (`pixi.js`, `@dnd-kit/*`,
   `@tanstack/react-table`); corrected the credits; split the dev routes for real. Engine evaluation:
   React + DOM/SVG stays - a canvas engine would cost the accessibility tree, text selection and native
   focus in a game that is text and decisions.
7. **The Dark Zone keeps its own books.** Contamination rises with the cases inside the line and
   falls with supplies and crews; the gate is the player's to seal, supply or open, and it leaks
   travel when open; a stabilised zone halves the cordon's strain, a lost one spills contact for a
   month. The two end states file their own priority events and archive entries, and the systems
   strip prints the books.
8. **The meta loop is visible.** A run ledger keeps the last twelve ended runs (rank, reason, day,
   preset, seed) in localStorage and the verdict lists them and replays the newest seed.

## What a player would notice

- A standing order shows the month it will cost, not just today.
- Troops on a cordon now cost what troops on the street cost - and the numbers showed that makes Guard
  deployment a pure loss (parked for a balance call).
- Ctrl+K can advance the clock, open the briefing, archive or verdict, and issue the open file's orders.
- The promises page shows only what you actually selected; the other order's consequences stay hypothetical.
- The archive's chronology puts documents in their own chapter; the graph keeps drawing past 60 entries.
- A screen reader announces each new file once.
- The first week teaches one verb at a time in the file dock (read, weigh, remember) instead of a wall.
- The map now draws what you are reading: the world, the US, or the boroughs.
- Case counts read as whole people everywhere - the instrument line had been the one place printing
  fractions.
- Severity is one language everywhere (the feed and the file had different words and two different
  success marks), and the dim meta type now meets contrast at its recipe, not just where the a11y test
  happened to look.
- Mask mandates start imperfect and reach full adherence in a month instead of never changing.
- Once the cordon stands, the systems strip shows its contamination and gate, and the zone's orders
  move those books.
- The verdict remembers your last runs, and one of them can be replayed from its seed.
- The queue can be narrowed to the borough selected on the map.
- The six instruments are grouped: OUTBREAK for what the virus is doing, LEGITIMACY for what your
  orders cost. The group words are there at board width and step out of the way on a phone.

## What the numbers say (docs/research/design-iteration-numbers.md)

- A coherent early bundle cuts canon deaths by orders of magnitude (~300x in the pre-activation
  120-day experiment; the 5000-infection activation start has not been re-measured) - and every
  effective policy ends at 0% trust.
  Reassurance every 15 days holds trust at 16% and halves the deaths again. The economy is playable;
  its steady state is far below the 28% start.
- The cash multiplier is a real dial (D120 active +45% at 1000 vs cash-off) but the "run" regime never
  fires: the score peaks at 0.74 against a 0.8 threshold.

## Decided in this iteration (was parked, now settled)

- The owner's calls (rev 6): collapse stays canon's lesson and "hold the line" is added; the Dark
  Zone is a system; cash is the ignition vector, not a resource loop (no more tuning); the vaccine
  keeps the susceptibility channel; the codex stays counts-only; the share-code day cap stays.
- The Guard is a ladder now: JTF, federalized Guard, contractors, the Last Man Battalion, each with
  its own price. The numbers say stage 1 is the only defensible one and escalation is a trap.
  Every stage is offered in a run, each event gated on the previous stage being in force, so the
  ladder can be climbed to the rogue end, where the battalion enforces its own rules and the line
  stops answering to the city.
- Canon's cash multiplier: 100 -> 400 (the vector goes from 1-5% to ~15% of active cases by D120).
- Strain: clamped at 100 in the engine; the readout's "100+" is the ceiling, so the number shown is
  the number used.
- Guard suppression in the unrest score: 0.25 -> 0.35 - more truthful, though it does not yet flip the
  Guard's verdict.
- The vaccine now rides its own susceptibility channel by default (measured: the contact channel gave it
  zero extra protection under a full bundle), and the Rt readout - which had been ignoring every active
  measure - now includes both the measures and the protection. Contact stays selectable for comparison.
- The cash "run" threshold stays at 0.8: the sweep shows the regime is narrative only, so it is not worth
  a balance change without your word.
- The Dark Zone is a system, not a set piece: the gate books are wired into the run (orders, strip
  readout, travel leak, strain, loss and stabilisation events).

## Parked for you (options in the plan ledger)

- Cash route: the threshold stays 0.8 for now; the sweep (D109 at 0.72, D103 at 0.70, D90 at 0.65) is there if you want the regime to fire later.
- Strain: measured since - clamping at 100 changes no outcome (every consumer normalises and the readout already shows "100+"), so only re-scaling the thresholds would change play.
- Guard deployment: lower its severity, or accept that repression is a trap and say so in the fiction
  (the unrest weight was already raised once).

- Codex shelf: whether sealed chapters may be named at all.
- Share-code scripted beats: keep the permissive day cap or tighten it to the 365-day horizon.

## What did not change, and why

One compact number formatter now serves the simulation's prose and the terminal's tables, and the
systems strip no longer derives an announcement line nothing reads.

React, Vite, Tailwind, Base UI, Vitest, Playwright stay: the game is dense terminal UI and decisions;
the primitive A/B found native select competitive for short settings lists but not worth a churn of the
SHD popup. No new dependencies were added.
