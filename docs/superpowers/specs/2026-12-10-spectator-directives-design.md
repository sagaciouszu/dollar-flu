# Dollar Flu: Spectator Directives - Design

Status: draft
Date: 2026-12-10

## Intent

Dollar Flu has been a sandbox with a dashboard around it. This changes the
centre of gravity: it becomes a **spectator-first outbreak simulator** where
you step through a run, the events are the content, and you sit in the chair
of an SHD intelligence analyst - the researcher who reads the data, briefs the
agency and issues directives in response. The map and readouts stay as
context; the event stream and the ISAC dossier become the stage.

Why: the most interesting thing the app produces is the story of an outbreak
unfolding - and the most engaging way to consume it is one day at a time,
with authority over what the agency does next.

## Goals

- A stepper you can actually play with: step a day, step back into review,
  jump to the next event, play/pause.
- Events carry the experience: richer prose/lore, deterministic story beats,
  filters, and one-click navigation.
- Directives: every significant event offers one to three agency-wide actions
  you can issue on the spot, with visible consequences.
- The dossier reads like an ISAC briefing: what happened, where, the numbers,
  the lore, what you can do, and what it relates to.
- Keep the existing sandbox intact underneath - same engine, same presets,
  same share codes.

## Non-goals

- Per-patch directives (option B). The data model leaves room; the engine
  stays agency-wide for now.
- Branching choices with different endings (option C) - a later project.
- A scenario/beat editor UI. Story tracks are code for now.
- Multiplayer, accounts, or a backend.
- New art or a redesign of the SHD chrome.

- Maximize the three event natures together: deterministic beats guarantee the
  arc, emergent detectors react to the outbreak, and responsive events answer
  the player's interventions - the analyst always has something to read.

## Anti-goals

- The dashboard growing into a wall of controls again.
- Events interrupting stepping with modal dialogs - the dossier is a pane,
  not a popup.
- Auto-play that hides the step-by-step rhythm. Playback remains available,
  but stepping is the primary loop.
- Directives that silently change the run. Every issue is acknowledged in
  the feed and visible in the measures list.

## Constraints

- The engine is global-scope: interventions live in `RunConfig.interventions`
  and apply to the whole run (`src/sim/interventions.ts`). Only travel has
  level-specific effects (international vs domestic).
- Runs are deterministic: counter-based RNG keyed by (seed, patch, day, slot).
  Scripted beats must not disturb draw order.
- Share codes serialize `RunConfig` (Zod-validated); story selection must fit
  in that shape without bloating codes.
- No backend. Everything lives in the browser.
- Existing SHD visual language and ReUI components stay.

## Approaches considered

### Directive scope

- **A. Global action, event-themed fiction.** The event's level chooses which
  directive is offered, but it is agency-wide and labelled as such.
- **B. Per-patch actions.** "Lock down Manhattan" affects Manhattan only.
  Needs interventions to carry an optional patch and the step loop to compute
  contact modifiers per leaf.
- **C. Level-scoped where possible.** Travel actions for world/US events,
  contact actions for NYC - inconsistent because contact measures are global.

**Chosen: A now, B later.** Every event is playable immediately, and the
fiction (an agency issuing orders) makes agency-wide coherent. The directive
record carries a `scope` field so B can land without reworking the model.

### Deterministic story track

- **Script beats stored in `RunConfig`.** Fully serializable and shareable,
  but duplicates event fields and bloats share codes.
- **Script beats as coded `EventDef`s with `atDay`, grouped into tracks.**
  Small share codes (just a track id), easy to author, not user-editable.
- **Condition-first with a forced fallback.** Story beats fire when the state
  allows, otherwise at a fallback day - always lands, but is harder to reason
  about when debugging.

**Chosen: authorable script in the run config, with a coded default track.**
`RunConfig.story?: StoryId` selects a built-in track (small share codes) and
`RunConfig.script?: ScriptedBeat[]` carries authored beats. When `script` is
present it replaces the track's beats, so a scenario can be fully custom and
still travel through a share code. Beats are compact (short ids, prose fields
only where used); the default canon run stays a tiny id.

## Design

### The loop

1. Start a run (preset or shared scenario). The stepper is front and centre.
2. Step a day (or jump to the next event). Events land in the feed, filtered
   to the displayed day.
3. Open an event (one click) - the ISAC dossier fills the rail: prose, lore,
   numbers, related transmissions, and directives.
4. Issue a directive. It applies to the run immediately (agency-wide), is
   logged as an event of your own, and the dossier shows the current state.
5. Keep stepping. Deterministic beats guarantee an arc; emergent events fill
   it in.
6. At the end of the horizon (or extinction), a short run summary.

### Event model (`src/sim/events.ts`)

`EventDef` gains:

- `lore?: string` - the long-form ISAC prose shown in the dossier.
- `actions?: DirectiveId[]` - directives this event offers.
- `atDay?: number` - a deterministic beat: fires on or after this day
  regardless of state. `when` becomes optional when `atDay` is set.
- `topic?: string` - free-form grouping for filters ("containment",
  "collapse", "response", "finance").
- `nature?: "scripted" | "emergent" | "responsive"` - how the event came to
  exist: a deterministic beat, a threshold detector, or a reaction to the
  player's directives and the run's course. More of all three is better.
