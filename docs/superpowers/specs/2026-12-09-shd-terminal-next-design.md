# Pushing the ISAC/SHD feel further - brainstorm

Date: 2026-12-09
Status: ideas, none approved

The terminal chrome is in (SHD panels, status manifest, region table, overlay
shell, HUD film). These are the next moves, roughly in order of payoff:

1. **Command line** - a real prompt (`/` or `:` focuses it) that accepts SHD
   commands: `level 2`, `play`, `pause`, `seed 42`, `speed 16`, `select
   US-NY-NYC-MN`. The most diegetic and actually useful piece: it is a terminal
   that does things.
2. **ISAC advisory strip** - one mono line under the header, sourced from the
   existing event stream: `ISAC // QUEENS: hospital load 118% - surge advised`.
   Rotates only on new events, no marquee.
3. **Boot sequence** - a one-time, skippable 1.5 s ISAC uplink overlay
   (`ESTABLISHING UPLINK ... SHD NETWORK ... ONLINE`), reduced-motion safe.
   The one entrance allowed per view.
4. **Map targeting language** - corner brackets and edge ticks around the
   selected region instead of the dashed box; a mono coordinate/zoom readout
   (`40.7128N 74.0060W // x8.0`) in the map corner.
5. **Classification stamps** - `SHD-CLASSIFIED // EYES ONLY` watermarks on the
   sandbox dialogs and in exported CSV headers.
6. **Telemetry footer** - session uptime, day, seed hash and frame count in a
   thin bottom strip, so every screen has a live instrument line.
7. **Chart restyle** - epidemic curve as a phosphor trace with tick-grid and
   mono axes; sparklines as block bars.
8. **Typewriter dossier** - typed reveal for the event dossier body only,
   reduced-motion aware.
9. **Bracket buttons and tab strip** - the last cosmetic shadcn pieces
   (`button`, `tabs`) as custom terminal controls; behavior stays Base UI.
10. **Scan sweep** - reuse `.map-scanline` as a slow horizontal sweep tied to
    level changes instead of a loop.

Anti-goals: no glitch/CRT-kitsch, no sound by default, no fake command output,
nothing that slows the simulation readout.

## Round 2 - after the ISAC ring, the stable panels and the curve rework

New signal: the partner asked for the ISAC ring, layout stability and a deeper
curve, so the next moves should keep building on those three tastes.

11. **Targeting overlay on the map** - degree/minute tick labels around the
    frame edge and a mono `40.7128N 74.0060W // x8.0` readout in a corner; the
    ring already gives the reticle language, the coordinates complete it.
12. **Ring sync** - when an event is selected from the feed, ring its map pin
    AND bracket the feed row with the same corner ticks, so the two views agree.
13. **Bracketed values** - render headline numbers as `[ 1.24 ]`, `[ 71.5K ]`
    in the KPI and readout rows; cheap and very Division.
14. **Command bar line** - under the title: `DAY 12 // SEED 42 // NYC // STANDBY`,
    doubling as the status bar; the header becomes a real terminal prompt.
15. **Caret** - a blinking block caret after the app name, CSS only, reduced-motion
    aware (one entrance per view at most, so keep it to the title).
16. **Curve glow** - a subtle phosphor text-shadow on the active trace and mono
    axis labels; the curve is the main data surface and now has the space.
17. **Advisory strip** - the ISAC line from real events, still the best
    "living terminal" idea: `ISAC // QUEENS: hospital load 118% - surge advised`.
18. **Boot sequence** - a one-time, skippable uplink overlay; the one entrance
    the design language allows.
19. **Command line** - `/` prompt accepting `level 2`, `play`, `seed 42`,
    `select US-NY-NYC-MN`; the most terminal thing the app could do.
20. **Classification stamps** - `SHD-CLASSIFIED // EYES ONLY` on sandbox dialogs
    and CSV export headers.

Priority for the next session: 17 (advisory), 2 is done, 13 (brackets), 11
(coordinates), 19 (command line) - in that order of payoff per line of code.
