# Dollar Flu Foundation Handoff: Design

Status: draft
Date: 2026-12-10

## Intent

The game-model and SHD-interface designs are large enough to run as one coordinated push. This document is the map and the self-handoff prompt: what depends on what, which subagents do which work, where the gates are, and a prompt that can be pasted into a fresh session to execute it.

## Dependency map

```
G0  CONTRACT
    docs: game-model-design, shd-interface-kit-design, foundation-handoff-design
    skills: shd-interface, lore-bible
        |
        +---------------------------+---------------------------+
        v                           v                           v
W1  ENGINE                       W2  CONTENT                 W3  INTERFACE KIT
    resources (trust split,          archive entries             Base UI SHD primitives
    strain, doses)                   chapters                    tokens + type scale
    measure registry                 events                      gallery route
    severity profile                 presets                     motion rules
    CFR ramp                         directives
    money regime
    travel split
        |                           |                           |
        +-------------+-------------+             +-------------+
                      v                                       v
                G1/G2 GATES                             G3 GATE
                      |                                       |
                      +-----------------+---------------------+
                                        v
                              W4  SCREENS
                                  command bar + footer
                                  feed + dossier
                                  archive overlay
                                  controls + compare
                                  map chrome (split first)
                                        |
                                        v
                                  G4 GATE
                                        |
                                        v
                              W5  INTEGRATION + BALANCE
                                  merge worktrees
                                  calibrate placeholders
                                  full verification
                                        |
                                        v
                                  G5 GATE (done)
```

Rules:

- W1, W2 and W3 start together after G0. W4 starts only when W1's types and W3's kit are stable.
- One owner per file. Workstreams run in separate git worktrees.
- Each gate is: typecheck, Biome, tests, build, plus the workstream's own validation.

## Subagent roster

| Role               | Agent   | Reads                                               | Owns              | Returns                                      |
| ------------------ | ------- | --------------------------------------------------- | ----------------- | -------------------------------------------- |
| Contract reader    | explore | the three docs                                      | nothing           | a one-page brief per workstream              |
| Engine implementer | general | docs + `src/sim/**`                                 | W1 files          | code + tests, gate report                    |
| Content author     | general | docs + research + `src/sim/events.ts`, `stories.ts` | W2 files          | registries + prose, validation report        |
| Kit builder        | general | interface doc + `src/components/**`                 | W3 files          | kit + gallery, gate report                   |
| Screen migrator    | general | kit + screens doc                                   | W4 files          | migrated screens, screenshots                |
| Integrator         | general | all branches                                        | merge + conflicts | one integration branch                       |
| Verifier           | general | integrated branch                                   | nothing           | full gate evidence, no claims without output |
| ISAC researcher    | general | web                                                 | nothing           | voice guide for `lore-bible`                 |

## Gates

Every gate runs, with output shown, never claimed:

```
~/.bun/bin/bun run typecheck
~/.bun/bin/bun run check
~/.bun/bin/bun run test
~/.bun/bin/bun run build
```

Baseline before the push (2026-12-10): typecheck, Biome and build pass. 210 of 211 tests pass. The one failure is `src/store/__tests__/sandbox.test.ts > starts, steps, and clamps seek`, a 720-day seek that takes about 21-23s and trips the 20s default timeout on this machine; it passes with `--testTimeout=90000`. Treat it as a W1 performance task (or raise the timeout with a comment), not a new bug. The build also carries the existing 2.5 MB chunk-size warning.

Workstream additions:

- W1: determinism means the same seed and config reproduce the same run twice, and new mechanics never insert RNG draws into existing paths. Behaviour changes (bundle cap, CFR ramp, trust split) are expected and reviewed. Share-code round-trip with new optional fields.
- W2: every chapter has >= 3 entries; every archive id resolves; every measure kind has a def.
- W3: gallery renders every primitive at both densities.
- W4: no ReUI import remains; no `transition-all`; no text below 12px.
- W5: balance table reviewed; placeholders listed.

## The self-handoff prompt

```
You are the lead on "the big push" for Dollar Flu, an outbreak sandbox in
/home/sredshaw/Work/doller-flu-uno (React 19 + Vite + TypeScript, custom
Base UI component layer, Bun at ~/.bun/bin).

Read first, in order:
1. docs/superpowers/specs/2026-12-10-game-model-design.md
2. docs/superpowers/specs/2026-12-10-shd-interface-kit-design.md
3. docs/superpowers/specs/2026-12-10-foundation-handoff-design.md
4. ~/.agents/skills/shd-interface/SKILL.md
5. ~/.agents/skills/lore-bible/SKILL.md
6. AGENTS.md if present

Mission: execute the foundation push exactly as mapped in doc 3:
- G0: confirm the contract and write the two skills.
- W1 engine, W2 content, W3 interface kit in parallel worktrees.
- G1/G2/G3 gates, then W4 screens, G4, then W5 integration + balance, G5.

Ground rules:
- Old share codes must decode: new RunConfig fields are optional with
  runtime defaults, share version stays 1.
- Determinism: never change RNG draw order.
- Registry data over new subsystems. No second source of truth.
- No new per-patch compartments. History stays 10 fields.
- Every new mechanic ships with at least one event and one archive entry.
- Every number carries provenance: canon | research | placeholder.
- UI: custom Base UI only; no ReUI additions; one surface, one active
  thing, one accent, edge anchoring, keycaps, 12px floor, motion budget.
- Use the reui MCP only if a legacy component must be understood; do not
  install new ReUI items.
- Never use port 3001. GITHUB_TOKEN is invalid; push with
  `env -u GITHUB_TOKEN git push`.

Use subagents for every independent workstream: dispatch the roster in
doc 3, give each one its worktree and file ownership, and require a gate
report with real command output. Do not merge a workstream whose gate is
red.

Definition of done: G5 green, the gallery reviewed, the balance table
placeholder list attached, and a one-paragraph summary of what changed.
```

## Decisions made here

- Three parallel workstreams, then screens, then integration.
- Gates require real output, never claims.
- The handoff prompt is the prompt above, kept in the repo.

## Left to the builder

- Worktree names and branch names.
- How many screens run in parallel inside W4.
- Which balance placeholders get calibrated first.
