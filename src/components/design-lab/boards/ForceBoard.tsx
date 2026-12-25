import { useState } from "react";
import { SHDMark } from "@/components/shd/marks";
import { unrestOf } from "@/lib/unrest";
import { cn } from "@/lib/utils";
import { directiveById, severityForDirective } from "@/sim/directives";
import { strainPerDay } from "@/sim/severity";
import type { DirectiveId } from "@/sim/types";
import { Concept, ConceptRow, Surface } from "../lab";

const STAGES: Array<{ id: DirectiveId; who: string }> = [
  { id: "deploy-guard", who: "order-minded · less political · already stretched" },
  { id: "federalize-the-guard", who: "federal command · more boots · legal cover" },
  { id: "contract-the-line", who: "paid to hold · answers to a contract, not the city" },
  { id: "lmb-runs-the-block", who: "their rules · rogue · no one above them" },
];

/** The stage's own bill, read from the real directive registry. */
function billOf(id: DirectiveId) {
  const directive = directiveById(id);
  const severity = severityForDirective(directive);
  return {
    directive,
    severity,
    strainPerDay: strainPerDay({ severity }),
    trust: -(directive.trustDelta ?? 0),
    strainOnce: directive.strainDelta ?? 0,
    strength: directive.intervention.strength,
  };
}

/** Cumulative bill of walking the ladder: 10 days at 1, 15 at 2, 15 at 3, 20 at 4. */
const DAYS_AT = [10, 15, 15, 20];

function cumulative(upto: number) {
  let trust = 0;
  let strain = 0;
  let strength = 0;
  STAGES.forEach((stage, index) => {
    if (index > upto) return;
    const bill = billOf(stage.id);
    const days = DAYS_AT[index] ?? 0;
    trust += bill.trust;
    strain += bill.strainOnce + bill.strainPerDay * days;
    strength = bill.strength;
  });
  strain = Math.max(0, strain - 0.25 * DAYS_AT.slice(0, upto + 1).reduce((a, b) => a + b, 0));
  return { trust, strain, strength };
}

function StageRow({
  id,
  index,
  selected,
  onSelect,
}: {
  id: DirectiveId;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const bill = billOf(id);
  const sev = bill.severity;
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(
          "flex w-full flex-col gap-0.5 border-t border-border/40 py-1 text-left",
          selected && "bg-primary/5",
        )}
      >
        <span className="flex items-baseline gap-2">
          <span className="font-data text-xs text-muted-foreground">L{index + 1}</span>
          <b className="text-sm">{bill.directive.label}</b>
          <span className="hud-meta hud-meta-sub ml-auto font-data tabular-nums">
            {bill.strainPerDay.toFixed(2)}/DAY
          </span>
        </span>
        <span className="hud-meta hud-meta-sub">
          CONTACT -{(bill.strength * 5).toFixed(1)}% · TRUST -{Math.round(bill.trust * 100)} ·
          STRAIN +{bill.strainOnce} · R{sev?.restriction ?? 0}/E{sev?.enforcement ?? 0}/L
          {sev?.legality ?? 0}/C{sev?.coverage ?? 0}
        </span>
      </button>
    </li>
  );
}

function Ladder() {
  const [stage, setStage] = useState(0);
  const books = cumulative(stage);
  const unrest = unrestOf({
    strain: books.strain,
    trustGovernment: Math.max(0, 0.28 + books.trust),
    activeShare: 0.02,
    guardStrength: books.strength,
  });
  return (
    <div className="flex flex-col gap-2">
      <ol className="flex list-none flex-col">
        {STAGES.map((entry, index) => (
          <StageRow
            key={entry.id}
            id={entry.id}
            index={index}
            selected={stage === index}
            onSelect={() => setStage(index)}
          />
        ))}
      </ol>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-border/60 pt-1 font-data text-xs">
        <span>
          TRUST SPENT <b>-{Math.round(books.trust * 100)}</b>
        </span>
        <span>
          STRAIN <b>{Math.round(books.strain)}</b>
        </span>
        <span>
          UNREST <b>{unrest.label.toUpperCase()}</b> {unrest.score.toFixed(2)}
        </span>
        <span className="text-muted-foreground">
          AT L{stage + 1} AFTER {DAYS_AT.slice(0, stage + 1).reduce((a, b) => a + b, 0)}D
        </span>
      </div>
      <p className="hud-meta hud-meta-sub">{STAGES[stage].who}</p>
    </div>
  );
}

function SingleOrder() {
  const bill = billOf("deploy-guard");
  return (
    <div className="flex flex-col gap-1 border border-border/60 p-2">
      <span className="flex items-baseline gap-2">
        <SHDMark name="order" size={12} />
        <b className="text-sm">Put the Guard on the streets</b>
        <span className="hud-meta hud-meta-sub ml-auto">HOLD · CANNOT BE UNDONE</span>
      </span>
      <span className="hud-meta hud-meta-sub">
        ONE ORDER · ONE MEASURE · ONE BILL · CONTACT -{(bill.strength * 5).toFixed(1)}% · TRUST -
        {Math.round(bill.trust * 100)} · STRAIN +{bill.strainOnce} · {bill.strainPerDay.toFixed(2)}
        /DAY
      </span>
      <span className="flex gap-1 pt-1">
        <span className="border border-border px-2 py-1 font-data text-xs">1 DEPLOY</span>
        <span className="border border-border px-2 py-1 font-data text-xs text-muted-foreground">
          0 NO ORDER
        </span>
      </span>
    </div>
  );
}

