# Systems integration - progress ledger

Session: design/iteration-dec19 (worktree /home/sredshaw/Work/doller-flu-design)
Started: 2026-12-22
Goal: the systems are not only responsive to each other but influenceable and changeable by player choices.

## Baseline

Clean head 21f363d before any change. Gates: bunx tsc -b, bunx biome check ., bunx vitest run,
bunx playwright test, bunx vite build, bunx tsx scripts/check-bundle-size.ts.

## Influence map

Legend - write source: **P** player order, **S** sim drift, **E** event. "Reads" is what the system
consumes; "Writes" is what it changes. A system's state is stored unless marked derived.

### 1. Measures (the order layer)

- Reads: the player's order, the event's offered action, auto-response mode; each entry carries kind,
  strength, start/end day and severity.
- Written by: **P** 90 directives, each offered by at least one event, story beat or thread action;
  **E** measured effects (massVax only) and court invalidation; **S** none.
- Writes: contact modifier (combinedModifier), travel scale, surge capacity, cash relief, vaccine
  protection, utilities relief/repair, Guard strength, Dark Zone cordon, daily strain accrual, trust cost.

### 2. Strain

- Reads: active entries' severity (coverage x (1 + enforcement) x (1 + restriction/5)) each day.
- Written by: **P** directive strainDelta (positive and negative) and holds (+3); **S** measure accrual
  and 0.25/day decay; **E** only through measures an event enacts (no direct strain effect).
- Writes: trust drift (0.0015 x strain/100 a day), cash pressure (0.2 weight), unrest (0.4),
  command integrity (45 points at strain 100), event gates, condition ladder, verdict.

### 3. Trust (government and public-health reservoirs)

- Reads: nothing stored.
- Written by: **P** directive trust cost / trustDelta (most orders spend; a few reassure), holds (-0.07);
  **S** strain drift on government, hospital-overload drift on public health; **E** effects.trustGovernment /
  trustPublicHealth; rumour outcomes.
- Writes: adherence trust scale on every measure, cash pressure (distrust 0.3), unrest (0.4),
  command integrity (35 points at trust 0), consent (verdict), event gates, condition ladder.
- Recovery: drift is always downward. The only upward writes are orders with a positive trustDelta.
  Passive recovery is parked.

### 4. Guard stages (JTF / federal / contract / LMB, derived from guardDeployment strength)

- Reads: the highest active guardDeployment strength.
- Written by: **P** the ladder orders (0.45 / 0.7 / 0.85 / 1), the cordon and market installs at their
  own weights, renewal (0.85, term restarts), recall (hands down one rung after 10 days); **E** offers
  the rungs through guard-mandate / guard-contract / guard-renewal / guard-lmb; **S** the recall
  transition itself (old entry ends, lower entry starts).
- Writes: contact modifier (0.05 x strength), unrest suppression (0.35 x concave stage share),
  command integrity (stage x 5, plus stage from strength), strain (severity), trust cost, event gates
  (stage), guard ledger.

### 5. Dark Zone

- Reads: active cases inside Manhattan, supplies, gate, the cordon's presence.
- Written by: **P** declare-dark-zone (cordon), send-supplies, pull-people-out, tighten-the-seal,
  look-away, dispatch-the-crews, requisition-the-generators; **S** contamination rise from active
  inside, supply drain at an open gate, loss and stabilisation; **E** reads it (rung) and offers orders.
- Writes: cordon travel scale (gate leak), strain share (half while stabilised), lost-zone contact spill
  for 30 days, event gates (lost / stable), systems strip.

### 6. Promises (thread obligations)

- Reads: delivered follow-ups and their expectation (owner, deadline).
- Written by: **E** a delivered follow-up opens one (cap 3); **P** renegotiate / settle.
- Writes: UI only (promise ledger, return page, desk lines, watch line). No sim system reads a promise,
  so a missed deadline has no consequence.

### 7. Events

- Reads: cases, prevalence, capacity, Rt, active measures, strain, command integrity, utilities,
  Dark Zone reading, both trust reservoirs, entries, vaccine release and efficacy, world-active
  delta, recently ended travel entries, civil order (unrest).
- Written by: **S** the day's state; **P** order or hold resolutions.
- Writes: trust effects, measure effects (massVax), param effects (vaccine efficacy), instance
  invalidation, the archive/unlocks, and the resolutions record.

### 8. Cash

- Reads: US deaths (log saturation), trust (distrust), strain, relief kinds.
- Written by: nothing stored (derived). Its inputs move by **P** (banking orders, and measures that
  change deaths/trust/strain), **S** (deaths, drift), **E** (trust and measures).
- Writes: fomite pressure factor in the disease step, condition ladder, cash regime events, strip, verdict.

### 9. Vaccine

- Reads: vaccine kinds x strength x adherence x contactAtFull x efficacy; the channel.
- Written by: **P** vaccine orders (massVax / ringVax / mandatoryVax), end-the-campaign;
  **E** measure effects and efficacy params (0.3 provisional, 0.45 ceiling); **S** adherence fatigue.
- Writes: susceptibility protection (default channel) or contact modifier (contact channel), event
  gates (efficacy, released), cost.

### 10. Utilities

- Reads: hospital load, active share, US deaths, trust, strain, active kinds.
- Written by: **S** pressure and daily decay/recovery; **P** utilityRepair / utilityRequisition /
  mutualAid orders; **E** offers those orders.
