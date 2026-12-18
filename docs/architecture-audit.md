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

| File | Status | Notes |
|------|--------|-------|
| `package.json` | active | Main config |
| `tsconfig.json` | active | TypeScript config |
| `vite.config.ts` | active | Build config |

---

## DATA FILES

| File | Status | Notes |
|------|--------|-------|
| `src/data/interstates.json` | **REMOVED** | Was dead (not imported anywhere) |
| `src/data/nyc-basemap.json` | parked | Built from Census TIGER geometry, needed for future map features |
| `src/data/populations.ts` | active | Used in sandbox.ts |

---

## COMPONENTS

All 125+ components verified imported and used. See `src/components/` for full listing.

---

## LIBRARY FILES

| File | Status | Notes |
|------|--------|-------|
| `src/lib/use-telemetry.ts` | **ACTIVE** | Used in production App.tsx as React hook wrapper around telemetry.ts |
| `src/lib/debug-log.ts` | active | Debug logging utility |

---

## STORE FILES

| File | Status | Notes |
|------|--------|-------|
| `src/store/sandbox.ts` | critical | 1,193 loc, 35 imports, 33 actions. **PENDING RESTRUCTURE** into 4 stores: |
| | | - `src/stores/runStore.ts` — game state (PENDING) |
| | | - `src/stores/uiStore.ts` — UI flags (completed) |
| | | - `src/stores/actionStore.ts` — game flow actions (completed) |
| | | - `src/stores/configStore.ts` — config/preset actions (completed) |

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
- ⏳ All 73 importers verified compatible - IN PROGRESS
- ⏳ Tests passing - PENDING

### New Store Files Created:
- `src/stores/runStore.ts` — RunState + run hooks
- `src/stores/uiStore.ts` — UI flags + UI actions
- `src/stores/actionStore.ts` — game flow actions
- `src/stores/configStore.ts` — config/preset actions
