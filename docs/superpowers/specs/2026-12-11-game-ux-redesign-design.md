# Dollar Flu Game UX Redesign: Design

Status: draft for approval
Date: 2026-12-11
Approach: A - the command board (chosen by the partner)
Story model: dramatized emergence - deterministic, reactive to the player's choices
Clock: the player owns it; autoplay is an optional accelerator; no rewinding
Base: master after merging the foundation branch `big-push` (commit 028a0a0, 2026-12-11)

## Intent

Dollar Flu has a real game underneath - a 720-day SEIR engine, a patch tree,
events with directives, trust, interventions, presets and share codes - but its
interface reports instead of playing. It was built as a web dashboard wearing
the Division skin, and styling has not fixed that.

This redesign starts from the player experience. The player is an SHD agent
running an outbreak response: they read the situation, decide under
uncertainty, commit an order, and watch the consequences land. The interface's
job is to make that loop feel like command: a map that is the board, a dossier
that is always at hand, a clock that belongs to the player, and consequences
that are severe, legible and irreversible.

SHD stays as the visual language. The "terminal" framing is not binding: the
interface may behave like a field command instrument, not a text console.

## Goals

1. The app reads as a game at every map level - world, US, NYC - not a dashboard.
2. The player owns the clock: step-by-day is primary; autoplay is an optional
   accelerator.
3. Every choice is consequential and irreversible. No rewind, no take-backs.
4. The situation always reads as dire, and collapse is signalled the moment it
   is plausible - never after it is too late.
5. Events integrate the pandemic, behaviour and civic research at the right
   point in the in-game timeline, and react to what the player did.
6. SHD identity is preserved: one surface, edge anchoring, one accent per
   meaning, keycaps, the 12px floor, mechanical motion.
7. The simulation, game model and share codes are unchanged. New content uses
   optional fields only.

## Non-goals

- Engine mechanics changes: new RNG, rewind, new per-patch compartments, or
  share-code version changes.
- A scripted campaign with authored chapters as the spine (the partner chose
  dramatized emergence instead).
- Multiplayer, accounts, backend persistence.
- A new art direction or a new type system outside the SHD contract.
- Replacing the map projection or geography data.

## Anti-goals

- A dashboard with more decoration.
- Modal storms: routine state interrupting the player.
- Choices that are only "wait" or "spend time".
- Colour-only danger, or numbers without consequence.
- Hiding depth from expert players behind a toy interface.
- A forecast that lies, or a dread meter that cries wolf.
- Losing the sandbox: presets, compare, share codes must survive.

## Constraints

- Preserve behaviour and share-code compatibility unless this design is
  explicitly approved to change them.
- 12px text floor; keyboard path for every action; state never colour alone;
  reduced motion honoured; empty, loading and error states for every data
  region.
- SHD contract: one surface, one active thing, one accent per meaning, edge
  anchoring, keycaps, mechanical motion, no card grid.
- Browser budget: the map is SVG, the feed is virtualised, and no screen may
  block the main thread.
- Responsive: 320, 600 and 1008px are first-class widths.
- Bun toolchain; the existing test suite must stay green.

## Approaches considered

| Approach                      | What it is                                                                                                                                                                 | Trade-off                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **A. Command board (chosen)** | Full-bleed map at every level, edge roles (dossier left, status right, keys bottom), player-owned day clock, forecast strip, triage inbox, authored dossiers, run verdict. | Most work; touches every screen. Keeps the sandbox and makes the day the unit of play.                                        |
| B. Dossier campaign           | The run as a sequence of heavy decision scenes; the map recedes.                                                                                                           | Strongest Frostpunk-style drama, weakest sandbox: parameter tweaks, compare and replay stop making sense; heavy content cost. |
| C. Instrument panel           | Keep the current dashboard architecture and make it game-legible.                                                                                                          | Lowest risk, fastest, but the architecture is the problem; likely fails the core complaint.                                   |
| D. Field map                  | Bad North restraint: map, one context dossier, everything else on demand.                                                                                                  | Most game-like and readable, but the story must be summoned; weak for dramatized emergence.                                   |

