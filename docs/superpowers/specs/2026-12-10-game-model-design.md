# Dollar Flu Game Model Foundation: Design

Status: implemented
Date: 2026-12-10

## Intent

Dollar Flu has a working engine, a complete research corpus and a spectator loop, but mechanics, content and interface each carry their own copy of the same ideas: constants live in `interventions.ts`, lore lives in event strings, labels live in UI components. Adding one measure touches six files; adding one event invents its own prose and stats; the same trust value means three different things.

This document defines one shared model for game state, measures, events and lore, so a new mechanic, a new chapter and a new screen can each be added on one layer without breaking the other two.

Why now: the pandemic-measures research (nine reports) is complete and maps evidence to features (`08-game-mapping.md`); the Green Poison canon dossier (`00-green-poison.md`) is complete; the Spectator Directives pass established the event/dossier loop. The next step is the foundation for turning those findings into mechanics.

## Goals

1. One typed vocabulary: resource, axis, measure, event, archive entry, preset.
2. Every research-backed number is defined once, with provenance (canon, research, placeholder) and confidence.
3. New mechanics are registry data plus small engine wiring, not new subsystems.
4. Old share codes keep decoding: new `RunConfig` fields are optional with runtime defaults.
5. Lore is addressable: chapters, archive entries and dossiers have ids that events unlock and the UI renders generically.
6. The UI can render any new measure, event or resource without a bespoke component per item.

## Non-goals

- Per-patch directives. `Directive.scope` stays reserved.
- Branching endings, a scenario editor, rewind.
- Accounts, backend, multiplayer.
- New per-patch compartments: `PatchEpi` keeps its compartments and History keeps its 10-field layout.
- Reworking the RNG or the SEIR core.

## Anti-goals

- A second source of truth for a constant.
- Mechanics with no content, or content with no mechanic.
- One-off UI for a single event.
- A catalogue of seventy measures where none of them interact.
- Numbers in the UI that cannot be traced to the model.

## Approaches considered

1. **Big-bang rewrite.** Rewrite sim and UI around a new model. Rejected: breaks share codes and the test suite, and the engine is healthy.
2. **Layered registry model (chosen).** Keep the engine, add declarative registries and optional fields; migrate constants and prose into them; the UI reads registries.
3. **Content-only expansion.** More events and lore without mechanics. Rejected: produces exactly the jigsaw problem this push exists to avoid.

## The model

### Layers

```
docs/research + canon dossier          evidence
        v
src/sim/model/* registries             measures, resources, archive, presets
        v
engine                                 reads RunConfig + registries
        v
events                                 read state, emit EventRecord
        v
store                                  feed merge, view state
        v
SHD interface kit                      generic renderers
```

Rule: arrows point one way. The UI never invents a number; events never invent a resource; registries never import React.

### Vocabulary

```ts
type Provenance = "canon" | "research" | "placeholder";
type Confidence = "high" | "medium" | "low";

interface EvidenceRef {
  provenance: Provenance;
  confidence: Confidence;
  source: string; // short citation, e.g. "Brauner 2021 (02 5.3)"
  note?: string;
}
```

Every registry number carries an `EvidenceRef`. A dev readout lists entries with missing evidence.

### Resources

Live scalar stocks the agency manages. Stored as optional `RunConfig` fields (the existing `trust?` pattern), mutated through engine setters, serialized when set.

```ts
interface Resources {
  trustGovernment: number; // 0-1, default 0.5
  trustPublicHealth: number; // 0-1, default 0.5
  strain: number; // 0+, unbounded social cost, default 0
  vaccineDoses: number; // doses available, default Infinity
}
```

- `trust` stays as a fallback: `trustGovernment ?? trust ?? 0.5`.
- Adherence: contact measures read government trust; vaccination and isolation read public health trust.
- `strain` is not a score out of 100. It is pressure accumulated from restriction days, enforcement and coverage; events fire on thresholds (protest, unrest, court).
- `vaccineDoses` caps mass and ring vaccination strength.

Resources are live state, not history. Reviewing a past day shows current values marked LIVE, and History stays at 10 fields. A resource timeline is a later project. Non-goal: no new per-patch resource in this pass.

### Severity axes

```ts
interface SeverityProfile {
  restriction: 0 | 1 | 2 | 3 | 4 | 5; // R: advisory -> hard lockdown
  enforcement: 0 | 1 | 2 | 3; // E: ordinary -> armed or abusive
  legality: 0 | 1 | 2 | 3; // L: statutory -> invalidated but still applied
  coverage: number; // 0-1 fraction of the population subject
}
```

Stored optionally on `Intervention`. Severity affects the model in three narrow ways: `restriction` selects the fatigue half-life for the entry, `enforcement` and `coverage` feed strain accrual, and `legality: 3` fires a court event. It never multiplies contact strength directly. An intervention without a profile behaves exactly as today.

