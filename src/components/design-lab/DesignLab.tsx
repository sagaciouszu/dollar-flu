import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo, useRef, useState } from "react";
import { BracketButton, ChoiceControl } from "@/components/shd/kit";
import { nycBoroughFeatures, usFeatures, worldFeatures } from "@/data/geo";
import {
  advanceDarkZone,
  type DarkZoneInput,
  darkZoneReading,
  initialDarkZone,
} from "@/lib/dark-zone";
import { cn } from "@/lib/utils";
import { combinedModifier, vaccineProtection } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { CodexConcepts } from "./boards/CodexConcepts";
import { DeskConcepts } from "./boards/DeskConcepts";
import { FieldConcepts } from "./boards/FieldConcepts";
import { ForceBoard } from "./boards/ForceBoard";
import { GlyphBoard } from "./boards/GlyphBoard";
import { RoundsBoard } from "./boards/RoundsBoard";
import { ScaleConcepts } from "./boards/ScaleConcepts";
import { LabIndex } from "./lab";

const W = 320;
const H = 180;

function Plate({
  features,
  label,
  highlight,
  className,
}: {
  features: FeatureCollection;
  label: string;
  highlight?: string;
  className?: string;
}) {
  const { paths, dot } = useMemo(() => {
    const projection = geoMercator().fitSize([W, H], features);
    const path = geoPath(projection);
    const paths = features.features.map((f, index) => ({
      key: `${String(f.id ?? "x")}-${index}`,
      id: String(f.id ?? ""),
      d: path(f) ?? "",
    }));
    const chosen =
      paths.find((p) => p.id === highlight) ??
      paths.reduce((a, b) => (b.d.length > a.d.length ? b : a));
    return { paths, dot: chosen?.id ?? null };
  }, [features, highlight]);
  return (
    <figure className={cn("flex min-w-0 flex-col gap-1", className)}>
      <figcaption className="hud-meta hud-meta-sub">{label}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        {paths.map((p) => (
          <path
            key={p.key}
            d={p.d}
            className={cn(
              "stroke-border",
              p.id === dot ? "fill-primary/10" : "fill-foreground/[0.03]",
            )}
            strokeWidth={0.6}
          />
        ))}
      </svg>
    </figure>
  );
}

const TEL = {
  label: "Put the Guard on the streets",
  rt: ["3.32", "3.19"],
  trust: ["28%", "13%"],
  strain: ["0", "10"],
  strain30: "60",
  condition: ["STRAINED", "CRITICAL"],
};

function Telegraph({ variant }: { variant: "a" | "b" }) {
  return (
    <div className="wl-tel min-w-0 border border-border/60 font-data text-xs">
      <dl className="wl-tel-grid" data-testid={`telegraph-${variant}`}>
        <div className="col-span-full flex items-baseline justify-between gap-2 border-b border-border/40 px-2 py-1">
          <dt className="tracking-widest text-muted-foreground uppercase">Telegraph</dt>
          <dd className="min-w-0 truncate text-foreground">{TEL.label}</dd>
        </div>
        <div className="wl-tel-cell">
          <dt className="wl-tel-label">Rt</dt>
          <dd className="wl-tel-value tabular-nums">
            {TEL.rt[0]} <span className="wl-tel-arrow">→</span>{" "}
            <span className="wl-tel-to">{TEL.rt[1]}</span>
          </dd>
        </div>
        <div className="wl-tel-cell">
          <dt className="wl-tel-label">Government</dt>
          <dd className="wl-tel-value tabular-nums">
            {TEL.trust[0]} <span className="wl-tel-arrow">→</span>{" "}
            <span className="wl-tel-warn">{TEL.trust[1]}</span>
          </dd>
        </div>
        <div className="wl-tel-cell">
          <dt className="wl-tel-label">Strain</dt>
          <dd className="wl-tel-value tabular-nums">
            {TEL.strain[0]} <span className="wl-tel-arrow">→</span>{" "}
            <span className="wl-tel-warn">{TEL.strain[1]}</span>
            {variant === "a" && <span className="wl-tel-same"> · 30D ≈ {TEL.strain30}</span>}
          </dd>
        </div>
        <div className="wl-tel-cell">
          <dt className="wl-tel-label">Condition</dt>
          <dd className="wl-tel-value">
            <span className="wl-tel-same">{TEL.condition[0]}</span>{" "}
            <span className="wl-tel-arrow">→</span>{" "}
            <span className="wl-tel-warn">{TEL.condition[1]}</span>
          </dd>
        </div>
      </dl>
      {variant === "b" && (
        <div className="wl-tel-fore border-t border-border/40">
          <span>
            30-DAY STRAIN <b className="text-warning">≈ {TEL.strain30}</b>
          </span>
          <span>+1.67/DAY AFTER DECAY</span>
          <span>STANDING · CANNOT BE LIFTED</span>
        </div>
      )}
      {variant === "a" && (
        <div className="wl-tel-fore">
          <span>
            COMMITMENT <b>STANDING · CANNOT BE RE-DECIDED</b>
          </span>
          <span>
            COST <b>{"TRUST -0.15 // GOVERNMENT"}</b>
          </span>
        </div>
      )}
    </div>
  );
}

