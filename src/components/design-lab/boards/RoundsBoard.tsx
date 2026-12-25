import { Concept, ConceptRow, Surface } from "../lab";

/**
 * Iterative prototype rounds, 25 Dec 2026 (owner objective, corrected):
 * three problem tracks taken through four rounds each - today, v1, v2, v3 -
 * where every round's losses are the next round's design input. This
 * supersedes the first sequential pass (fourteen one-shot A/Bs), which was
 * a catalogue rather than iteration. Lab-only: nothing lands in the game
 * without an owner call. Write-up: docs/research/ui-prototype-rounds-2026-12-25.md.
 */

function Mock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="flex min-w-0 flex-col gap-1" role="img" aria-label={label}>
      <figcaption className="hud-meta hud-meta-sub">{label}</figcaption>
      <div className="flex flex-col gap-1 border border-border/70 p-2 text-xs">{children}</div>
    </figure>
  );
}

/* Track A - order pricing, printed three times at once today. */

function PricingToday() {
  return (
    <>
      <div>Wall ghosts: Rt 2.41→2.18 · Trust 28→24 · Strain 41→47</div>
      <div>Wall line: Rt↓ Trust↓ Strain↑ 157→161 (same numbers, third format)</div>
      <div>Telegraph table: Rt / Trust / Strain exact + 30D ≈ 88</div>
    </>
  );
}
function PricingV1() {
  return (
    <>
      <div>Wall: Rt↓ Trust↓ Strain↑ (direction only, no numbers)</div>
      <div>Telegraph: exact table + 30D ≈ 88 (sole numeric home)</div>
      <div className="text-muted-foreground">Wall line deleted</div>
    </>
  );
}
function PricingV2() {
  return (
    <>
      <div>Wall: Rt 2.41→2.18 numeric · Trust↓ Strain↑ glyphs</div>
      <div>Telegraph: exact table + 30D ≈ 88</div>
      <div className="text-muted-foreground">
        Rt keeps its number because it is the most rechecked value
      </div>
    </>
  );
}
function PricingV3() {
  return (
    <>
      <div>Wall: SURGE THE WARDS · Rt↓ Trust↓ Strain↑ (label + direction)</div>
      <div>Telegraph: exact table + 30D ≈ 88 (sole numeric home)</div>
      <div className="text-muted-foreground">
        Phone: telegraph strip pins above the issue bar; no wall numbers at any width
      </div>
    </>
  );
}

/* Track B - today's beat and scheduled returns, told three to four times. */

function BeatToday() {
  return (
    <>
      <div>Desk line: D2 · ORDER · Surge the wards</div>
      <div>Wire: ORDER ISSUED · Surge the wards</div>
      <div>
        Queue: ▲ Surge the wards · MN · OPEN — returns worded again in ledger, receipt, file record
      </div>
    </>
  );
}
function BeatV1() {
  return (
    <>
      <div>Wire carries the beat word and title</div>
      <div>Queue row: only actionable copy · Ledger: sole owner of returns</div>
      <div className="text-muted-foreground">Compact tape deleted from DeskLines</div>
    </>
  );
}
function BeatV2() {
  return (
    <>
      <div>Desk line: Queue 5 on file · 1 new (kind dot, no title echo)</div>
      <div>Queue returns: one collapsed count row → ledger</div>
      <div>Receipt: stamp + ledger link only</div>
    </>
  );
}
function BeatV3() {
  return (
    <>
      <div>Desk line: Queue 5 · Promises 3 · Archive 61 (counts only, one formula everywhere)</div>
      <div>Wire: the beat · Queue: the action · Ledger: the returns</div>
      <div className="text-muted-foreground">
        Precluded returns count in exactly one place: the ledger
      </div>
    </>
  );
}

/* Track C - the verdict page: scorecard landed, record still flat and tripled. */

function VerdictToday() {
  return (
    <>
      <div>Scorecard 2×2 + vs last run</div>
      <div>
        Then ~10 equal-weight blocks: objectives ×3, measures ≈ ledger, levels ≈ statistics, prior
        runs ≈ scorecard
      </div>
      <div className="text-muted-foreground">Coaching line buried mid-scroll</div>
    </>
  );
}
function VerdictV1() {
  return (
    <>
      <div>
        Scorecard, then de-duped appendix: measures as ledger columns, levels under statistics
      </div>
      <div>Archive: count + OPEN ARCHIVE door</div>
      <div className="text-muted-foreground">Objectives stated once (count + rows)</div>
    </>
  );
}
function VerdictV2() {
  return (
    <>
      <div>Rank + coaching line directly beneath it</div>
      <div>Scorecard · curve</div>
      <div className="text-muted-foreground">
        De-duped appendix below, coaching no longer buried
      </div>
    </>
  );
}
function VerdictV3() {
  return (
    <>
      <div>RANK B · coaching · vs last run (+2 lives, -4 trust)</div>
      <div>Scorecard 2×2 · epidemic curve</div>
      <div>FULL RECORD (folded): ledger, statistics, objectives rows, share code</div>
    </>
  );
}