Evidence: report 06 (R/E/L axes and burden), report 07 (severity vs outcome is not monotone).

### Measure registry

One table becomes the authority. `MODIFIER_STRENGTHS` and `FATIGUE_HALF_LIFE_DAYS` become derived maps so no call site changes.

```ts
type MeasureFamily = "containment" | "treatment" | "surveillance" | "logistics" | "finance";

interface MeasureDef {
  kind: InterventionKind;
  label: string;
  family: MeasureFamily;
  contactAtFull: number; // replaces MODIFIER_STRENGTHS
  fatigueHalfLifeDays: number; // replaces FATIGUE_HALF_LIFE_DAYS
  adherenceCurve?: "decay" | "ramp" | "flat";
  capacityAtFull?: number; // surge
  travelAtFull?: number; // travel kinds
  severity?: SeverityProfile;
  trustCostPer30Days?: number;
  rungs?: { label: string; strength: number; evidence: EvidenceRef }[];
  evidence: EvidenceRef;
}
```

New kinds in this pass: `gatheringLimit`, `lockdown`, `curfew`, `travelQuarantine`.

Starting rungs (from `08-game-mapping.md`, all to calibrate):

| Kind             | Rung               | Strength     | Evidence             |
| ---------------- | ------------------ | ------------ | -------------------- |
| gatheringLimit   | gatherings <= 1000 | 0.23         | 02 5.3, medium       |
| gatheringLimit   | gatherings <= 100  | 0.34         | 02 5.3, medium       |
| gatheringLimit   | gatherings <= 10   | 0.42         | 02 5.3, medium       |
| lockdown         | stay-at-home       | 0.13         | Brauner 2021, medium |
| lockdown         | R2 area cordon     | 0.45         | 06 5.7 placeholder   |
| lockdown         | R3 hard lockdown   | 0.55         | 06 5.7 placeholder   |
| curfew           | night curfew       | 0.08         | 04 3.2, low          |
| travelQuarantine | arrivals held      | travel stage | 04 3.3, medium       |

Rung semantics: `Intervention.strength` stays a 0-1 share of the kind's ceiling. A rung is a labelled strength preset, and its displayed effect is `strength x contactAtFull`. No preset or share code changes. `travelQuarantine` uses `travelAtFull` on the travel stage instead of contacts.

Interaction rule: clamp the product of active reductions so the bundle reduction cannot exceed 0.78 (remaining contacts >= 0.22), the observed 77-85% bundle. This replaces the current 0.05 floor. Confirm in implementation.

Adherence: keep the half-life and floor. Masks use the `ramp` curve because mask wearing rose while distancing fell (05 3.1).

### Event schema extensions

`EventDef` and `EventRecord` gain optional fields:

- `archiveId?: string` unlocks a lore entry.
- `resourceDelta?: Partial<Resources>` moves trust, strain or doses.
- `measure?: { kind: InterventionKind; strength: number; days?: number }` enacts a measure.
- `confidence?: Confidence` shows an evidence tag in the dossier.
- `related?: string[]` cross-references events or archive ids.

Existing fields (`nature`, `topic`, `chapter`, `repeat`, `actions`, `lore`, `stats`) stay.

### Lore model

```ts
type ChapterId = string; // "01-bank-notes", "02-seal", ...

interface Chapter {
  id: ChapterId;
  order: number;
  title: string;
  summary: string;
}

interface ArchiveEntry {
  id: string; // "GP-01-03"
  chapter: ChapterId;
  title: string;
  body: string; // ISAC prose
  provenance: Provenance;
  sources?: string[];
  subject?: { kind: "agency" | "faction" | "person" | "strain" | "place"; id: string };
  unlocks?: {
    eventIds?: string[];
    measureKinds?: InterventionKind[];
    presetIds?: PresetId[];
  };
}
```

- Chapters are the arcs. Archive entries are the collectibles. Dossiers are archive entries with a `subject`.
- One `ArchiveCard` renders any entry; one `ArchiveIndex` lists them by chapter and subject. `unlocks` is a back-index for the archive UI, not a gating system: there is no progression state in this pass. The archive opens as an overlay from the command bar (list plus detail on kit primitives), not a new route.
- Every event with lore links an archive entry. A test enforces that every chapter has at least three entries and every entry is reachable from an event or a preset.
- Provenance is shown in fiction: canon reads as SHD ARCHIVE, research as ANALYST MODEL, placeholder as AGENT NOTE.

Voice: ISAC. The `lore-bible` skill defines the voice rules (research on ISAC quotes, cadence and register is in progress).

### The six loops

Each loop needs at least one emergent detector and one responsive directive.

