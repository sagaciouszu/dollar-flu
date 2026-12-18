# Changelog

Notable changes to Dollar Flu. Earlier history lives in the git log.

## Unreleased

### Added

- The watch-first board: at board width the map is the hero, a wire strip under it carries the day's tally, and the open document docks on the right edge.
- The watch instrument fills an empty dock: condition, Rt and both goal readouts.
- A borough with filed events opens its newest event straight from the map.
- Inline prose marks: a thought reads italic in the info tint, a written excerpt in the data face, emphasis semibold. The convention is `docs/prose-marks.md` and the content lint enforces it.

### Changed

- The day report page is gone: the walk crosses midnight, the tally stays on screen, and the dock shows the last order's receipt beside the watch instrument.
- The pin strip replaces the map rail, and the queue's back control returns to what was open before it.
- The text scale opens at 100%; the 125% step stays in settings.
- The keys row aligns with the content column, and the settings and overflow buttons stay anchored to its right edge.
- The controls dialog is Settings now, and the field briefing is rewritten in the speaker's own voice.

### Fixed

- A related-file link shows only once its archive entry is filed, so every link opens its own entry instead of the index's first.
- Instrument stats are cut to two decimals for display; the engine keeps full precision.

### Added (earlier)

- CI on pull requests and master: biome, typecheck, coverage with thresholds, a production build, a bundle budget and the Playwright suite on chromium.
- Coverage baseline (88% statements, 76% branches) with a `bun run coverage` script.
- E2E specs for the core loop, the archive, the phone keycap sheet, and axe scans of the board, the open file and the archive.
- Seed-invariant fuzz test, share-code round-trip property test, and an archive cross-reference test.
- `docs/architecture.md`: how the layers fit together.

### Changed

- Main bundle 2.38 MB to 1.99 MB: the kit gallery, compare panel, archive and verdict screens now load on demand.
- Dropped the unused Borda 300 and 800 weights.
- The footer hides the version line below 600px instead of squeezing the key hints.
- ENTER is labelled ISSUE ORDER; 0 is the hold key.

### Fixed

- The open file could not scroll inside the locked board shell, leaving orders out of reach.
- The board overflowed the viewport at 320px; the six instruments fold to a band at phone width.

### Content

- Every event and archive body rewritten in the in-game register, then audited and repaired for truth, logic, voice and tone.
- Four desk notes converted to human documents (ECHO fragments, a clerk's diary, a posted notice).

## 0.6.0 - the operational period

- Rebuilt the board as the operational period frame: head, situation field, desk lines, open file, queue, promises and keys.
- The quiet ledger: one document, one line per system, and one home for every key fact.
- The endgame spine carried through the second half of the year, with its decisions on the desk.
- Utilities as a full ladder: warnings, failure crises and recovery beats in the status rail.
- The file record as a navigator, with every ruler mark live.