const BRIEF = [
  {
    verb: "Read",
    text: "Every file opens with its severity and its source, then the page. Keep the numbers, let the adjectives go.",
  },
  {
    verb: "Weigh",
    text: "An order shows what it buys, what it costs, how long it takes and what it does to Rt.",
  },
  {
    verb: "Decide",
    text: "Issue one, or hold. A hold spends trust and strain. Some orders want you to hold the key while you think.",
  },
  {
    verb: "Watch",
    text: "The day closes. The report says what changed. Believe it before you believe the press.",
  },
];

function OnboardingA() {
  const [step, setStep] = useState(0);
  const entry = BRIEF[step];
  return (
    <div className="flex min-w-0 flex-col gap-2 border border-border p-3">
      <p className="hud-meta hud-meta-sub">
        FIRST WEEK · {step + 1} OF {BRIEF.length}
      </p>
      <p className="hud-title text-lg font-semibold">{entry.verb.toUpperCase()}</p>
      <p className="min-h-16 text-sm text-muted-foreground">{entry.text}</p>
      <div className="flex items-center gap-2">
        <BracketButton
          size="sm"
          variant="bracket"
          onClick={() => setStep((s) => Math.min(BRIEF.length - 1, s + 1))}
        >
          {step === BRIEF.length - 1 ? "Done" : "Next"}
        </BracketButton>
        <span className="hud-meta hud-meta-sub">
          {step + 1} / {BRIEF.length}
        </span>
      </div>
    </div>
  );
}

function OnboardingB() {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="border border-border p-2">
        <p className="hud-meta hud-meta-sub">ON THE FILE</p>
        <p className="text-sm">
          Read it before you price it. Severity and source first, the page second.{" "}
          <span className="text-muted-foreground">Some of it is hard to read. Read it anyway.</span>
        </p>
      </div>
      <div className="border border-border p-2">
        <p className="hud-meta hud-meta-sub">ON THE ORDER LADDER</p>
        <p className="text-sm">
          Four things, out loud: what it buys, what it costs, how long it takes, what it does to Rt.{" "}
          <span className="text-muted-foreground">If you can't say all four, don't give it.</span>
        </p>
      </div>
      <div className="border border-border p-2">
        <p className="hud-meta hud-meta-sub">ON THE PROMISE</p>
        <p className="text-sm">
          Choices come back: a follow-up, a promise, a closed door.{" "}
          <span className="text-muted-foreground">The door is still yours to answer for.</span>
        </p>
      </div>
    </div>
  );
}