A wins because it keeps the sandbox while making the day the unit of play, and
it can absorb D's restraint inside its edge rails.

## Experience target

```text
The player repeatedly reads a day of transmissions, decides under uncertainty,
issues an order (or deliberately holds), and steps the day to watch the
consequences.
The interesting tension is acting on incomplete information with irreversible
choices, while a clock the player owns makes every step a commitment.
The player should learn the causal model (contacts -> infections -> hospital
load -> deaths -> trust -> adherence) and eventually master triage under
scarcity.
Success looks like a player who can predict tomorrow's direction before
stepping, and can explain after a run why it went the way it did.
The design must avoid a dashboard that reports without demanding, and a slot
machine that punishes without telling.
```

## Loops and bridges

Core loop:

```text
read the day -> notice what changed -> open the one that matters ->
weigh 2-3 orders (or hold) -> commit -> step -> watch the consequence ->
update the model -> read again
```

Meta loop:

```text
finish or abandon a run -> read the verdict ->
choose a preset or parameter change -> begin again
```

Bridges: the verdict feeds preset choice; the archive deepens the current run's
story; share codes and compare feed experimentation. A directive must change the next
day's state or it is decoration; the verdict must name decisions, not just
scores.

## The command board

### Zones

```text
+--------------------------------------------------------------+
| COMMAND BAR  sector / date / day / step / speed / alert        |
+--------------------------------------------------------------+
| NEXT DAY RESOLUTION STRIP  (forecast, ordered, hoverable)      |
+----------------+--------------------------------+------------+
| DOSSIER RAIL   |            MAP                 | STATUS     |
| dossier        |   world / US / NYC             | condition  |
| transmission   |   lenses, pins, reticle        | capacity   |
| inbox tabs     |   legend (one line)            | trust      |
|                |                                | strain     |
|                |                                | cash       |
+----------------+--------------------------------+------------+
| OPERATIONS DECK  available orders / selected region actions    |
+--------------------------------------------------------------+
| KEYCAP FOOTER  space / arrows / 1-4 / esc / ?                   |
+--------------------------------------------------------------+
```

- **Command bar (top).** Navigation and system state: SHD mark, sector code,
  in-game date and day, the step control ("ADVANCE DAY"), speed controls for
  the optional accelerator (1x/4x/16x/64x), alert level, detection status,
  and the run menu (presets, compare, share code, archive, settings).
- **Resolution strip.** The next day's queued resolutions in execution order:
  new cases and deaths (ranges), capacity threshold crossings, measure
  effects, event triggers, trust and strain shifts. Each item expands on
  focus/hover to exact numbers and the reason. It exists to turn "step and
  hope" into "read the future, then choose".
- **Dossier rail (left, permanent).** The current event dossier, the latest
  transmission, and tabs for Inbox / Log / Archive. One dossier at a time.
- **Map (centre).** The board. Three levels with semantic zoom, lenses, pins,
  a selection reticle and a one-line legend.
- **Status rail (right).** The condition instrument plus the vital
  readouts: hospital capacity, trust (government and public health), strain,
  cash regime. Each is a word, a glyph and a number - never colour alone.
  The condition ladder keys off the lower trust reservoir, because that is
  the binding constraint.
- **Operations deck.** Contextual orders for the selected region or dossier.
  At narrow widths it collapses into the dossier.
- **Keycap footer.** Every action has a visible key hint or text label.

### Responsive behaviour

- **1008px+:** the full five-zone board above.
- **600-1007px:** command bar compresses to date, step and alert; the status
  rail becomes a chip row under the command bar; the dossier rail becomes the
  lower half of the screen, always present; the operations deck merges into
  the dossier.
- **320-599px:** map on top (about 45% height), dossier below (about 55%),
  status as a single condition line, operations as a sticky action row inside
  the dossier, keys in a "?" sheet. The dossier is never hidden - it changes
  shape, not existence.

### Map