- Writes: contact multiplier, plumbing capacity multiplier, event gates (rung, recovery day), strip.

## Findings

### One-way edges (A reads B, but nothing the player does moves B)

- **Unrest -> events is open at the input end:** `unrestOf` weights `recentEvents` (0.05), but no caller
  supplies it - not the strip, the watch, the goals, the Guard ledger or `civilOrderOf`. That term is
  always zero. (Dead input, not a stored state.)
- **Vaccine efficacy:** read by protection, cost and events, but no order writes it; only events do
  (0.3 provisional, 0.45 ceiling). The player's vaccine levers are the vaccine measures.
- **Promises:** written by events and the player, read only by UI. A deadline is not a consequence.
- **Consent / legitimacy:** reads trust and coercion, writes only the verdict. The coercion debt is
  real, but no event or sim step reads consent.
- **Trust recovery:** drift only subtracts. Upward trust exists only through orders carrying a
  positive trustDelta. Passive recovery is parked.

### Dead levers (orders/fields with no downstream effect beyond their immediate number)

- **close-workplaces:** corrected on re-check - it is offered by the canon story beats (`canon-pandemic`
  at D45 and `canon-lockdown` at D55 both list it in `actions`), and the settings panel is pre-run
  configuration, not an in-run order. No dead lever here; the earlier entry was wrong.
- **vaccineDoses:** a RunConfig field no system reads (only share-code serialisation).
- **Guard street suppression:** unrest is the only sim consumer, and unrest only gates events and UI.
  The shape sweep already showed no rung pays for itself; the cause is the trust economy, upstream.
- **Dark Zone orders after loss:** advanceDarkZone returns the state once lost, so later orders cost
  trust/strain and change nothing (the prose says this is intended).

### Unreachable states (outcomes no choice can produce)

- **Dark Zone stable:** a canon run that declares the cordon on day 31 and takes every supply/crew order
  offered (11 orders) reaches contamination 100 and is lost on day 53; the stable event and the half
  strain discount never fire. The daily rise from Manhattan active cases outruns the order budget.
- **Command integrity in the strip:** useSystems computes the command cell; SystemsStrip filters it out.
  It is the only readout that is computed and displayed nowhere. Fixed in 25cda48.
- **The Guard chain above a recall:** after a recall from the federal rung the mandate re-fires, but
  guard-contract (and renewal / lmb) stay consumed, so re-escalating dead-ends one rung up.
  Fixed in 28e6c4c.
- **Workplace closure as an order:** not unreachable - see the corrected dead-lever entry above.

### Responsive-only pairs (systems that react to each other but are not drivable)

- **Unrest <-> trust/strain:** unrest reads trust, strain, active share and Guard strength, but writes
  nothing back; the only return path is an event whose effects move trust or enact a measure.
- **Consent <-> trust/coercion:** consent reads both, both are drivable, but consent drives nothing.
- **Promises <-> events:** a follow-up opens a promise, a promise never opens or closes an event.
- **Cash <-> deaths:** this one is a real loop (cash reads deaths and feeds the fomite draw), and it is
  drivable through banking orders and the measures that move deaths/trust/strain - not responsive-only.

## Dependency on the parked trust economy

The Guard rung's marginal value and the no-Guard line already being optimal are trust-economy
failures: permanent strain and a trust floor that never recovers make every rung a net loss. Fixing
that would mean deciding trust recovery, the strain re-scale or the cash run threshold - all parked.
This ledger implements structure only and records the dependency; it does not decide those calls.

## Fix queue

| fix                                            | status | evidence                                                                                                                                                       |
| ---------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| command integrity in the systems strip         | landed | useSystems builds the cell; SystemsStrip drops it; STRIP_CELL_IDS keeps it and the useSystems test pins it                                                     |
| Guard chain re-armed on a fall down the ladder | landed | chain probe: contract fires at D50, recall ends D55, mandate re-fires D55, no contract after re-federalising D70; after the fix a re-firing gets a distinct id |
| directive offer census                         | landed | all 90 directives are offered by an `actions` array, a story beat or a thread; `directives.test.ts` fails if one loses its last offer                          |

## Evidence log

- Chain probe (canon seed 7, hold, 100 days): deploy D10, federalize D25, recall D45, federalize again D70.
  Guard events: guard-deployed D30, guard-own-checkpoint D47, guard-contract D50, guard-mandate D55,
  guard-own-court D58, guard-relief D65. No second contract.
- Dark Zone probe (canon seed 7, cordon declared D31, every supply/crew order taken): rung holding 30 at
  D40, critical 75 at D50, lost 100 from D60 on; dark-zone-books-stable never fires.
- Guard chain policy proof (canon seed 7, 120 days, D0 deploy + federalize):
  - stay: guard-contract once (D50).
  - recall at D51 then take the mandate's federalize: guard-mandate re-fires D61 and
    guard-contract#2 fires D62 - the same player policy now moves the chain.
    A one-shot event fired again gets a stage-unique id (`id#count`) so the inbox, the dossier and the
    one-decision-per-event rule can tell the two firings apart.

- Offer probe (canon, seed 7, 60 days, no orders): 132 events, 40 with actions; `canon-lockdown`
  on D55 offers `close-schools, close-workplaces`. A census of every `actions` array and thread
  `directiveId` finds all 90 directives offered at least once.

## Parked product calls (not decided here)

Trust recovery (0.005 / 0.01), strain threshold re-scale, cash run threshold, sealed names,
share-code cap, wire ticker, archive shelf.