function RogueEnd() {
  const top = billOf("lmb-runs-the-block");
  const low = billOf("deploy-guard");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5 border border-destructive/50 p-2">
        <span className="hud-meta text-destructive">L4 · THE POINT OF NO RETURN</span>
        <span className="text-sm">
          They hold the block better than anyone, and they answer to no one. The order that keeps
          order is theirs now.
        </span>
        <span className="hud-meta hud-meta-sub">
          {top.strainPerDay.toFixed(2)}/DAY · TRUST -{Math.round(top.trust * 100)} · STRAIN +
          {top.strainOnce} · R{top.severity?.restriction}/E{top.severity?.enforcement}/L
          {top.severity?.legality}/C{top.severity?.coverage}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 font-data text-xs">
        <div className="flex flex-col border-t border-border/60 pt-1">
          <span className="hud-meta hud-meta-sub">L1 · WHAT THEY BUY</span>
          <span>UNREST SUPPRESSED</span>
          <span>{(low.strength * 5).toFixed(1)}% CONTACT</span>
          <span>ORDER, NOT THEIR ORDER</span>
        </div>
        <div className="flex flex-col border-t border-border/60 pt-1">
          <span className="hud-meta hud-meta-sub">L4 · WHAT THEY BUY</span>
          <span>UNREST SUPPRESSED</span>
          <span>{(top.strength * 5).toFixed(1)}% CONTACT</span>
          <span className="text-destructive">THEIR ORDER · MASS CASUALTIES BOTH SIDES</span>
        </div>
      </div>
    </div>
  );
}

const NUMBERS = [
  ["passive", "1.34M / 2.30M / 2.37M", "20%", "0"],
  ["L1 JTF", "1.29M / 2.19M / 2.27M", "0%", "29"],
  ["L4 alone", "1.52M / 2.60M / 2.71M", "0%", "76"],
  ["full ladder", "1.49M / 2.53M / 2.63M", "0%", "88"],
];

export function ForceBoard() {
  return (
    <Surface
      id="guard"
      n="14"
      title="The Guard ladder"
      decides="Whether the Guard is one order or a staged escalation with a face at each stage: JTF, National Guard, contractors, the LMB - and what each stage buys and costs."
    >
      <ConceptRow>
        <Concept
          id="guard-a"
          label="CONCEPT A"
          name="One order"
          status="drop"
          wins="One act, one price, one sentence to understand. The measure's severity is the same however it is reached."
          loses="It is not what the user described: no stages, no compounding, no face. 'Guard' is a word, not an institution, and the sweep showed the single permanent order is a pure loss."
          verdict="Dropped as the shape. Kept only as stage 1's row."
        >
          <SingleOrder />
        </Concept>
        <Concept
          id="guard-b"
          label="CONCEPT B"
          name="The ladder"
          status="adopt"
          wins="Each stage is a real order with its own strength, severity, trust and strain: the choice is where to stop, and the bill compounds without being hidden. Selecting a stage reads its cumulative trust, strain and unrest from the real model."
          loses="Four permanent orders in the catalogue, and the higher stages are strictly worse in the sweep; the ladder needs content to offer it (the guard thread has documents, not decision offers)."
          verdict="Adopted as the structure: the four staggered directives exist with their own prices. The escalation is a trap the fiction warns about, not a dominant option."
        >
          <Ladder />
        </Concept>
      </ConceptRow>
      <Concept
        id="guard-c"
        label="CONCEPT C"
        name="The rogue end"
        status="adopt"
        wide
        wins="The top stage is not just more cost: it is a different regime - their rules, mass casualties on both sides - and the fiction says so at the order, not after it."
        loses="The model still cannot express 'their rules': suppression is now concave by stage, so the rogue stage no longer reads like the JTF, but the unrest term is still the same suppression and not the battalion's own order. That is the next engine step, parked."
        verdict="Adopted for the directive and its copy; the unrest inversion is parked with the guard-level option."
      >
        <RogueEnd />
      </Concept>
      <Concept
        id="guard-numbers"
        label="THE NUMBERS"
        name="Measured at 120 days, canon, seeds 7 / 42 / 1234"
        status="keep"
        wide
        wins="The ladder is measurable: L1 is at or below passive deaths on every seed at much lower strain than the top; escalation and the top stage alone are worse than doing nothing."
        loses="No stage keeps trust alive: a permanent militarized measure drifts trust to zero. That is the trust economy's ceiling, not the ladder's."
        verdict="L1 stays the defensible stage; L2-L4 are the documented escalation trap. Trust recovery is the parked balance question that would change this."
      >
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="text-left">
              {["policy", "deaths (3 seeds)", "trust end", "strain end"].map((head) => (
                <th key={head} className="hud-meta hud-meta-sub border-b border-border py-1 pr-3">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NUMBERS.map(([policy, deaths, trust, strain]) => (
              <tr key={policy}>
                <td className="border-b border-border/40 py-1 pr-3 font-data">{policy}</td>
                <td className="border-b border-border/40 py-1 pr-3 tabular-nums">{deaths}</td>
                <td className="border-b border-border/40 py-1 pr-3 tabular-nums">{trust}</td>
                <td className="border-b border-border/40 py-1 tabular-nums">{strain}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hud-meta hud-meta-sub pt-1">
          scripts/guard-ladder.ts · the full table is in the script's output
        </p>
      </Concept>
    </Surface>
  );
}