export function RoundsBoard() {
  return (
    <>
      <Surface
        id="rounds-pricing"
        n="15"
        title="Rounds 1-4: the order price, said once"
        decides="Track A (systems + desk audits): the selected order's Rt/trust/strain price is printed as wall ghosts, a wall line, and a telegraph table simultaneously. Each round below fixes the previous round's stated loss; round 4 is the converged candidate."
      >
        <ConceptRow>
          <Concept
            id="pricing-r1"
            label="ROUND 1 · TODAY"
            name="Three formats at once"
            status="keep"
            wins="Self-contained everywhere; no surface needs another open to price the order."
            loses="Three formats to reconcile per selection, against LiveBeat's own never-three-times rule; the wall line adds nothing the ghosts and table do not say."
            verdict="Baseline. Carry into round 2: exactly one numeric home for the price."
          >
            <Mock label="Today: ghosts, line and telegraph all print the price">
              <PricingToday />
            </Mock>
          </Concept>
          <Concept
            id="pricing-r2"
            label="ROUND 2 · V1"
            name="Telegraph sole table, wall direction only"
            status="park"
            wins="One numeric home; the wall keeps glanceable direction."
            loses="Magnitude vanishes from the wall; a direction glyph says nothing about size, and Rt - the most rechecked number - is the one players hunt for."
            verdict="Carry into round 3: keep one magnitude where the eye already is, without restoring the second full table."
          >
            <Mock label="V1: telegraph exact, wall direction glyphs only">
              <PricingV1 />
            </Mock>
          </Concept>
        </ConceptRow>
        <ConceptRow>
          <Concept
            id="pricing-r3"
            label="ROUND 3 · V2"
            name="Rt numeric on the wall, rest glyphs"
            status="park"
            wins="The hunted number stays put; trust and strain direction suffices because their exact cost sits in the telegraph row shadow."
            loses="Mixed formats on one line read as inconsistency; two authorities for numbers again, however small."
            verdict="Carry into round 4: mixed formats failed the consistency test - magnitude must be all-or-nothing, and all-or-nothing at zero on the wall loses to the label anchor."
          >
            <Mock label="V2: Rt numeric ghost, trust and strain glyphs">
              <PricingV2 />
            </Mock>
          </Concept>
          <Concept
            id="pricing-r4"
            label="ROUND 4 · V3"
            name="Label + direction on wall, telegraph sole"
            status="park"
            wins="The wall names the selected order and its direction with no rival numbers; the telegraph is the only exact price at every width, pinned as a strip on the phone where the wall is gone."
            loses="Wall-only readers get direction without size - accepted, because the file is open whenever a price matters."
            verdict="Converged candidate to land: delete wall ghosts and line, keep label + direction glyphs, pin the telegraph strip on the phone."
          >
            <Mock label="V3 converged: order label and direction on the wall, exact price in the telegraph only">
              <PricingV3 />
            </Mock>
          </Concept>
        </ConceptRow>
      </Surface>

      <Surface
        id="rounds-beat"
        n="16"
        title="Rounds 5-8: one beat, one home"
        decides="Track B (desk audit): the newest beat is told as desk-line tape, wire row and queue row in three vocabularies with drifting counts, and one scheduled return is worded across queue, ledger, receipt and file record. Each round fixes the previous round's loss."
      >
        <ConceptRow>
          <Concept
            id="beat-r1"
            label="ROUND 5 · TODAY"
            name="Tape + wire + queue, returns ×4"
            status="keep"
            wins="Every surface is locally complete, including with the queue closed."
            loses="Three vocabularies for one beat, two count formulas that disagree on precluded returns, and four wordings per return."
            verdict="Baseline. Carry into round 6: one owner per fact - beat to the wire, action to the queue, returns to the ledger."
          >
            <Mock label="Today: tape, wire, queue and ledger each restate the beat and returns">
              <BeatToday />
            </Mock>
          </Concept>
          <Concept
            id="beat-r2"
            label="ROUND 6 · V1"
            name="Wire owns beat, ledger owns returns"
            status="park"
            wins="Single owners everywhere; compact tape deleted; queue returns become a count and a door."
            loses="With the queue closed and the wire scrolled past, the newest beat is invisible - the desk line goes silent about urgency."
            verdict="Carry into round 7: restore urgency signalling without restoring the title echo - a kind/count signal, not a third copy."
          >
            <Mock label="V1: wire beat, queue action, ledger returns, no tape">
              <BeatV1 />
            </Mock>
          </Concept>
        </ConceptRow>
        <ConceptRow>
          <Concept
            id="beat-r3"
            label="ROUND 7 · V2"
            name="Kind signal in the desk line"
            status="park"
            wins="Urgency returns as a count and a new-kind dot; receipt shrinks to stamp plus ledger link, ending the fourth wording."
            loses="A kind dot still echoes the wire; players must learn dot-versus-row meaning."
            verdict="Carry into round 8: the dot is a second vocabulary in miniature - counts alone, from the one shared formula, carry urgency without a new word."
          >
            <Mock label="V2: new-kind dot, collapsed returns row, slim receipt">
              <BeatV2 />
            </Mock>
          </Concept>
          <Concept
            id="beat-r4"
            label="ROUND 8 · V3"
            name="Counts only, one formula"
            status="park"
            wins="Desk lines show counts from the single queue formula (precluded returns count only in the ledger); beat lives on the wire, action in the queue, returns in the ledger - no surface repeats another."
            loses="No at-a-glance newest title anywhere but the wire; accepted as the price of one vocabulary."
            verdict="Converged candidate to land: delete compact tape, collapse queue returns to a count row, unify the count formula, slim the receipt."
          >
            <Mock label="V3 converged: counts only on desk lines, single owners per fact">
              <BeatV3 />
            </Mock>
          </Concept>
        </ConceptRow>
      </Surface>

      <Surface
        id="rounds-verdict"
        n="17"
        title="Rounds 9-12: the verdict, lesson first"
        decides="Track C (systems + story audits): the scorecard landed, but beneath it ~10 equal-weight blocks restate objectives three times, measures as ledger dates, levels as statistics, and prior runs as the scorecard delta, with the coaching line buried. Each round fixes the previous round's loss."
      >
        <ConceptRow>
          <Concept
            id="verdict-r1"
            label="ROUND 9 · TODAY"
            name="Scorecard over a flat appendix"
            status="keep"
            wins="The complete record is present and auditable in one scroll."
            loses="Objectives stated three times in the header alone; appendix blocks restate each other; the coaching line sits mid-scroll under equal-weight hud-meta."
            verdict="Baseline. Carry into round 10: de-duplicate first, restructure second - one change at a time."
          >
            <Mock label="Today: scorecard, then ten equal blocks restating each other">
              <VerdictToday />
            </Mock>
          </Concept>
          <Concept
            id="verdict-r2"
            label="ROUND 10 · V1"
            name="De-duped appendix in place"
            status="park"
            wins="Measures fold into ledger columns, levels under statistics, archive becomes count plus door, objectives once - roughly a third of the scroll gone with zero facts lost."
            loses="Everything is still the same weight; the lesson remains below the record it interprets."
            verdict="Carry into round 11: de-duplication worked, so now spend the reclaimed height on order - lesson before record."
          >
            <Mock label="V1: appendix folded into single homes, same flat order">
              <VerdictV1 />
            </Mock>
          </Concept>
        </ConceptRow>
        <ConceptRow>
          <Concept
            id="verdict-r3"
            label="ROUND 11 · V2"
            name="Coaching line under the rank"
            status="park"
            wins="The one sentence the run taught is read first; scorecard and curve follow as its evidence."
            loses="Record-first players must scroll past the lesson to audit; the appendix still demands a long scroll."
            verdict="Carry into round 12: promotion worked but punished auditors - fold the record so both readings are one tap apart, not one scroll apart."
          >
            <Mock label="V2: coaching promoted, appendix still a full scroll">
              <VerdictV2 />
            </Mock>
          </Concept>
          <Concept
            id="verdict-r4"
            label="ROUND 12 · V3"
            name="Lesson, scorecard, folded record"
            status="park"
            wins="Rank, coaching and vs-last-run delta on one screen; scorecard and curve as evidence; the full de-duped record folded under one header for auditors."
            loses="A folded record can be missed entirely by players who never expand it."
            verdict="Converged candidate to land: coaching-first header, scorecard, curve, folded FULL RECORD."
          >
            <Mock label="V3 converged: lesson first, scorecard and curve, folded full record">
              <VerdictV3 />
            </Mock>
          </Concept>
        </ConceptRow>
      </Surface>
    </>
  );
}
