# SHD terminal chrome (approach B) - design

Date: 2026-12-09
Status: proposed

## Intent

Make the Dollar Flu dashboard read like an ISAC/SHD field terminal from The
Division - diegetic chrome, terminal typography, subdued HUD overlays - while
keeping every accessible behavior from Base UI. The look lives in what you see,
not in re-implementing interaction.

## Goals

- A small custom `shd/` component set that owns the visible chrome: panels,
  section headers, status badges, tick rules, HUD overlays.
- Use ReUI/Base UI primitives where they are behavior only (dialog, slider,
  select, tabs, dropdown, tooltip, data grid) and shed ReUI Frame/Badge where
  they hide the look.
- Terminal typography: uppercase, tracking-widest meta, mono data, display
  headings; no new fonts unless one earns its keep.
- Subtle scanline + vignette overlay, CSS only, low opacity, reduced-motion safe.
- Rebrand via `src/config/app.ts`: name, tagline, logo mark.

## Non-goals / anti-goals

- No boot sequence, typewriter text or fake command line (that is approach C).
- No rebuild of the data grid, dialogs or sliders - behavior stays Base UI.
- No saturated neon takeover: the palette stays the dark Division amber.
- No layout restructure of the dashboard unless the architecture review says
  it pays for itself.

## Constraints

- Dark-only theme; existing tokens (`--primary #ff7f00`, `--info #47e6dc`,
  `--background #16181b`) stay the base.
- Motion: hover `transition-colors`; reveals `duration-200
  ease-[cubic-bezier(0.22,1,0.36,1)]`; transform/opacity only; never
  `transition-all`; at most one entrance per view; respect reduced motion.
- Nothing below `text-xs`; gap-based spacing.
- All existing tests (127) stay green; MapPanel rendering untouched.

## Approaches

1. **Reskin** - tokens/fonts only inside ReUI/shadcn. Cheap but capped by the
   component defaults.
2. **Custom SHD chrome** (chosen) - Base UI behavior, custom visible shells.
3. **Full diegetic terminal** - rebuild everything, max immersion, max cost.

## The design

- `src/components/shd/`:
  - `Panel.tsx` - bordered surface with L-shaped corner brackets, optional
    header slot; replaces ReUI `Frame` in dashboard/sandbox surfaces.
  - `SectionHeader.tsx` - icon + title with a leading glyph and a tick rule to
    the trailing context (replaces `SectionHeading`).
  - `StatusBadge.tsx` - terminal status chip (`variant: nominal | alert |
    critical | standby`), uppercase mono.
  - `TickRule.tsx` - horizontal rule with periodic tick marks.
  - `HudOverlay.tsx` - fixed scanline + vignette layers, pointer-events none,
    `motion-reduce` friendly (static by nature).
- `src/index.css`: add `.shd-*` component classes for brackets, ticks, scanlines,
  glow; keep existing tokens; retire unused ReUI frame classes when the last
  consumer moves.
- Surfaces converted: Header, KpiRow, EpidemicCurve, EventFeed, EventDossier,
  RegionReadout, Timeline, MapPanel frame + legend, sandbox controls panels,
  About/Debug dialogs' visible chrome.
- Map: keep as is (already custom); map chrome labels adopt the terminal
  uppercase style if cheap.
- Rebrand: `appConfig.name` stays "Dollar Flu", tagline becomes
  "SHD // Outbreak Simulation", version unchanged; SHD mark moves into a
  shared component referenced from the header.

## Testing

- Existing suite stays green; add a render test for each new `shd/` component
  (states/variants) and keep MapPanel tests untouched.
- Visual check at the desktop viewport and 390 px (no overflow).
- Re-run `bun run check`, typecheck, tests, build.

## Open items (my calls unless corrected)

- Data grid: restyle via CSS, do not replace.
- No new dependencies unless context7 shows one is clearly worth it.
- Fonts: keep Borda + JetBrains Mono; add nothing.
