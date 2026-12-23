# Dollar Flu // Outbreak Sandbox

An interactive, three-level outbreak sandbox: The Division's Dollar Flu extrapolated with real
epidemiology, starting in New York City today. Examine it at borough, US-state and world level,
steer the response, and compare counterfactual runs from shareable seeds.

![stack](https://img.shields.io/badge/stack-React%20%2B%20Vite%20%2B%20SHD%20kit-FF7F00)

## Run

```bash
bun install
bun run dev        # http://localhost:5173
```

## Scripts

- `bun run dev` - dev server (5173)
- `bun run build` / `preview` - production build / preview
- `bun run test` - Vitest (engine, lib, map and UI suites)
- `bun run typecheck` - `tsc -b`
- `bun run check` - Biome

Calibration and data scripts (run directly with bun, each has a header comment):

- `scripts/balance-sweep.ts` - deterministic balance report: fixed-seed policies against the balance contract
- `scripts/balance-utilities.ts`, `scripts/balance-utilities-round2.ts` - utilities ladder sweeps
- `scripts/decision-sweep.ts` - compares both options of every decision event over a fixed horizon
- `scripts/generate-country-rows.ts` - regenerates the country population rows
- `scripts/build-nyc-basemap.ts` - regenerates the NYC basemap

## Mechanics

- **Engine** (`src/sim/`) - patch tree with exact aggregation, counter-based RNG, staged
  SEIR + hospital compartments with a load-dependent fatality ramp, gravity travel with hub
  boosts (plus arrival quarantine and a voluntary-response channel), and bounded history.
- **Measures** - 15 intervention kinds (isolation through deposit guarantee) in one registry
  with runged strength ladders, per-kind adherence fatigue, severity profiles (restriction,
  enforcement, coverage, legality), capped bundles, and trust reservoirs (government contact
  trust vs public-health trust) that scale compliance.
- **Money** - the canon banknote seed: a fixed fomite multiplier on the cash route, the
  bank-note archive family, and the bank relief orders (deposit guarantee, bank holiday)
  that act on handling and trust.
- **Events & archive** - deterministic detectors (bank runs, protests, court rulings, vaccine
  shocks) open dossiers; the lore archive organises canon, wiki and research entries into six
  chapters from bank notes to aftermath, each tagged with its provenance.
- **Sandbox** - nine presets (canon, extrapolated, smallpox-realistic, mild, and the
  no-response / aggressive / voluntary / cordon / border-only archetypes), share codes
  (`DF1.…`), deep links (`?seed=…&region=US-NY-NYC-MN&level=2`), and seeded A/B comparison.
  Every tunable constant is listed with its evidence in the Debug dialog's balance table;
  `docs/research/prose-model-sweep-2.md` records the final calibration pass.

## Interface & controls

A custom SHD interface kit (`src/components/shd/kit/`, on Base UI primitives) renders the
command bar, map instruments, feed, dossier and archive as field-terminal instruments.

- `Space` - hold the clock, or resume it (autoplay and the post-decision step)
- `Right arrow` - step one day
- `1`–`4` - speed (1 / 4 / 16 / 64 days per tick)
- `Escape` - close archive, then dossier, then map focus, then clear selection

Settings live in **Controls**:

- **Auto-advance** - resolve one day after an order or a hold (on by default; `Space`
  holds it, and act 0 reads one beat at a time).
- **Auto-pause** - hold autoplay on an interrupt or a collapsing condition.
- **Text scale** - 100%, 112.5% or 125%: type grows while the layout keeps its widths.

Entertainment-grade model, not policy advice. Inspired by _Tom Clancy's The Division_; not
affiliated with it.

## Deploy

Pushes to `master` (or `main`) build and publish to GitHub Pages via
`.github/workflows/pages.yml`. Enable **Settings → Pages → Source: GitHub Actions** once per
repository. The build uses relative asset URLs, so it works from any
`https://<user>.github.io/<repo>/` subpath.