- Levels: world -> US -> NYC. Level changes use the 600ms scanline sweep.
- Lenses, one at a time, each mapped to state the model actually has:
  infection pressure, hospital load, compliance (trust-derived), vaccine
  coverage. No lens invents a number; a lens repaints the same map and swaps
  the legend, and never opens a new screen.
- Pins: patient zero, milestones, hospitals, events, regions. Unlabelled at
  low zoom; labels appear with zoom and relevance.
- The selected marker gets the orange ring; the selected region gets the
  orange fill. One active thing.
- The map always shows the truth: no fake fog. Uncertainty is shown as
  ranges, question marks for undetected events, and "unreported" labels.

## The day loop

1. **Read.** New transmissions arrive in the dossier rail and as pins. The
   log records them. Nothing routine interrupts.
2. **Decide.** Open the dossier. It states the stakes, the options, the cost
   and the forecast for each option.
3. **Commit.** The choice is issued and locked. There is no undo. A
   confirmation is required only for irreversible, high-cost orders.
4. **Step.** Advance the day. If autoplay is on, it can auto-pause on
   decisions and on collapse thresholds.
5. **Resolve.** The day resolves with short, mechanical feedback: numbers
   tick, the map updates, events fire. One entrance animation at most.
6. **Record.** The log gains an entry. Pending consequences are marked and
   resolve on their day.

## Triage

Three tiers, with the player owning the interruption budget:

- **Interrupt** (auto-pause + dossier): a decision that needs an answer, and
  collapse warnings. Nothing else.
- **Queue** (Situation Log): incidents that need attention soon but not now;
  each entry links to its place on the map.
- **Log** (feed): everything else, filterable by severity, with counts
  (ALL / ALERTS / DECISIONS / INTEL).

Settings expose per-category interruption toggles. Defaults: decisions and
collapse interrupt; capacity, trust, money, travel and lore queue.

## Dread and consequence

The situation should always feel dire, and the player should know the moment
extinction is plausible. This is a UI-derived condition model over existing
state; it does not change the engine.

**Condition ladder** (shown in the status rail and as a one-line instrument):

| State             | Meaning                                 | Cue                                                        |
| ----------------- | --------------------------------------- | ---------------------------------------------------------- |
| STABLE            | holding, but the outbreak is live       | white/amber line, no pulse                                 |
| STRAINED          | capacity or trust is degrading          | amber, one glyph, trend arrow                              |
| CRITICAL          | a collapse threshold is within days     | red word + glyph + cause, edge ticks once per day          |
| COLLAPSE IMMINENT | the projected crossing is 1-3 days away | full-width banner naming the cause and the levers          |
| COLLAPSED         | a failure threshold has been crossed    | run verdict begins; the run may continue in aftermath mode |

- Inputs: hospital occupancy vs capacity, trust, strain, cash regime,
  death trend, detected status, and measure coverage.
- The ladder is always visible, never colour alone, and never cries wolf: a
  threshold crossing must be projected from the engine's own trajectory, not
  from a vibe.
- "Verge of extinction" gets a full-width, named warning: "HOSPITAL SYSTEM
  FAILURE IN 3 DAYS AT CURRENT TRAJECTORY" plus the actions that could change
  it. It appears once per day, not as a flashing loop.
- Collapse does not kill the run. Reaching COLLAPSED pauses the run and
  opens the verdict, which offers **continue in aftermath**. No engine-level
  loss condition is added.

## Events: research-integrated dramatized emergence

Events are generated from state and player choices, dated by the in-game day,
and written as present-day institutions and people (DCD, CERA, JTF, courts,
media, social platforms) - not generic plague tropes. Each event is a dossier
with stakes, two or three weighted choices, and consequences.

**Timeline acts** (a run is 720 days; acts are pacing, not scripts):

