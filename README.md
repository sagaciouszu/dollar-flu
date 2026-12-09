# Dollar Flu // Outbreak Sandbox

An interactive, three-level outbreak sandbox: The Division's Dollar Flu extrapolated with real
epidemiology, starting in New York City today. Examined at NYC borough, US state, and world
level; full sandbox controls, shareable seeds, and seeded A/B comparison.

![stack](https://img.shields.io/badge/stack-React%20%2B%20Vite%20%2B%20ReUI-FF7F00)

## Run

```bash
bun install
bun run dev        # http://localhost:5173
```

## Scripts

- `bun run dev` - dev server (5173)
- `bun run build` / `preview` - production build / preview
- `bun run test` - Vitest (engine, lib and map suites)
- `bun run typecheck` - `tsc -b`
- `bun run check` - Biome

## What's inside

- **Engine** (`src/sim/`) - patch tree with exact aggregation, counter-based RNG, staged SEIR +
  hospital compartments, gravity travel, deterministic event detectors, Rt attribution,
  interventions, bounded history.
- **App** - ReUI dashboard: three-level map, KPIs, epidemic curve, event feed, timeline,
  outbreak/response/scenario controls, share codes (`DF1.…`), and A/B compare.

Entertainment-grade model, not policy advice. Inspired by _Tom Clancy's The Division_; not
affiliated with it.

## Deploy

Pushes to `master` (or `main`) build and publish to GitHub Pages via
`.github/workflows/pages.yml`. Enable **Settings → Pages → Source: GitHub Actions** once per
repository. The build uses relative asset URLs, so it works from any
`https://<user>.github.io/<repo>/` subpath.
