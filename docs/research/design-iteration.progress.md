# Design iteration - progress log

Session: design/iteration-dec19 (worktree /home/sredshaw/Work/doller-flu-design)
Started: 2026-12-19

## Phase A - the study

- [x] Environment: deps installed, baseline green (131 files / 1056 tests), dev server run and the board read at D000-D002.
- [x] Prior research read: voice bible, content canon, continuity audit, architecture, architecture audit, dark-zone synthesis, prose marks, pandemic-measures README.
- [ ] Sim core read (engine, balance, measures, money, resources, severity, directives, runtime, stories)
- [ ] UI deep read (period desk, kit, dialogs, archive, map) + running checks at desktop and phone widths
- [ ] Outside research (decision-driven games, information hierarchy, onboarding, accessibility) folded in
- [ ] docs/research/design-iteration-study.md written

## Phase B - the plan

- [ ] Read the reference plan (arrs-navidrome-oidc) for format
- [ ] docs/plans/2026-12-19-design-iteration.md
- [ ] docs/plans/2026-12-19-design-iteration.progress.md

## Phase C - prototypes

- [ ] (to fill)

## Observations bag (raw, cite later)

- `src/sim/presets.ts`: nine presets; canon starts 10 infections, cashRouteMultiplier 100, vaccineEfficacy 0; base trust 0.28 government / 0.45 public health.
- `src/sim/measures.ts`: 22 intervention kinds, each with evidence provenance; bundle cap 0.78; adherence half-life 54d default, 45/35 at R3/R4+.
- `src/sim/severity.ts`: strain/day = coverage*(1+enforcement)*(1+restriction/5); hold costs 0.07 trust and 3 strain; strain decays 0.25/day.
- `src/sim/money.ts`: cash pressure = 0.5*deaths + 0.3*distrust + 0.2*strain; hoarding at 0.45, run at 0.8.
- `src/lib/goals.ts`: PUBLIC SAFETY = 0.55*load + 0.45*calm; STOP THE SPREAD = 0.5*Rt + 0.5*active share; HELD >= 70.
- Balance sweep (scripts/balance-sweep.ts, 60 days, 3 seeds): canon passive deaths 2,255-5,082; canon balanced 4,993-12,179 - the "balanced" order policy does worse at 60 days; smallpox-realistic passive ~23-25M deaths, balanced ~74-76M with peak load 114-119%.