| Act         | Days    | What the world is doing                 | Event families                                                                |
| ----------- | ------- | --------------------------------------- | ----------------------------------------------------------------------------- |
| Emergence   | 0-14    | clusters, rumour, no certainty          | patient zero, hospital rumour, first detection chance                         |
| Detection   | 10-60   | agencies, declaration, markets          | detection, emergency declaration, first measures, public concern              |
| First wave  | 30-150  | capacity, deaths, fatigue begins        | hospital overflow, triage, protest, misinformation, bank run, court challenge |
| Strain      | 100-300 | adherence decays, trust splits, rebound | fatigue, travel rebound, enforcement scandal, vaccine race, hesitancy         |
| Second wave | 250-500 | strain, inequity, vaccine rollout       | vaccine safety shock, inequity, protest escalation, money regime              |
| Endgame     | 500-720 | endemic equilibrium or victory          | aftermath, verdict, archive                                                   |

Event families and their evidence sources:

- **Arrival and travel** (04): importation, border closure, quarantine,
  rebound, "days of delay bought".
- **Detection and messaging** (05): agency detection, media framing,
  misinformation (a real trust and vaccine cost), expert disagreement.
- **Capacity** (01, 06): hospital load, surge, triage, the CFR ladder, staff
  exhaustion, denied care.
- **Civic response** (05, 06): protest, court invalidation, enforcement
  scandal, legitimacy crisis, strain.
- **Money** (01): hoarding, bank run, holiday, deposit guarantee.
- **Vaccine** (05): release, supply, hesitancy, safety shock, inequity.
- **Fatigue** (05): adherence decay, mask ramp, rebound.
- **People** (The Division canon): named officials, teams and patients whose
  fate the player can affect; archive entries unlock their dossiers.

### Vaccine arc

The vaccine can fail. `vaccineEfficacy` already exists as a run parameter, and
the canon preset sets it to 0: the stockpile vaccine does not protect against
the chimera, which is the lore-accurate outcome.

- Stages: release -> trial read -> failure, partial or success -> fallout ->
  retrial decision -> outcome. At most two retrials.
- Fallout: public-health trust falls, rumour events amplify, adherence drops,
  protest may fire, and the archive gains the failed-trial entries.
- Retrial is a decision with real options: re-issue mass vaccination, fall back
  to ring vaccination, or accept the failure. Success is represented by an
  event enacting a stronger, longer mass-vaccination measure - never by
  editing disease parameters.
- The existing safety-shock and rumour events are the base this extends.
- The verdict records trials, failures and doses wasted.
- Failure is rare by construction: it can only fire when the vaccine is
  actually ineffective (efficacy at or near 0, the canon stockpile) after a
  sustained campaign. A matched vaccine does not fail this way.
- Timescales are real-world shaped but fit the run: stockpile release early;
  a trial read 30 days after a campaign; matched-vaccine authorisation 90-120
  days into the pandemic; production and distribution ramping in stages over
  60-90 days; a retrial about 60 days and a success lasting 120 days.
- Dose logistics (`vaccineDoses`) is not yet consumed by the engine; staged
  measure strength is the content-level proxy until an engine task wires it.
- A future engine project can make efficacy dynamic; this push stays
  content-only.

