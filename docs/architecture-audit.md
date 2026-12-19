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
| `src/data/nyc-basemap.json` | parked      | Built from Census TIGER geometry, needed for future map features |
| `src/data/populations.ts`   | active      | Used in runStore.ts                                              |

---

## COMPONENTS

All 125+ components verified imported and used. See `src/components/` for full listing.

---

## LIBRARY FILES

| File                       | Status     | Notes                                                                |
| -------------------------- | ---------- | -------------------------------------------------------------------- |
| `src/lib/use-telemetry.ts` | **ACTIVE** | Used in production App.tsx as React hook wrapper around telemetry.ts |
| `src/lib/debug-log.ts`     | active     | Debug logging utility                                                |

---

## STORE FILES

| File                        | Status     | Notes                                                |
| --------------------------- | ---------- | ---------------------------------------------------- |
| `src/store/sandbox.ts`      | refactored | Thin facade that re-exports from `@/stores/runStore` |
| `src/stores/runStore.ts`    | complete   | Full run state + run hooks (1190 loc)                |
| `src/stores/uiStore.ts`     | complete   | UI flags + Speed/RailTab types (24 loc)              |
| `src/stores/actionStore.ts` | **REMOVED** | Dead file, never imported                        |
| `src/stores/configStore.ts` | **REMOVED** | Dead file, never imported                        |

---

## SIM FILES

Core simulation logic. All files verified imported and used.

---

## TESTS

131 test files, 1056 tests total. All green.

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
- ✅ **Tests** — `bunx vitest run` — 1056 tests passed
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — 642.55 kB gzip, within 660 kB budget
- ✅ **Playwright** — `bunx playwright test` — 33 tests passed