const LAG_OPTIONS = [
  { value: "14", label: "14 days" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
];

/** One settings control, two primitive strategies: Base UI Select vs native select. */
function PrimitiveAB() {
  const [baseUi, setBaseUi] = useState("14");
  const [native, setNative] = useState("14");
  return (
    <Pair
      id="primitive"
      title="Primitive: Base UI Select or a styled native select?"
      question="The settings rows use Base UI Select through ChoiceControl. For a short option list, does the primitive earn its place over the platform control?"
      a={
        <div className="flex items-center gap-3">
          <span className="hud-meta hud-meta-sub w-24">RESPONSE LAG</span>
          <ChoiceControl
            value={baseUi}
            options={LAG_OPTIONS}
            onChange={setBaseUi}
            aria-label="Response lag, Base UI"
          />
        </div>
      }
      b={
        <label className="flex items-center gap-3">
          <span className="hud-meta hud-meta-sub w-24">RESPONSE LAG</span>
          <span className="inline-flex h-7 items-center gap-1.5 border border-border px-2 text-sm">
            <span aria-hidden="true" className="text-muted-foreground">
              ◂
            </span>
            <select
              value={native}
              onChange={(event) => setNative(event.target.value)}
              aria-label="Response lag, native"
              className="hud-value appearance-none bg-transparent text-left tabular-nums outline-none [&>option]:bg-background"
            >
              {LAG_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span aria-hidden="true" className="text-muted-foreground">
              ▸
            </span>
          </span>
        </label>
      }
      rows={[
        ["Semantics", "Base UI listbox, ARIA complete", "Native select, the reference", "B"],
        ["Keyboard", "Menu keys, no type-ahead", "Platform conventions and type-ahead", "B"],
        ["Styling", "Popup fully styleable", "Closed state only; the popup is the OS", "A"],
        ["Mobile", "Custom popup must fit 320", "Native picker", "B"],
        ["Cost", "~90 lines + primitive", "~15 lines", "B"],
        ["City Emergency feel", "Square mono popup", "Platform menu once opened", "A"],
      ]}
      verdict="B for settings rows (four ChoiceControl usages in ComparePanel and OutbreakPanel); A where the popup must carry rich item content. The closed control can look identical, so the City Emergency cost is only the transient popup."
    />
  );
}

/**
 * The Dark Zone spike: the adopted gate-books model as a working panel - the
 * pure model in src/lib/dark-zone.ts, driven here by orders, with the readout
 * the game would print and the gate's travel leak.
 */
function DarkZoneSpike() {
  const [state, setState] = useState(initialDarkZone);
  const [log, setLog] = useState<Array<{ id: number; text: string }>>([]);
  const nextLogId = useRef(0);
  const reading = darkZoneReading(state);
  const step = (input: Omit<DarkZoneInput, "activeInside">, label: string) => {
    const next = advanceDarkZone(state, { ...input, activeInside: 30_000 });
    setState(next);
    const text = `${label} · CONTAM ${Math.round(next.contamination)} · SUPPLIES ${next.supplies.toFixed(1)}`;
    setLog((lines) => [{ id: nextLogId.current++, text }, ...lines].slice(0, 6));
  };
  const orders: Array<[string, Omit<DarkZoneInput, "activeInside">]> = [
    ["Advance a day", {}],
    ["Send supplies in", { sendSupplies: true }],
    ["Set supply gate", { gate: "supply" }],
    ["Pull people out", { extract: true }],
    ["Hold the line", { hold: true }],
  ];
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-col gap-1">
        <h2 className="hud-title text-base font-semibold">Dark Zone: the gate books, working</h2>
        <p className="text-sm text-muted-foreground">
          The adopted minimal model as a real panel: contamination rises with the outbreak inside,
          supplies bring it down, the gate is sealed or open to supply runs only (it never opens for
          passage), and the zone can be lost or stabilised. The pure model is src/lib/dark-zone.ts
          (5 unit tests).
        </p>
      </div>
      <div className="flex flex-col gap-2 border border-border p-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="hud-value font-data text-xs">{reading.line}</span>
          <span className="hud-meta hud-meta-sub">
            TRAVEL LEAK {(reading.travelLeak * 100).toFixed(0)}%
          </span>
          <span className="hud-meta hud-meta-sub">RUNG {reading.rung.toUpperCase()}</span>
          {state.stabilised && (
            <span className="hud-meta hud-meta-sub text-success">STABILISED</span>
          )}
          {state.lost && <span className="hud-meta hud-meta-sub text-destructive">ZONE LOST</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {orders.map(([label, input]) => (
            <BracketButton key={label} size="sm" variant="ghost" onClick={() => step(input, label)}>
              {label}
            </BracketButton>
          ))}
          <BracketButton
            size="sm"
            variant="bracket"
            onClick={() => step({ gate: "supply" }, "Supply gate")}
          >
            Supply gate
          </BracketButton>
          <BracketButton
            size="sm"
            variant="ghost"
            onClick={() => step({ gate: "sealed" }, "Seal the gate")}
          >
            Seal the gate
          </BracketButton>
        </div>
        <ol className="flex flex-col font-data text-xs text-muted-foreground">
          {log.map((entry) => (
            <li key={entry.id}>{entry.text}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * The vaccine channel, side by side with the real functions: the same campaign
 * read as a contact measure (legacy) and as individual protection (default).
 */
function VaccineChannelAB() {
  const sample = (channel: "contact" | "susceptibility") => ({
    ...PRESETS.canon,
    adherenceDecay: false,
    params: { ...PRESETS.canon.params, vaccineEfficacy: 0.45 },
    interventions: [{ kind: "massVax" as const, startDay: 0, strength: 1 }],
    vaccineChannel: channel,
  });
  const read = (channel: "contact" | "susceptibility") => {
    const config = sample(channel);
    const contact = combinedModifier(config, 10);
    const protection = vaccineProtection(config, 10);
    return (
      <div className="flex flex-col gap-1 border border-border p-2 font-data text-xs">
        <span className="hud-meta hud-meta-sub">{channel.toUpperCase()}</span>
        <span>CONTACT MODIFIER {contact.toFixed(3)}</span>
        <span>PROTECTED SHARE {(protection * 100).toFixed(1)}%</span>
        <span>EFFECTIVE {(contact * (1 - protection)).toFixed(3)}</span>
      </div>
    );
  };
  return (
    <Pair
      id="vaccine"
      title="Vaccine channel: contact or susceptibility?"
      question="The same massVax campaign (strength 1, efficacy 0.45) read through the two channels with the real functions. Susceptibility is the default since 2026-12-19; contact stays selectable."
      a={read("contact")}
      b={read("susceptibility")}
      rows={[
        [
          "Model truth",
          "A vaccine treated as a contact measure",
          "Protects people, as a vaccine does",
          "B",
        ],
        ["Value at the bundle cap", "Swallowed (measured: zero)", "Kept outside the cap", "B"],
        [
          "Rt legibility",
          "Moves Rt through the modifier",
          "Moves Rt through protection (readout updated)",
          "-",
        ],
        [
          "Comprehension",
          "Simple: fewer contacts",
          "Matches the briefing's bed/susceptibility language",
          "B",
        ],
        ["City Emergency feel", "Terse", "Terse", "-"],
      ]}
      verdict="B is the default (contact remains selectable in the run config and here). The measured A/B: under a full bundle, contact gave the vaccine zero extra protection; susceptibility gave ~30% fewer deaths."
    />
  );
}

/** The codex: counts only, or a classified index with sealed rows. */
function CodexAB() {
  const chapters = [
    { title: "Bank Notes", read: 12, total: 34 },
    { title: "The Seal", read: 5, total: 40 },
    { title: "The Dark Zone", read: 0, total: 52 },
    { title: "Collapse", read: 0, total: 47 },
    { title: "Response", read: 0, total: 49 },
    { title: "Aftermath", read: 0, total: 60 },
  ];
  const opened = chapters.filter((chapter) => chapter.read > 0);
  return (
    <Pair
      id="codex"
      title="Codex: may a sealed chapter be named?"
      question="The archive is a six-chapter codex across runs. Show only what is opened, or the whole shelf with sealed rows?"
      a={
        <p className="hud-meta hud-meta-sub">
          CODEX · {opened.length} OF {chapters.length} CHAPTERS OPENED ·{" "}
          {chapters.reduce((sum, chapter) => sum + chapter.read, 0)} ENTRIES FILED
        </p>
      }
      b={
        <ol className="flex list-none flex-col gap-0.5">
          {chapters.map((chapter) => (
            <li
              key={chapter.title}
              className="flex items-baseline justify-between gap-2 border-b border-border/40 py-0.5 text-xs"
              data-sealed={chapter.read === 0 ? "" : undefined}
            >
              <span className={chapter.read === 0 ? "text-muted-foreground" : ""}>
                {chapter.title}
              </span>
              <span className="hud-meta hud-meta-sub tabular-nums">
                {chapter.read === 0 ? "SEALED" : `${chapter.read} / ${chapter.total}`}
              </span>
            </li>
          ))}
        </ol>
      }
      rows={[
        ["Clarity", "One line, no map", "The whole codex at a glance", "B"],
        ["Motivation", "Nothing to want", "Six sealed rows to fill", "B"],
        ["Fairness", "No spoiler", "Names reveal the arc's shape", "A"],
        ["Cost", "Same", "Same", "-"],
        ["City Emergency feel", "A status stamp", "A classified index", "B"],
      ]}
      verdict="B wins on clarity, motivation and City Emergency feel; A wins only on spoiler risk. Compromise for the product: B with the sealed titles redacted to 'CHAPTER N · SEALED' if the names are judged a spoiler."
    />
  );
}

/** The trust instrument: one slash number, two named reservoirs, or two meters. */
function TrustAB() {
  return (
    <Pair
      id="trust"
      title="Trust: one slash number or two reservoirs?"
      question="Trust is two reservoirs spent by different orders. Show '28 / 45', name them, or meter them?"
      a={
        <span className="q-inst">
          <span className="q-inst-k">Trust</span>
          <b className="q-inst-v">28 / 45</b>
        </span>
      }
      b={
        <span className="q-inst">
          <span className="q-inst-k">Trust</span>
          <b className="q-inst-v">GOV 28 · PH 45</b>
        </span>
      }
      rows={[
        ["Clarity", "Which is which?", "Named, but a wall of small text", "B"],
        ["Tension", "The lower one is hidden", "Both are visible", "B"],
        ["Fairness", "Same", "Same", "-"],
        ["Cost", "Zero", "Wider instrument, may wrap at 320", "A"],
        ["City Emergency feel", "Terse, instrument-like", "Readable, slightly wordy", "A"],
      ]}
      verdict="B for legibility, A for fit - the split only pays if the two values stay one line at 320px with 125% text (measured: the instrument row wraps there). A third option, two tiny meters, is left for the product owner."
    />
  );
}

const CRITERIA = ["Clarity", "Tension", "Fairness", "Cost", "City Emergency feel"] as const;

function Judgement({ rows }: { rows: Array<[string, string, string, string]> }) {
  return (
    <table className="w-full border-collapse text-xs">
      <thead>
        <tr className="text-left">
          <th className="hud-meta hud-meta-sub border-b border-border py-1 pr-2">Criterion</th>
          <th className="hud-meta hud-meta-sub border-b border-border py-1 pr-2">A</th>
          <th className="hud-meta hud-meta-sub border-b border-border py-1 pr-2">B</th>
          <th className="hud-meta hud-meta-sub border-b border-border py-1">Verdict</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, a, b, winner]) => (
          <tr key={name}>
            <td className="border-b border-border/40 py-1 pr-2 text-muted-foreground">{name}</td>
            <td className="border-b border-border/40 py-1 pr-2">{a}</td>
            <td className="border-b border-border/40 py-1 pr-2">{b}</td>
            <td className="border-b border-border/40 py-1 text-muted-foreground">{winner}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Pair({
  id,
  title,
  question,
  a,
  b,
  rows,
  verdict,
}: {
  id: string;
  title: string;
  question: string;
  a: React.ReactNode;
  b: React.ReactNode;
  rows: Array<[string, string, string, string]>;
  verdict: string;
}) {
  return (
    <section id={id} className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-col gap-1">
        <h2 className="hud-title text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{question}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="hud-meta hud-meta-sub">VARIANT A</p>
          {a}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="hud-meta hud-meta-sub">VARIANT B</p>
          {b}
        </div>
      </div>
      <Judgement rows={rows} />
      <p className="text-sm">
        <span className="hud-meta hud-meta-sub">VERDICT </span>
        {verdict}
      </p>
    </section>
  );
}

/**
 * The Design Lab: side-by-side A/B variants for the open design questions,
 * judged on this page and recorded in design-iteration.progress.md. It reads
 * real geometry and real kit classes with fixed sample data - no run state.
 */
export function DesignLab() {
  const [scope, setScope] = useState<"world" | "us" | "nyc">("world");
  const world = worldFeatures();
  const us = usFeatures();
  const nyc = nycBoroughFeatures();
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-1">
        <p className="hud-meta hud-meta-sub">{"City Emergency // DESIGN LAB · DEV ROUTE"}</p>
        <h1 className="hud-title text-2xl font-semibold">Design concept review</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Every major surface of the desk, concepted two or three ways and built here as working
          React with real data shapes. Each concept carries its judged note: what it wins, what it
          loses, and what the review decides. Winners land in the game; product calls are parked
          with their options in the progress ledger.
        </p>
      </header>
      <LabIndex
        items={[
          { id: "glyphs", n: "00", label: "The glyph language" },
          { id: "shell", n: "01", label: "The desk shell" },
          { id: "queue", n: "02", label: "The queue" },
          { id: "file", n: "03", label: "The file sheet" },
          { id: "instruments", n: "04", label: "The instruments" },
          { id: "map", n: "05", label: "The situation map" },
          { id: "wire", n: "06", label: "The wire" },
          { id: "ledger", n: "07", label: "The promise ledger" },
          { id: "verdict", n: "08", label: "The verdict" },
          { id: "archive", n: "09", label: "The archive" },
          { id: "briefing", n: "10", label: "The briefing" },
          { id: "dark-zone", n: "11", label: "The Dark Zone" },
          { id: "charts", n: "12", label: "The charts" },
          { id: "phone", n: "13", label: "Phone layouts" },
          { id: "guard", n: "14", label: "The Guard ladder" },
          { id: "rounds-pricing", n: "15", label: "Iterative rounds 1-4: order pricing" },
          { id: "rounds-beat", n: "16", label: "Iterative rounds 5-8: beat and returns" },
          { id: "rounds-verdict", n: "17", label: "Iterative rounds 9-12: the verdict" },
        ]}
      />
      <GlyphBoard />
      <DeskConcepts />
      <FieldConcepts />
      <CodexConcepts />
      <ScaleConcepts />
      <ForceBoard />
      <RoundsBoard />

      <details className="border-t border-border pt-4">
        <summary className="hud-title cursor-pointer text-sm font-semibold">
          EARLIER RECORD · THE FIRST SEVEN A/Bs
        </summary>
        <div className="flex flex-col gap-6 pt-4">
          <Pair
            id="telegraph"
            title="Telegraph: where does the 30-day strain live?"
            question="A standing order keeps charging after it is signed. Show the month cost inline in the strain cell (A) or as a footer line under the grid (B)?"
            a={<Telegraph variant="a" />}
            b={<Telegraph variant="b" />}
            rows={[
              [
                "Clarity",
                "In place, beside the number it extends",
                "A row below the grid, easy to skip",
                "A",
              ],
              ["Tension", "Same", "Same", "-"],
              ["Fairness", "Same", "Same", "-"],
              ["Cost", "No extra chrome", "One more line", "A"],
              ["City Emergency feel", "One cell, one number", "A footer stamp", "A"],
            ]}
            verdict="A kept. B lost because the month cost sat one row below the grid and repeated the commitment footer."
          />

          <Pair
            id="map-earlier"
            title="Map: three scope plates or one honest plate?"
            question="The instruments read WORLD, US and NYC, but the map always draws the boroughs. Draw the scope you are reading (A, three plates) or keep one plate and say the scope (B)?"
            a={
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap gap-1">
                  {(["world", "us", "nyc"] as const).map((id) => (
                    <BracketButton
                      key={id}
                      size="sm"
                      variant={scope === id ? "bracket" : "ghost"}
                      onClick={() => setScope(id)}
                    >
                      {id.toUpperCase()}
                    </BracketButton>
                  ))}
                </div>
                {scope === "world" ? (
                  <Plate
                    features={world}
                    label="WORLD · 195 patches · active 873.6M"
                    highlight="840"
                  />
                ) : scope === "us" ? (
                  <Plate features={us} label="US · 51 states · active 293.6M" highlight="36" />
                ) : (
                  <Plate features={nyc} label="NEW YORK CITY · 5 boroughs · active 20.0k" />
                )}
              </div>
            }
            b={
              <div className="flex min-w-0 flex-col gap-2">
                <Plate features={nyc} label="NEW YORK CITY · 5 boroughs" />
                <p className="hud-meta hud-meta-sub">
                  DESK SCOPE · NEW YORK CITY · WORLD READOUT IS INTELLIGENCE ONLY
                </p>
              </div>
            }
            rows={[
              [
                "Clarity",
                "Scope always matches the plate",
                "One plate, one meaning, stated once",
                "B",
              ],
              ["Tension", "The wider world is legible", "Nothing new on screen", "A"],
              ["Fairness", "Same", "Same", "-"],
              ["Cost", "Two more projections (geometry already ships)", "No new cost", "B"],
              ["City Emergency feel", "A command board at three scales", "A desk that knows its post", "A"],
            ]}
            verdict="A at board width, keeping B's scope label; B alone at phone width, where a world plate is illegible."
          />

          <PrimitiveAB />

          <DarkZoneSpike />

          <VaccineChannelAB />

          <CodexAB />

          <TrustAB />

          <Pair
            id="onboarding"
            title="Onboarding: a guided week or slips on the instruments?"
            question="The briefing is seven sections read before the first move. Teach by stepping through the week (A) or by pinning the same lines to the file, ladder and promise when they first appear (B)?"
            a={<OnboardingA />}
            b={<OnboardingB />}
            rows={[
              ["Clarity", "One verb at a time, ordered", "In context, when needed", "A"],
              ["Tension", "A modal teaches before the outbreak", "The outbreak teaches", "B"],
              ["Fairness", "Same", "Same", "-"],
              ["Cost", "A new overlay and its state", "Annotation slots and dismissal state", "B"],
              ["City Emergency feel", "A briefing officer", "Margin notes on a real file", "B"],
            ]}
            verdict="B kept, with A's ordered checklist staying in the re-openable briefing; research favours teaching at the moment of need."
          />
        </div>
      </details>

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Criteria row: {CRITERIA.join(" · ")}. This page renders at 1280 and 390 in the Playwright
        check; no run state is touched.
      </p>
    </main>
  );
}
