# Releasing

Semantic versioning, applied strictly (semver.org):

- **MAJOR** changes when the player-facing contract breaks: a share code that no longer decodes, a saved state that no longer loads, a workflow removed with no replacement.
- **MINOR** adds player-facing capability in a backward-compatible way: a new surface, a new event family, a new setting.
- **PATCH** is everything else that ships: bug fixes, copy fixes, internal refactors, test and performance work.

Rules:

- The version is bumped **at release**, not per commit. While the work is on a branch, it lives under Unreleased in CHANGELOG.md.
- A release is one commit: the version in package.json and src/config/app.ts, plus the CHANGELOG section dated the same day.
- Fix-only releases get a PATCH bump. If a batch mixes fixes and features, the highest class wins (features: MINOR).
- The project stays on 0.x while the core loop is unsettled. The 0.x allowance in semver ("anything may change") is not a licence to skip the classification: before 1.0 a breaking change still bumps MINOR, and it must be marked BREAKING in the changelog.
- The footer shows the commit; the version names the release. They are different questions.
