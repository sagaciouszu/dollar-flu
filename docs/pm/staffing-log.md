# Staffing log — PM receipts

PM-owned (project-manager brief §9). One receipt per fired child: Asked for /
Delivered / Fell short / Correction. The gate baseline below is the §16.2
reference; it is not a firing.

## Gate baseline — 2026-12-28 (PM-run, combined tree `7349b54` + `14c75b7`)

- `bunx tsc -b` — clean
- `bunx biome check .` — clean, 464 files
- `bunx vitest run` — 151 files, 1168 tests passed
- `bunx playwright test` — 44/44 passed on clean re-run. First full run under
  load: 41 passed, 3 timeouts (design-lab surface, mobile issue bar, mobile
  Archive desk line waiting on the Advance button); all three passed
  individually in 3–5s and in the idle full re-run (32.6s). Recorded as a
  load flake, not hidden.
- `bunx vite build` — ok
- `bunx tsx scripts/check-bundle-size.ts` — main chunk 1974.2 kB raw /
  632.6 kB gzip, budget 2050 / 660 kB (raw 3.7% and gzip 4.2% under ceiling;
  watch the trend)

No firings recorded yet.
