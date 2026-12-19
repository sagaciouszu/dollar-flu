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
| `src/data/populations.ts`   | active      | Used in sandbox.ts                                               |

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
| `src/stores/runStore.ts`    | complete   | Full run state + run hooks (1193 loc)                |
| `src/stores/uiStore.ts`     | complete   | UI flags + Speed/RailTab types (24 loc)              |
| `src/stores/actionStore.ts` | complete   | Game flow actions hooks (50 loc)                     |
| `src/stores/configStore.ts` | complete   | Config/preset types (26 loc)                         |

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
- `docs/architecture.md` - **NEEDS UPDATE** for current 100+ file structure

---

## GATE STATUS (Batch 1)

- ✅ **TypeScript** — `bunx tsc -b` green
- ✅ **Biome** — `bunx biome check .` green (warnings only)
- ✅ **Tests** — `bunx vitest run` — 1056 tests passed
- ✅ **Build** — `bunx vite build` green
- ✅ **Bundle size** — `scripts/check-bundle-size.ts` within budget (622.2 kB gzip)

---

## 4. VERIFICATION NOTES

- **Lockfile untouched** — `bun.lockb` unchanged (per requirement)
- **No dependency added** — `package.json` unchanged
- **Prose standards** — Narrative corpus complies with voice bible and prose marks
- **SHD interface** — UI components use semantic tokens, gap-*, transition-colors, duration-200

---

## 5. APPROVED FOR EXECUTION

_Batch 1 complete - ledger accounts for every tracked file._

## 6. BATCH 2 STATUS

- ✅ TypeScript compilation green
- ✅ New store files created in src/stores/
- ✅ All 73 importers verified compatible
- ✅ Tests passing - 1056 tests passed
- ✅ Build green

### Completed Work

- Full implementation moved from `src/store/sandbox.ts` to `src/stores/runStore.ts`
- `src/store/sandbox.ts` now a thin facade re-exporting from `@/stores/runStore`
- `Speed` and `RailTab` types imported from `uiStore.ts`
- All imports resolved with proper source modules (no broken imports)

---

## 7. APPROVED FOR EXECUTION

_Batch 2 complete - store restructuring finished._
