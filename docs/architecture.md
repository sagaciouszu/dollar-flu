# Architecture

Dollar Flu is a React + Vite app around a deterministic outbreak simulation. Data flows one way:

```
src/data  →  src/sim  →  src/stores  →  src/components
 (inputs)    (model)      (run state)     (the terminal)
```

## Layers

**`src/data` - the raw inputs.** `populations.ts` holds the population rows and patch metadata that become the patch tree; `geo.ts` builds the map geometry from the atlases through topojson; `threads.ts` holds the story threads.

**`src/sim` - the model, with no React in it.**

- `engine.ts`: `OutbreakEngine`, a staged SEIR + hospital model per patch (susceptible, exposed and infectious stages, hospitalised, recovered, dead), stepped a day at a time and aggregated up the tree.
- `tree.ts`, `aggregate.ts`, `travel.ts`: the patch tree, exact aggregation and gravity travel.
- `disease.ts`, `rt.ts`, `capacity.ts`, `severity.ts`: transmission, reproduction number, hospital load and severity.
- `money.ts`, `resources.ts`, `utilities.ts`: cash pressure, resources and the utilities ladder.
- `directives.ts`, `interventions.ts`: the order registry and the 15 intervention kinds with their ladders and costs.
- `rng.ts`, `history.ts`, `time.ts`: the seeded RNG (counter-based), bounded history and day/hour helpers.
- `presets.ts`, `stories.ts`: the nine run presets and the event stories.
- `events/`: the event definitions (spine, ambient, decisions, mirror, utilities) that file documents during a run.
- `model/`: events runtime, documents, cast, archive entries (six chapters) and balance constants.

**`src/stores` - modular run state.** The store architecture is split into 4 modules:

- `runStore.ts` - Core run state and hooks: `SandboxState`, `RunState`, `StepCause`, `ScenarioLike`, plus run hooks (`useSandbox`, `useArchiveActivated`, etc.) and helper functions (`selectLastArrival`, `selectArchiveActivated`, `handledEventIds`, etc.)
- `uiStore.ts` - UI types only: `Speed`, `RailTab`, `UtilitiesReading` - simple type definitions
- `actionStore.ts` - React action hooks: `usePlay`, `usePause`, `useSetSpeed`, `useHold`, `useAdvanceDays`, etc. - thin wrappers around `useSandbox`
- `configStore.ts` - Config types: `ScenarioLike`, `ShareCode`, plus type re-exports (`RunConfig`, `PresetId`, `BranchDef`, `AutoResponse`)

**`src/store/sandbox.ts` - Facade module.** Re-exports everything from `@/stores/runStore` for backwards compatibility with 73 existing importers.

**`src/lib` - pure helpers.** Share codes (`scenario.ts`), choice previews, deadlines, horizons, regions, archive unlocks, verdicts, playback, keybinds and the rest. Nothing here renders.

**`src/components` - the terminal.**

- `period/`: the operational frame (head, the map hero, pin strip, desk lines, wire strip, the dock with the open file, queue, promises or watch instrument, keys, shell).
- `command/`: orchestrators and dialogs (briefing, controls, run menu, theme shift, audio, keycap sheet).
- `dashboard/`: the dossier, the live beat and the epidemic curve.
- `sandbox/`: controls, compare panel and about/debug dialogs.
- `shd/kit/`: the SHD design kit on Base UI primitives.
- `ui/`: the Base UI wrappers (dialog, tooltip, sonner).

**`src/store/__tests__/` - Test files.** Tests for sandbox store behavior, state transitions and selectors.

**Styling.** `index.css` carries the design tokens and font faces; `operational.css` the period shell and instruments; `quiet.css` the desk and file layout.

## Behaviours that matter

- **Determinism.** The engine is seeded: the same seed and orders reproduce the same run, which is what share codes and A/B comparison rely on.
- **One source of truth.** The engine holds the simulation; the store holds the run; components hold nothing that another component also owns.
- **Content is data.** Events and archive entries are plain definitions, checked by the prose and cross-reference tests.
- **Performance.** The main chunk is budgeted in CI (`scripts/check-bundle-size.ts`); heavy screens load on demand.