Every event choice must change state or foreclose a later option. A "hold"
choice is allowed only when it has a named cost ("hold: hospitals exceed
capacity in 4 days"). No choice exists just to consume time.

Events may use the optional game-model fields already designed (archiveId,
resourceDelta, measure, confidence, related). They must not require new
per-patch state or change the share-code version.

## Dossier and voice

- Dossier anatomy per the SHD contract: title, type line (glyph, status,
  distance), attribution, orange action row, level, body, stats, related.
- Three voices: ISAC for machine status (clipped, noun + state), human
  handlers for stakes and context, documents and archive entries for lore.
- ISAC never broadcasts a paragraph: one idea, 2-8 words, two short sentences
  at most. Longer copy is attributed to a human handler, an analyst or a
  document.
- Attribution is in-world and varied: a TV broadcast, a street rumour, a
  direct conversation quote, an analyst note, or a real-world parallel where
  it fits better. Long copy always has a named source; ISAC is never padded.
- Archive entries are the in-run codex: an entry is visible only once it has
  been activated in the current scenario, and the overlay is sortable by
  category (chapter: Bank Notes, The Seal, ...) or in chronological order.
- Confidence is shown in fiction: canon reads SHD ARCHIVE, research reads
  ANALYST MODEL, placeholder reads AGENT NOTE.

## Run identity, sharing and branching

- **Share the start, never the present.** A share code or saved scenario encodes
  the run's initial config (parameters, seed, starting measures, preset), not the
  live config mutated by directives, trust costs or toggles. The store keeps the
  initial config beside the live one; the share panel reads only the former,
  labelled SHARE START STATE. The schema and version are unchanged, so old
  codes still decode.
- **Every new run is its own challenge.** A new run draws a fresh seed unless
  the player explicitly enters one or loads a share code. Presets stop pinning
  one seed. A shared code reproduces its run exactly; A/B compare keeps both
  runs on one seed on purpose. Challenge events are gated by state and by
  choices, not a fixed calendar, so two runs with the same preset diverge.
- **Branches that persist.** A choice-flag layer in the UI store records what
  the player decided (permanent standing orders, temporary measures, refused
  orders, promises). Follow-up transmissions are scheduled from those flags
  with deterministic day offsets, can gate later dossiers, and survive for the
  rest of the run. Flags are not engine state and do not enter share codes; the
  archive records the branch the player took. This is how a choice can lead to a
  non-obvious path hundreds of days later.

## Lore reference and originality

The Division (1 and 2) is a reference for institutions, tone and the shape of
events - not a script to adapt.

- **Reference, not copy.** We borrow the premise grammar: an engineered
  smallpox-like strain, a sleeper federal agency under Directive 51, ISAC as
  the machine voice, CERA and the JTF as the response institutions, the Dark
  Zone as a quarantine precedent, and factions as social pressures. We do not
  reuse its missions, characters or plot beats.
- **Our timeline is our own.** Dollar Flu runs 720 days from a New York
  origin and generates its story from the simulation and the player's
  choices. Named officials, teams, patients and chapters are original to this
  project.
- **Inputs:** the Green Poison canon dossier
  (`docs/research/pandemic-measures/00-green-poison.md`), the Division lore
  timeline (`.research/division-lore-timeline.md`) and the `lore-bible`
  skill. Provenance is tagged: canon, research or placeholder.
- **In-world present day.** Events reference the institutions a 2020s
  outbreak would actually meet - city and state government, hospitals,
  courts, media, social platforms, banks, borders - under the SHD fiction,
  not a generic medieval plague.
- **Archive as the lore layer.** Chapters, dossiers and archive entries carry
  the backstory; the event cards carry the immediate stakes. The run verdict
  closes the arc.

## Choices

Directive card anatomy:

```text
TITLE
type line: family / scope / urgency
stakes: what happens if the situation is ignored
[ ACTION A ]  effect + cost + forecast (Rt delta, days, confidence)
[ ACTION B ]  effect + cost + forecast
[ DECLINE ]   only with a named consequence
```

- Costs are shown before commitment: trust, strain, money, capacity, doses.
- Consequences resolve visibly within 1-3 days; delayed effects get a
  pending marker in the log.
- Weighted choices name who gains and who loses.
- Irreversible, high-cost orders require hold-to-confirm; inspection never
  does.

### Permanence

Following Frostpunk's law model: once a law is passed it cannot be repealed,
and some branches are mutually exclusive. Dollar Flu splits orders the same
way:

- **Standing orders (rare, permanent for the run):** a declaration, a legal
  regime, a quarantine of a zone, mandatory vaccination. They change the
  rules of the rest of the run and cannot be taken back.
- **Measures (most orders):** issued with a duration, locked at the issued
  strength. They can be renewed, or lifted after a minimum term as a new,
  costly decision - never as an undo.
- **Review stays:** past days are read-only; the player can inspect history
  and the log, but cannot re-open a decision.

## Run verdict

A run can end four ways: **horizon** (day 720), **contained** (zero active
infections sustained for 14 days, offered as an early end the player
confirms), **protected** (the mass of the populace vaccinated - coverage
threshold set in balance - offered as an early end), or **collapse** (the
ladder reaches COLLAPSED: the run pauses and the verdict opens, with an
offer to continue in aftermath). An abandoned run gets the verdict marked
ABANDONED. Only the last is not voluntary, and it does not stop play.

When a run ends:

- Full statistics: the curve, the toll, peaks, days at each condition,
  measures used, trust and strain spent, vaccine coverage, per-level
  breakdown, and a CSV export. Available whenever the run ends, and
  re-openable from the run menu.
- What happened: the narrative read of those numbers.
- What you did: every directive, its day, its cost, its outcome.
- Who paid: named people and places affected.
- A verdict line and a rank, in ISAC/human voice.
- The archive entries activated this run, the share code, and a next-run
  suggestion.

This is where the story lands; it is not a stats page.

## Typography, colour and motion

Follow the SHD contract exactly:

- Borda for labels and titles, Chakra Petch for prose, Share Tech Mono for
  data. No fourth family.
- One accent per meaning: orange for you/active/objective, red for hostile,
  danger and collapse, yellow for warning and attention, teal for allies and
  information, green for contained and positive delta.
- Condition states always pair colour with a word and a glyph.
- Motion: one entrance per view, 200ms clip/opacity; map level change 600ms
  scanline; selection bracket 100-150ms; selected marker ring pulse 2s; feed
  arrival one flicker. No transition-all, no bounce, reduced-motion guarded.

## Accessibility

- Every hover reveal has focus and tap equivalents.
- Full keyboard path: step, speed, level, region select, dossier, inbox,
  actions, settings, archive.
- Screen-reader announcements for new decisions and condition changes.
- No colour-only encoding; legend always textual.
- 12px floor; prefers-reduced-motion; focus-visible rings on every control.
- Empty, loading and error states for map, feed, dossier, archive.

## Performance

- Map: SVG with memoised layers; no re-projection per frame.
- Feed: virtualised list; bounded length.
- Forecast: computed from engine state on step, memoised; never a per-frame
  simulation.
- Animations transform/opacity only.

## Phasing

- **P0 Foundations:** tokens, type, condition ladder, shell, command bar.
- **P1 Command board:** map levels, lenses, edge rails, responsive shapes.
- **P2 Day loop:** step, forecast strip, resolution feedback, autoplay.
- **P3 Events and dossier:** event programme, dossier anatomy, choices,
  archive.
- **P4 Triage:** inbox, log, interruption settings, alerts.
- **P5 Verdict:** run summary, archive review, share code.
- **P6 Polish:** accessibility, motion, performance, all widths, tests.

## Decisions made in review

- Archive entries are scoped to the run: only entries activated in the current
  scenario are visible, and a new run starts empty. This supersedes the earlier
  persistence call. The door stays open: the archive view takes the activated set
  as an argument, so a persistent collection can be merged in later without
  reworking the view. No persistence ships in this pass.
- Region selection contextualises agency-wide orders; it does not create
  per-region orders.
- Trust readout shows both reservoirs; the condition ladder uses the lower.
- "Money" maps to the existing cash regime; no new money stock.
- Map lenses map to existing state only; no invented supply or morale values.

## What is left to the builder

- Exact forecast computation from engine state and its confidence display.
- Event content: the specific events per act, their triggers, choices and
  copy, with provenance.
- Layout measurements, breakpoints and the dossier's responsive behaviour.
- Which existing sandbox controls move into the run menu and the operations
  deck.
- Test strategy and the visual pass at 320/600/1008.
- The condition-ladder thresholds, calibrated against real runs.

## Risks

- Forecast honesty vs performance. Mitigation: derive from engine state,
  show ranges, degrade to threshold warnings if a lookahead is too expensive.
- Event volume drowning the player. Mitigation: triage tiers, interruption
  budget, and a hard cap on interrupts per day.
- Content authoring cost. Mitigation: event families with reusable frames,
  research-backed templates, and the existing event schema.
- Losing sandbox users. Mitigation: keep presets, compare and share codes in
  the run menu, unchanged.
- Responsive dossier becoming a card stack. Mitigation: one dossier at a
  time, tabs not cards, no nested frames.