- `repeat?: { cooldownDays: number; max?: number }` - responsive events may
  fire again after a cooldown instead of being strictly one-shot.
- `chapter?: string` - the story arc label used by the dossier header.

`EventRecord` mirrors `lore`, `actions`, `topic`, `chapter`, `nature` and
`repeatKey` so the UI never needs the def table. One-shot `fired` ids stay the
default; repeating defs track their last fired day and count instead.

### Story tracks (`src/sim/stories.ts`)

```ts
type StoryId = "canon" | "containment";
type Story = { id: StoryId; label: string; beats: EventDef[]; suppress?: string[] };

interface ScriptedBeat {
  id: string;
  day: number;
  level: Level;
  patch?: PatchId;
  title: string;
  body: string;
  lore?: string;
  severity: EventSeverity;
  topic?: string;
  chapter?: string;
  actions?: DirectiveId[];
}
```

`RunConfig.story?: StoryId` (default `"canon"`) selects a built-in track;
`RunConfig.script?: ScriptedBeat[]` carries authored beats and replaces the
track's beats when present. Both travel in share codes. The engine merges the
effective beats with `DEFAULT_EVENTS`; `fired` ids keep them one-shot. A beat
that depends on the outbreak (e.g. "first US death") may keep a `when` _and_ an
`atDay` fallback: the condition fires it early, the day guarantees it.

Merge semantics: the union of the track's beats and `DEFAULT_EVENTS`, minus
`Story.suppress`. `DEFAULT_EVENTS` stays the ambient/emergent layer; canon adds
the deterministic arc on top (~8 beats in this pass) and suppresses nothing.
Purely additive means a containment run still sees canon-flavoured ambient
detectors - intended: the track is the arc, not the whole game. The story
picker lives in the Scenario panel; changing it restarts the run like every
other config change, and round-trips through share codes.

### Directives (`src/sim/directives.ts`)

```ts
interface Directive {
  id: DirectiveId;
  label: string; // "Suspend international travel"
  description: string; // what it does, in plain numbers
  scope: "agency" | PatchId; // A now; B later
  intervention: { kind: InterventionKind; strength: number; days?: number };
  params?: Partial<DiseaseParams>; // reserved for non-measure directives
}
```

A registry keyed by id. Applying a directive goes through the store
(`issueDirective(id)`): `applyIntervention` at the current day, push to the
engine, and append an entry to the store's directive log
("Directive issued: ...", the event's level/patch). Directives are idempotent
per kind (the engine already replaces a measure of the same kind).

Directive entries are **not** engine events: they are merged into the feed
from a separate store log, so "next event" keeps meaning story events rather
than stopping on the player's own orders. Timeline ticks and map milestones
likewise show story events only.

Directives are **live-edge only**: while reviewing a past day the buttons are
disabled with "Return to live to issue". The engine only moves forward and past
history is already recorded without the measure, so issuing at the reviewed day
would make the measures list and the recorded curve disagree. Rewind-and-replay
is a later feature, not this pass.

The first directive set: international travel, domestic travel, school
closure, workplace closure, masking, isolation, surge, bank holiday. Each maps
to an existing intervention kind, so no engine work is required.

### UI

- **Stepper** (near the map / header): previous day, next day, next event,
  play/pause, speed. Stepping back is review (already pauses); "Next event"
  seeks to the next event day at or after the displayed day.
- **Event feed**: one click opens the dossier. Filter chips: level
  (World/US/NYC), severity (All/Alerts/Info), and topic. The feed is
  cumulative up to the displayed day (`event.day <= day`, newest first) - it is
  the running narrative log, not just today's entries. Counts reflect the
  filters and the day. The newest event is marked; the focused event is
  highlighted and scrolled into view.
- **ISAC dossier**: title, chapter/level/patch breadcrumb, body, lore, stats,
  directives (buttons with scope label and effect summary), related
  transmissions, prev/next event navigation. It owns the rail while open.
  Opening it pauses the clock as a courtesy, but stepping stays available; if
  the displayed day moves before the event's day the dossier closes (no
  viewing the future).
- **Map**: selecting an event highlights its patch (and switches level when
  needed - already implemented).
- **Quick measures**: the existing Response panel stays one tap away, and
  directives reuse the same intervention plumbing.

### Data flow

Engine events -> store (`events`, `day`, `focusedEvent`, `dossierEvent`) ->
feed/dossier/map. Directives -> store -> `applyIntervention` + engine ->
history continues on the next step.

## Decisions made here

- Actions are agency-wide (A), framed as SHD/CDC directives; `scope` exists in
  the data for B.
- Story tracks are authorable: `RunConfig.script` serializes custom beats into
  share codes, with a coded default track for the standard canon run.
- Deterministic beats are `EventDef`s with `atDay`; they never touch RNG draw
  order.
- Directives reuse intervention kinds rather than a new effect system.
- The dossier is a rail pane, never a modal.

## Left to the builder

- The exact filter chip set and their layout.
- The directive registry contents and which events offer which directives.
- Stepper placement and iconography.
- Run-summary contents (or whether it ships in this pass).
- Test strategy: scripted-beat determinism, directive application, feed
  filtering, and the stepping loop.