| Loop           | State             | Feedback                                                                          | Hooks                       |
| -------------- | ----------------- | --------------------------------------------------------------------------------- | --------------------------- |
| Adherence      | trust, fatigue    | trust -> adherence -> incidence -> hardship -> trust                              | protest, fatigue events     |
| Capacity       | hospital load     | infections -> load -> CFR ramp -> deaths -> panic                                 | hospitals full, surge       |
| Money          | cash pressure     | severity -> hoarding -> run -> holiday or guarantee -> cash contact -> infections | bank run, deposit guarantee |
| Travel         | travel scale      | risk -> voluntary drop -> imports -> mandates -> fatigue -> rebound               | border closure, rebound     |
| Social licence | strain            | restriction x enforcement -> strain -> protest or court -> trust                  | protest, invalidation       |
| Vaccine        | doses, acceptance | doses x acceptance x efficacy -> coverage -> incidence                            | vaccine release, hesitancy  |

### CFR ramp

Replace the binary capacity cliff with a logistic ramp over 50-150% occupancy:

```
cfr = cfr + (cfrOverwhelmed - cfr) * ramp(load)
```

Evidence: mortality OR 1.17 at 101-150% of ICU baseline, 2.63 at 151-200%, 3.26 above 200% (report 01/02).

### Money regime

`cashPressure: "normal" | "hoarding" | "run"` is derived from deaths, trust and strain, not stored. Detectors fire on transitions. `bankHoliday` and `depositGuarantee` act on it; `cashQuarantine` and `cashRationing` are added as measures. A `cashRouteMultiplier` scenario knob defaults to 1 (realistic) with the canon preset at 100-500 (fiction amplification).

### Travel split

`travelScale` separates voluntary (risk perception, no fatigue) from mandated (fatigues). Arrival quarantine becomes the `travelQuarantine` measure. Per-level distance exponent (world 1.0, US 1.5, NYC 2.0) and hub boosts follow the travel research.

### Presets as scenarios

Six presets exist. Add three using existing fields plus a story track:

- `voluntary` (Sweden archetype): no measures, panic on, trust 0.7.
- `cordon` (China archetype): lockdown 0.55, trust 0.4, aggressive auto-response.
- `border-only` (Japan archetype): `travelIntl` at full strength, nothing else.

Every preset gets a one-line briefing in the label table, and reuses the existing `canon` or `containment` story track. No new StoryId in this pass.

### Provenance and balance

A balance table lists every model constant that changes outcomes: disease presets, measure ceilings, fatigue half-lives, travel calibration, capacity, adherence floor and trust scale. New registry entries carry evidence at creation; existing constants get evidence during W5 and may be marked placeholder where the research has no number. The dev panel can dump it.

## System frame

Boundary: the state inside one run (720 days, three patch levels) plus the
agency's resources. Outside: player skill, real policy, and anything the
share code does not carry.

Time scales: one day per engine step (the decision cadence), one run of 720
days (the campaign), and one dossier read (seconds, the attention scale).

Core loop: read the day's transmissions, open a dossier, choose a directive
or none, step, then read the change on the map and the KPIs.

Meta loop (proposed): finish or abandon a run, unlock archive entries,
change the next run's preset or script, begin again.

Bridges: archive unlocks are the only persistent reward; a directive must
change the next day's state or it is decoration; the run summary feeds the
next scenario choice.

Mental model: every decision-critical rule needs a cue, a prediction and
confirming feedback. Examples: a measure's Rt delta appears before you issue
it; the trust cost shows on the directive; the capacity load labels the CFR
in force.

Traces to check before shipping: first use (default preset, no measures),
typical (canon run with a few directives), expert (full bundle plus
vaccine), recovery (late response after an early wave), saturation (every
measure at cap), adversarial (directive spam, bank-holiday loop).

## Decisions made here

- Two trust reservoirs; single `trust` kept as a fallback.
- The measures registry is the single authority; legacy maps derive from it.
- Severe-response axes (R/E/L/coverage) are stored, and harm is never folded into one score.
- Bundle contact reduction is capped at 0.78.
- Lore is a registry with chapters and provenance, not event-local prose.
- New `RunConfig` fields are optional; the share code version stays 1.
- No new per-patch compartments in this pass.

## Left to the builder

- Exact registry file layout (`src/sim/model/` vs one file per registry).
- Which events unlock which archive entries.
- ISAC voice specifics (owned by the `lore-bible` skill).
- Balance numbers marked placeholder.
- Test strategy per registry.

## Execution map

```
G0 contract: this doc + SHD interface kit doc + skills shd-interface, lore-bible
 |
 +-- W1 engine: resources, measures, severity, CFR ramp, money regime, travel split
 +-- W2 content: archive, chapters, events, presets, directives
 +-- W3 interface kit: Base UI SHD primitives + gallery
 +-- W4 screens: command bar, feed, dossier, controls, compare, map chrome
 |
G1 engine tests | G2 content validation | G3 kit gallery | G4 screen migration | G5 balance + verification
```

Workstream details, the subagent roster and the self-handoff prompt live in `2026-12-10-foundation-handoff-design.md`.
