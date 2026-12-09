# The Division UI reference

Date: 2026-12-09
Sources: three research briefs (HUD language, map/menu systems, web-CSS translation) - see the plan `2026-12-09-division-ui-research-and-redesign.md`. Community-sourced where Ubisoft has no public guide.

## The fiction

The dashboard is **ISAC's terminal**: the user is an agent, the data is SHD telemetry, the copy is ISAC speaking - short, clipped, procedural ("Objective marker updated.", "Warning: incoming hostiles."). Build the fiction before the skin.

The watch-ring model is the status grammar: **orange = nominal, red = incident/rogue, dim = offline, green = simulation**. Never decorate with orange - it marks only what matters now.

## Palette

- Ground: near-black, slightly warm, never pure `#000`. `#0d0f10` background, `#14171a` surfaces.
- SHD amber: `#ff6a13` (community-reported official), bright text variant `#ff8a3d`.
- Warm white text: `#e8e6e1`; secondary `#a8a49b`; dim meta `#8a867e`.
- Teal (garnish, small area): `#35d6c4`; hostile red `#ff4d4d`; elite yellow `#ffdb00`; standard green `#8cc83c`.
- Area budget: ~85-90% dark neutral, 8-12% amber, 1-3% bright signal. Amber dominates; teal is small and desaturated. Pure white only for the single brightest value on a view.
- Status is never colour alone: glyph or word alongside hue.

## Typography

- Borda (already in the project) is the real Division face: geometric, compact, tabular numerals. Use it for titles and labels; JetBrains Mono for values and codes.
- ALL CAPS for labels and headers with modest tracking; sentence case for prose. Letter-space labels, never mono values (it breaks column alignment).
- Scale: 10-11px labels, 12-13px data, 14px body, 24-32px display. Nothing below 10px.
- Fixed-width values, units, signed deltas, right-aligned numbers - credibility comes from formatting, not texture.

## Shape

- Hairlines: 1px at 12-20% accent alpha; one bracket pair per panel, 8-12px.
- Corner brackets over closed boxes; small clipped corners (one or two, 6-12px) - never octagonal everything.
- Segmented bars (armour/health/ammo are boxed segments), rings with tick marks, tick rules (minor 8px, major 40px).
- Hexagons are markers, not layout. No rounded sci-fi cards, no glossy bevels.

## Motion

- One ambient motion maximum: a 6-10s scan sweep at 5-8% alpha, paused offscreen.
- Blink only a dot or caret (1.6-2s, steps), never text.
- Glitch/chromatic offset only as a 200-300ms burst on error or lock.
- State transitions 120-240ms, colour/opacity only, no bounce. Reduced motion kills sweeps, blinks and rotation.

## Map rules (the most borrowable mechanism)

- **Zoom-based progressive disclosure**: the legend _is_ the filter set; categories appear as you zoom in. Per-icon toggles failed playtests in the game itself.
- One accent for "you/action" (selection, waypoint, player); neutrals for the world; semantics only for state.
- Shape + colour, never colour alone.
- Region identity = area tint + boundary stroke; point identity = glyphs. Do not mix the two channels in one hue.
- State lives on the icon (fill change), not in a badge beside it.
- Selection ring + anchored panel; hover is a one-line tooltip; the map never reflows.
- Base cartography stays low-saturation and near-monochrome; saturation belongs to markers and the selected state.
- No continuous marker animation - motion only for alerts, breadcrumbs, selected pulse.
- A legend that doesn't control anything is dead weight; put counts and filter results in the strip.

## Anti-patterns

Green-on-black CRT, ASCII bracket soup, Orbitron/VT323, permanent glitch or flicker, blinking text, typewriter on everything, scanlines over body copy (>5% alpha), full-saturation neon fields, fake hex dumps, glow on everything, more than one accent hue, hexagons on every border, boot sequences that delay content.
