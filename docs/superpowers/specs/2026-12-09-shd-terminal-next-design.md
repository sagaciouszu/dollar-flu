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
