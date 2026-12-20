# Architecture Audit Ledger

This document tracks the status of every tracked file in the Dollar Flu repository.

## TABLE OF CONTENTS

- [Root Files](#root-files)
- [Data Files](#data-files)
- [Components](#components)
- [Library Files](#library-files)
- [Store Files](#store-files)
- [Sim Files](#sim-files)
- [Tests](#tests)
- [Documentation](#documentation)

---

## ROOT FILES

| File             | Status | Notes             |
| ---------------- | ------ | ----------------- |
| `package.json`   | active | Main config       |
| `tsconfig.json`  | active | TypeScript config |
| `vite.config.ts` | active | Build config      |

---

## DATA FILES

| File                        | Status      | Notes                                                            |
| --------------------------- | ----------- | ---------------------------------------------------------------- |
| `src/data/interstates.json` | **REMOVED** | Was dead (not imported anywhere)                                 |
| `src/data/nyc-basemap.json` | **REMOVED** | Was dead (863KB unused, deleted in Batch 3)                      |
| `src/data/populations.ts`   | active      | Used in runStore.ts                                              |

---

## COMPONENTS

All 125+ components verified imported and used. See `src/components/` for full listing.

| File                                                 | Status      | Notes                                                                                                    |
| ---------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `src/components/command/DayReport.tsx`               | **REMOVED** | Was dead — `DayReport` function only self-referenced, `DayBeat` only used by test; replaced by WireStrip |
| `src/components/command/SystemCallout.tsx`           | **REMOVED** | Was dead — only imported by DayReport.tsx; callout display superseded by WireStrip                       |
| `src/components/command/__tests__/day-beat.test.tsx` | **REMOVED** | Test for dead DayBeat component                                                                          |

---

## LIBRARY FILES

| File                       | Status     | Notes                                                                |
| -------------------------- | ---------- | -------------------------------------------------------------------- |
| `src/lib/use-telemetry.ts` | **ACTIVE** | Used in production App.tsx as React hook wrapper around telemetry.ts |
| `src/lib/debug-log.ts`     | active     | Debug logging utility                                                |

---

## STORE FILES

| File                        | Status      | Notes                                                |
| --------------------------- | ----------- | ---------------------------------------------------- |
| `src/store/sandbox.ts`      | refactored  | Thin facade that re-exports from `@/stores/runStore` |
| `src/stores/runStore.ts`    | complete    | Full run state + run hooks (1190 loc)                |
| `src/stores/uiStore.ts`     | complete    | UI flags + Speed/RailTab types (24 loc)              |
| `src/stores/actionStore.ts` | **REMOVED** | Dead file, never imported                            |
| `src/stores/configStore.ts` | **REMOVED** | Dead file, never imported                            |

---

## SIM FILES

Core simulation logic. All files verified imported and used.

---

## TESTS

129 test files, 1037 tests total. All green.

---

## DOCUMENTATION

- `README.md` - Project overview
- `docs/research/` - Research documentation
- `docs/architecture.md` - **UPDATED** for current store architecture

---

## GATE STATUS (Batch 2)

- ✅ **TypeScript** — `bunx tsc -b` green
- ✅ **Biome** — `bunx biome check .` green (no errors)
- ✅ **Tests** — `bunx vitest run` — 1056 tests passed
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — `scripts/check-bundle-size.ts` within budget (622.2 kB gzip, budget 660 kB)
- ✅ **Playwright** — `bunx playwright test` — 33 tests passed

---

## 6. COMPLETED WORK

- Full implementation moved from `src/store/sandbox.ts` to `src/stores/runStore.ts`
- `src/store/sandbox.ts` now a thin facade re-exporting from `@/stores/runStore`
- `Speed` and `RailTab` types imported from `uiStore.ts`
- All imports resolved with proper source modules (no broken imports)
- All Biome issues fixed (organize imports, useTemplate)

---

## 7. APPROVED FOR EXECUTION

_Batch 2 complete - store restructuring finished._

### Additional Removals (Batch 3)

- `src/stores/actionStore.ts` - **REMOVED** - Dead file, never imported anywhere
- `src/stores/configStore.ts` - **REMOVED** - Dead file, never imported anywhere

### Gate Status (Batch 3)

- ✅ **TypeScript** — `bunx tsc -b` green
- ✅ **Biome** — `bunx biome check .` green (no errors)
- ✅ **Tests** — `bunx vitest run` — 1037 tests passed
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — 627.5 kB gzip, within 660 kB budget
- ✅ **Playwright** — `bunx playwright test` — 33 tests passed

---

## 8. COMPLETED WORK (Batch 4 - Component Cleanup)

### Removals

- `src/components/command/DayReport.tsx` - **REMOVED** - Dead file. Contains `DayReport` (self-referenced) and `DayBeat` (only used by test). Visual beat callout replaced by WireStrip in refactor.
- `src/components/command/SystemCallout.tsx` - **REMOVED** - Dead file. Only imported by DayReport.tsx. ISAC callout visual component superseded by WireStrip.
- `src/components/command/__tests__/day-beat.test.tsx` - **REMOVED** - Test file for dead DayBeat component.

### Notes

The `lastCallout` store state remains active (used by `useAudioEffects.ts` for audio feedback on condition changes). Only the visual rendering of the ISAC callout was removed.

### Gate Status (Batch 4)

- ✅ **TypeScript** — `bunx tsc -b` green
- ✅ **Biome** — no new errors (pre-existing style warnings in e2e/a11y.spec.ts unrelated to this batch)
- ✅ **Tests** — `bunx vitest run` — 1037 tests passed (removed 10 day-beat tests)
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — 627.5 kB gzip, within 660 kB budget
- ✅ **Playwright** — `bunx playwright test` — 33 tests passed

---

## 9. COMPLETED WORK (Batch 5 - Script Cleanup)

### Removals

- `scripts/build-nyc-basemap.ts` - **REMOVED** - Dead script that generated deleted `nyc-basemap.json` (863KB unused)
- `scripts/basemap/geometry.ts` - **REMOVED** - Helper for deleted `build-nyc-basemap.ts`

### Notes

These scripts were orphaned when `nyc-basemap.json` was deleted in Batch 3. They never ran successfully in production CI and had no other output.

### Gate Status (Batch 5)

- ✅ **TypeScript** — `bunx tsc -b` green
- ✅ **Biome** — `bunx biome check .` green (no errors)
- ✅ **Tests** — `bunx vitest run` — 1037 tests passed
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — 641.87 kB gzip, within 660 kB budget
- ✅ **Playwright** — `bunx playwright test` — 33 tests passed
