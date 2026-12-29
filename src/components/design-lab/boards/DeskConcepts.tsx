import { useState } from "react";
import { pad2, pad3, patchCode, SEV_GLYPH, SEV_WORD } from "@/components/period/periodChrome";
import { Prose, SegmentedMeter } from "@/components/shd/kit";
import { SHDMark } from "@/components/shd/marks";
import { previewDirective } from "@/lib/choice";
import { ResourceGlyph } from "@/lib/resource-glyphs";
import { cn } from "@/lib/utils";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { DESK, FILE, MORGUE_ORDERS, QUEUE, type QueueFixture, WIRE } from "../fixtures";
import { Concept, ConceptRow, Surface } from "../lab";

/* ------------------------------------------------------------------ pieces */

const READS = [
  { id: "rt", concept: "rising", label: "Rt", value: DESK.rt.toFixed(2), ghost: "1.96" },
  {
    id: "active",
    concept: "activeCases",
    label: "Active",
    value: DESK.active.toLocaleString("en-US"),
    ghost: null,
  },
  {
    id: "beds",
    concept: "beds",
    label: "Ward load",
    value: `${Math.round(DESK.wardLoad * 100)}%`,
    ghost: null,
  },
  {
    id: "deaths",
    concept: "deaths",
    label: "Deaths",
    value: DESK.deaths.toLocaleString("en-US"),
    ghost: null,
  },
  {
    id: "trust",
    concept: "trust",
    label: "Trust",
    value: `${Math.round(DESK.trustGovernment * 100)} / ${Math.round(DESK.trustPublicHealth * 100)}`,
    ghost: "13 / 41",
  },
  { id: "strain", concept: "strain", label: "Strain", value: String(DESK.strain), ghost: "44" },
] as const;

function Instruments({ ghost = false }: { ghost?: boolean }) {
  return (
    <div className="q-instruments">
      {READS.map((read) => (
        <span className="q-inst" key={read.id}>
          <ResourceGlyph concept={read.concept} />
          <span className="q-inst-k">{read.label}</span>
          <b className="q-inst-v">{read.value}</b>
          {ghost && read.ghost !== null && <em className="q-ghost">→ {read.ghost}</em>}
        </span>
      ))}
    </div>
  );
}

function Mast() {
  return (
    <div className="q-mast">
      <span className="q-brand inline-flex items-center gap-1.5">
        <SHDMark name="shd" size={14} className="text-primary" />
        <span>
          <b>City Emergency</b> <i aria-hidden="true">{"//"}</i> ISAC
        </span>
      </span>
      <span className="q-ident">DOLLAR FLU · NEW YORK CITY · P1</span>
      <span className="op-time">
        <span className="op-yearline">
          <span className="op-year-k">YEAR</span>
          <span className="track" aria-hidden="true">
            <b style={{ left: "10%" }} />
          </span>
          <span className="left">320 LEFT</span>
          <kbd className="op-kbd">←→</kbd>
        </span>
      </span>
      <span className="q-act">Advance</span>
    </div>
  );
}

function MapStamp({ wide = false }: { wide?: boolean }) {
  return (
    <div
      className={cn("q-map flex items-center justify-center", wide && "min-h-40")}
      style={wide ? { width: "100%" } : undefined}
    >
      <span className="hud-meta hud-meta-sub">
        {wide ? "NEW YORK CITY · BOROUGH PLATE · 5 PATCHES" : "NYC · 5 PATCHES"}
      </span>
    </div>
  );
}

function ReadLine() {
  return (
    <p className="q-readline">
      <span className="q-cond" data-level="strained">
        <span className="hud-primary">△ STRAINED</span>
      </span>
      <span className="q-sep" aria-hidden="true">
        ·
      </span>
      <span>
        Next horizon <b>D041</b>
      </span>
      <span className="q-sep" aria-hidden="true">
        ·
      </span>
      <span>POWER · HEATING · PLUMBING NOMINAL</span>
    </p>
  );
}

function QueueRow({
  row,
  current,
  onOpen,
}: {
  row: QueueFixture;
  current?: boolean;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className="op-q-ico" aria-hidden="true">
        {SEV_GLYPH[row.severity]}
      </span>
      <span className="op-qmain">
        <span className="op-qtitle">{row.title}</span>
        <span className="op-qmeta">
          <span>{row.patch}</span>
          <span>D{pad3(row.day)}</span>
          <span>AGE {row.ageHours}H</span>
          <span>{row.window}</span>
          <span className="inline-flex items-center gap-1">
            {row.orders && <SHDMark name="order" size={12} />}
            {row.due && <SHDMark name="return" size={12} />}
            <span className={row.due ? "due" : "re"}>{row.state}</span>
          </span>
        </span>
      </span>
    </>
  );
  const data = { "data-sev": row.severity, "data-state": row.state.toLowerCase() };
  return (
    <li>
      {onOpen ? (
        <button
          className="op-qrow"
          type="button"
          {...data}
          aria-current={current ? "true" : undefined}
          onClick={onOpen}
        >
          {body}
        </button>
      ) : (
        <div className="op-qrow" {...data}>
          {body}
        </div>
      )}
    </li>
  );
}

function WireRows({ limit = 3 }: { limit?: number }) {
  return (
    <ol className="q-wire-rows flex list-none flex-col">
      {WIRE.rows.slice(-limit).map((row) => (
        <li key={row.stamp + row.text} className="flex items-baseline gap-2">
          <span className="hud-meta">{row.stamp}</span>
          <span className={cn("q-wire-row-text", row.tone)}>{row.text}</span>
        </li>
      ))}
    </ol>
  );
}

function KeysLine() {
  return (
    <p className="hud-meta hud-meta-sub border-t border-border/40 pt-1">
      SPACE advance · F file · Q queue · P promises · A archive · K command · ? keys
    </p>
  );
}

function FileHead() {
  return (
    <>
      <header className="op-sh-top">
        <span className="op-sh-mark" aria-hidden="true">
          <SHDMark name="file" size={14} />
        </span>
        <h4 className="op-sh-title">{FILE.title}</h4>
        <span className="op-sh-rule" aria-hidden="true" />
        <span className="op-sh-sev" data-sev={FILE.severity}>
          <i aria-hidden="true">{SEV_GLYPH[FILE.severity]}</i>
          {SEV_WORD[FILE.severity]}
        </span>
      </header>
      <p className="op-sh-ident">
        {FILE.attribution} · D{FILE.day} · 09:00 · {FILE.patchName}
      </p>
      <dl className="op-sh-fields">
        <div>
          <dt>FILED</dt>
          <dd>D037 · 09:00</dd>
        </div>
        <div>
          <dt>PATCH</dt>
          <dd>{FILE.patchName}</dd>
        </div>
        <div>
          <dt>CONTROL</dt>
          <dd>{FILE.control}</dd>
        </div>
      </dl>
    </>
  );
}

function OrderRow({ id, n }: { id: DirectiveId; n: number }) {
  const price = previewDirective(id, PRESETS.canon);
  return (
    <div className="flex flex-col gap-0.5 border-t border-border/40 py-1">
      <div className="flex items-baseline gap-2">
        <span className="font-data text-xs text-muted-foreground">{n}</span>
        <b className="text-sm">{price.label}</b>
        <span className="hud-meta hud-meta-sub ml-auto">{price.permanent ? "HOLD" : "PRESS"}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {price.effect} · {price.cost} · {price.forecast}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- shell */

function ShellA() {
  return (
    <div className="flex flex-col gap-2 border border-border/60 p-2">
      <Mast />
      <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 border-t border-border/40 pt-2">
        <MapStamp />
        <div className="flex min-w-0 flex-col gap-2">
          <Instruments />
          <ReadLine />
        </div>
      </div>
      <p className="q-lines border-t border-border/40 text-xs">
        Queue <b>5</b> on file · oldest <b>21H</b> · Promises <b>3</b> · next <b>D037</b> · Archive{" "}
        <b>61</b> filed
      </p>
      <div className="q-wire border-t border-border/40">
        <WireRows limit={2} />
      </div>
      <p className="hud-meta hud-meta-sub border-t border-border/40 pt-1">
        DOCK · NO FILE OPEN · THE WATCH INSTRUMENT
      </p>
      <KeysLine />
    </div>
  );
}

function ShellB() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 border border-border/60 p-2">
        <p className="hud-meta hud-meta-sub">NO FILE OPEN · THE WATCH FLOOR</p>
        <Mast />
        <MapStamp wide />
        <Instruments />
        <ReadLine />
        <div className="q-wire border-t border-border/40">
          <WireRows limit={1} />
        </div>
        <KeysLine />
      </div>
      <div className="flex flex-col gap-2 border border-border/60 p-2">
        <p className="hud-meta hud-meta-sub">FILE OPEN · THE DESK</p>
        <div className="grid gap-2 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_minmax(0,0.8fr)]">
          <ol className="op-queue min-w-0 border-r border-border/40 pr-1">
            <QueueRow row={QUEUE[0]} current />
            <QueueRow row={QUEUE[1]} />
          </ol>
          <div className="op-sheet min-w-0">
            <FileHead />
          </div>
          <div className="flex min-w-0 flex-col gap-2 border-l border-border/40 pl-2">
            <Instruments />
            <ReadLine />
          </div>
        </div>
        <KeysLine />
      </div>
    </div>
  );
}

function ShellC() {
  return (
    <div className="flex flex-col gap-2 border border-border/60 p-2">
      <Mast />
      <div className="grid gap-2 border-t border-border/40 pt-2 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.6fr)_minmax(0,0.9fr)]">
        <div className="flex min-w-0 flex-col gap-1 border-r border-border/40 pr-2">
          <p className="hud-meta hud-meta-sub">SESSION TAPE · D037</p>
          <WireRows limit={3} />
        </div>
        <div className="op-sheet min-w-0">
          <FileHead />
          <Prose text={FILE.body.split("\n\n")[0]} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 border-l border-border/40 pl-2">
          <Instruments />
          <ReadLine />
        </div>
      </div>
      <KeysLine />
    </div>
  );
}

/* ------------------------------------------------------------------- queue */

const TABS = ["ALL", "ALERTS", "ORDERS", "RETURNS"] as const;

const COUNT: Record<(typeof TABS)[number], number> = {
  ALL: QUEUE.length,
  ALERTS: QUEUE.filter((row) => row.severity !== "info").length,
  ORDERS: QUEUE.filter((row) => row.orders).length,
  RETURNS: QUEUE.filter((row) => row.due).length,
};

function QueueA() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("ALL");
  const [open, setOpen] = useState(QUEUE[0].key);
  const panelId = "queue-a-panel";
  const rows =
    tab === "ALL"
      ? QUEUE
      : tab === "ALERTS"
        ? QUEUE.filter((row) => row.severity !== "info")
        : tab === "ORDERS"
          ? QUEUE.filter((row) => row.orders)
          : QUEUE.filter((row) => row.due);
  const onKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = TABS.indexOf(tab);
    const next = TABS[(index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    setTab(next);
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>("[role=tab]")
      [TABS.indexOf(next)]?.focus();
  };
  return (
    <>
      <p className="q-kicker">QUEUE · 04 ON FILE · ONE OPEN AT A TIME</p>
      <div className="op-qfilter">
        <span
          role="tablist"
          aria-label="Queue filters"
          className="flex gap-[10px]"
          onKeyDown={onKeyDown}
        >
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`queue-tab-${name}`}
              aria-controls={panelId}
              aria-selected={tab === name}
              tabIndex={tab === name ? 0 : -1}
              className={tab === name ? "on" : undefined}
              onClick={() => setTab(name)}
            >
              {name} {pad2(COUNT[name])}
            </button>
          ))}
        </span>
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`queue-tab-${tab}`}>
        <ol className="op-queue">
          {rows.map((row) => (
            <QueueRow
              key={row.key}
              row={row}
              current={open === row.key}
              onOpen={() => setOpen(row.key)}
            />
          ))}
        </ol>
      </div>
    </>
  );
}

function QueueB() {
  const lanes = [
    { label: "DECIDE", rows: QUEUE.filter((row) => row.orders) },
    { label: "READ", rows: QUEUE.filter((row) => !row.orders && !row.due) },
    { label: "RETURNS", rows: QUEUE.filter((row) => row.due) },
  ];
  return (
    <div className="flex flex-col gap-2">
      {lanes.map((lane) => (
        <div key={lane.label} className="flex flex-col gap-1 border-t border-border/40 pt-1">
          <p className="hud-meta hud-meta-sub">
            {lane.label} · {pad2(lane.rows.length)}
          </p>
          <ol className="op-queue">
            {lane.rows.map((row) => (
              <QueueRow key={row.key} row={row} />
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function QueueC() {
  const patches = [...new Set(QUEUE.map((row) => row.patch))];
  return (
    <div className="flex flex-col gap-2">
      {patches.map((patch) => {
        const rows = QUEUE.filter((row) => row.patch === patch);
        return (
          <div key={patch} className="flex flex-col gap-1 border-t border-border/40 pt-1">
            <p className="hud-meta hud-meta-sub">
              {patch === "SHD" ? "SHD" : patchCode(`US-NY-NYC-${patch}`)} · {pad2(rows.length)}{" "}
              FILED
            </p>
            <ol className="op-queue">
              {rows.map((row) => (
                <QueueRow key={row.key} row={row} />
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------- file */

function FileA() {
  return (
    <div className="op-sheet">
      <FileHead />
      <div className="op-sh-body">
        <Prose text={FILE.body} />
      </div>
      <div className="op-sh-stats">
        {FILE.stats.map((stat) => (
          <div className="op-sh-stat" key={stat.label}>
            <div className="k">{stat.label}</div>
            <div className="v">{stat.value}</div>
          </div>
        ))}
      </div>
      <blockquote className="op-sh-lore">
        {FILE.lore}
        <span className="attr">ASSESSMENT {"//"} City Emergency DESK</span>
      </blockquote>
      <div className="op-sh-sect">
        Orders requested <span>3 OPTIONS · 1 HOLD</span>
      </div>
      <div className="op-annex">
        {MORGUE_ORDERS.map((id, index) => (
          <OrderRow key={id} id={id} n={index + 1} />
        ))}
      </div>
      <p className="op-sh-class">
        FOUO {"//"} City Emergency EYES · {FILE.control}
        <span className="op-sh-end">END OF FILE</span>
      </p>
    </div>
  );
}

function FileB() {
  return (
    <div className="op-sheet">
      <FileHead />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.7fr)_minmax(0,0.9fr)]">
        <div className="op-sh-body">
          <Prose text={FILE.body} />
        </div>
        <aside className="flex min-w-0 flex-col gap-2 border-l border-border/40 pl-3">
          {FILE.stats.map((stat) => (
            <div className="op-sh-stat" key={stat.label}>
              <div className="k">{stat.label}</div>
              <div className="v">{stat.value}</div>
            </div>
          ))}
          <blockquote className="op-sh-lore">
            {FILE.lore}
            <span className="attr">City Emergency DESK</span>
          </blockquote>
        </aside>
      </div>
      <div className="op-sh-sect">
        Orders requested <span>3 OPTIONS · 1 HOLD</span>
      </div>
      <div className="op-annex">
        {MORGUE_ORDERS.map((id, index) => (
          <OrderRow key={id} id={id} n={index + 1} />
        ))}
      </div>
    </div>
  );
}

function FileC() {
  return (
    <div className="op-sheet">
      <FileHead />
      <p className="hud-title text-base">
        Thirteen bodies are in the book and not on the board. Count them before you publish.
      </p>
      <div className="op-sh-stats">
        {FILE.stats.map((stat) => (
          <div className="op-sh-stat" key={stat.label}>
            <div className="k">{stat.label}</div>
            <div className="v">{stat.value}</div>
          </div>
        ))}
      </div>
      <div className="op-annex">
        {MORGUE_ORDERS.map((id, index) => (
          <OrderRow key={id} id={id} n={index + 1} />
        ))}
      </div>
      <details className="border-t border-border/40 pt-2">
        <summary className="hud-meta hud-meta-sub cursor-pointer">READ THE FILE</summary>
        <div className="op-sh-body">
          <Prose text={FILE.body} />
        </div>
      </details>
    </div>
  );
}

/* -------------------------------------------------------------- instruments */

type Read = (typeof READS)[number];

function Band({ label, reads }: { label: string; reads: readonly Read[] }) {
  return (
    <span className="flex flex-wrap items-end gap-x-5 gap-y-1">
      <span className="q-inst-band self-center">{label}</span>
      {reads.map((read) => (
        <span className="q-inst" key={read.id}>
          <ResourceGlyph concept={read.concept} />
          <span className="q-inst-k">{read.label}</span>
          <b className="q-inst-v">{read.value}</b>
        </span>
      ))}
    </span>
  );
}

function InstsBanded() {
  return (
    <div className="q-instruments">
      <Band label="OUTBREAK" reads={READS.slice(0, 4)} />
      <span className="q-inst-band self-center" aria-hidden="true">
        ·
      </span>
      <Band label="LEGITIMACY" reads={READS.slice(4)} />
    </div>
  );
}

function InstsHeadline() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span className="flex items-baseline gap-2">
          <span className="hud-meta">Rt</span>
          <b className="hud-primary font-data text-2xl tabular-nums">2.14</b>
        </span>
        <span className="flex items-baseline gap-2">
          <span className="hud-meta">WARD LOAD</span>
          <b className="hud-primary font-data text-2xl tabular-nums">63%</b>
        </span>
      </div>
      <div className="q-instruments">
        {READS.filter((read) => read.id !== "rt" && read.id !== "beds").map((read) => (
          <span className="q-inst" key={read.id}>
            <span className="q-inst-k">{read.label}</span>
            <b className="q-inst-v">{read.value}</b>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="hud-meta hud-meta-sub w-20">STRAIN</span>
        <SegmentedMeter value={0.34} tone="warning" className="max-w-40 flex-1" />
        <span className="hud-value font-data text-xs">34 / 100</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- board */

export function DeskConcepts() {
  return (
    <>
      <Surface
        id="shell"
        n="01"
        title="The desk shell"
        decides="How the working day is framed: what leads when no file is open, what stays in place when one is, and where the clock and the keys live."
      >
        <Concept
          id="shell-a"
          label="CONCEPT A"
          name="The document"
          status="keep"
          wins="One continuous document; phone-native; zero new cost; the mast and keys already speak the City Emergency language."
          loses="The empty state has no drama: a small map and a watch page. No edge roles, so the eye has no fixed path."
          verdict="Stays as the base shell. It is the identity and the only concept proven at 320px."
        >
          <ShellA />
        </Concept>
        <Concept
          id="shell-b"
          label="CONCEPT B"
          name="The watch floor"
          status="park"
          wins="The opening becomes the map, as the fiction promises; with a file open the desk snaps to the skill's edge grammar (queue left, file centre, instruments right)."
          loses="A state-dependent layout is two layouts to test; the map hero at 320 eats the dock. Real cost: a restructure of PeriodShell and every width gate."
          verdict="Parked as a product call. If taken: B for the no-file state at board width only, A everywhere else."
        >
          <ShellB />
        </Concept>
        <Concept
          id="shell-c"
          label="CONCEPT C"
          name="The tape"
          status="drop"
          wide
          wins="At 1280 the scan path is excellent: today's tape on the left, the file in the middle, the numbers on the right - every region has an edge and a job."
          loses="On a phone the three rails collapse into a scroll and the order bank loses its bottom anchor. It also duplicates the wire (tape left, wire bottom)."
          verdict="Dropped for now. The wide-desktop idea is good; it needs the wire and tape merged first, which is a bigger content change than a layout."
        >
          <ShellC />
        </Concept>
      </Surface>

      <Surface
        id="queue"
        n="02"
        title="The queue"
        decides="How the desk answers 'what is on me now?' when several files are open: one filtered stack, triage lanes, or a place-ordered tray."
      >
        <ConceptRow>
          <Concept
            id="queue-a"
            label="CONCEPT A"
            name="The stack"
            status="keep"
            wins="Familiar, already tested (ALL / ALERTS / ORDERS / RETURNS), works at 320, and the patch toggle stacks on it."
            loses="It does not say what needs a decision first: the decision files and the reads share one list until the player filters."
            verdict="Keep as the queue's base. The filter row is the cheapest triage that exists."
          >
            <QueueA />
          </Concept>
          <Concept
            id="queue-b"
            label="CONCEPT B"
            name="The triage lanes"
            status="park"
            wins="The workload is legible at a glance: DECIDE, READ, RETURNS, each with its count. The decision files can never hide under a read."
            loses="Lanes take vertical space and fix an order the player did not choose; a file that is both an alert and an order needs a rule."
            verdict="Parked. The real insight is that decisions should sort first - a one-line sort change could take it without the lanes."
          >
            <QueueB />
          </Concept>
        </ConceptRow>
        <Concept
          id="queue-c"
          label="CONCEPT C"
          name="The patch tray"
          status="park"
          wide
          wins="Place is the desk's mental model: every file sits under its borough, with a count, so the map selection and the queue agree by construction."
          loses="Most files are City Emergency-wide in the late game; the tray fragments a queue that is really one pile. The patch filter already does this on demand."
          verdict="Parked. It is the same information as the map's patch filter, permanently on instead of on request."
        >
          <QueueC />
        </Concept>
      </Surface>

      <Surface
        id="file"
        n="03"
        title="The file sheet"
        decides="The anatomy of the one open document: where the evidence, the numbers and the orders sit relative to each other at board width and on a phone."
      >
        <ConceptRow>
          <Concept
            id="file-a"
            label="CONCEPT A"
            name="The sheet"
            status="keep"
            wins="A document, not a form: severity head, identity, fields, body, stats, assessment, orders at the foot. Reads top to bottom at any width."
            loses="At 1280 it is one long column: the order price is a screen away from the evidence that justifies it."
            verdict="Keep for the phone and as the reading default."
          >
            <FileA />
          </Concept>
          <Concept
            id="file-b"
            label="CONCEPT B"
            name="The margin"
            status="park"
            wins="The analyst's margin: evidence at a readable measure, the numbers and assessment beside it, orders still at the foot. The scan path shortens."
            loses="At 320 the margin must fold back under the body, so it is two layouts and a CSS contract. The stats column also competes with the body for the eye."
            verdict="Parked as a product call. Worth doing at board width only, with the margin folding under the body below 860."
          >
            <FileB />
          </Concept>
        </ConceptRow>
        <Concept
          id="file-c"
          label="CONCEPT C"
          name="The brief"
          status="drop"
          wide
          wins="Tempo: the ask and the price are first, so a busy day can be cleared without reading every page."
          loses="It turns the game's core verb (reading) into an optional detail. The body is the evidence for the order; hiding it is how a desk signs blind."
          verdict="Dropped. The informed-decision rule says the player reads before the press; a collapsible body works against it."
        >
          <FileC />
        </Concept>
      </Surface>

      <Surface
        id="instruments"
        n="04"
        title="The instruments"
        decides="Six live numbers, one line. Do they stay equal readings, group by what moves them, or split into headline and detail?"
      >
        <Concept
          id="instruments-a"
          label="CONCEPT A"
          name="Six readings"
          status="keep"
          wins="Compact, one line at 1280, every number equally available, ghosts already fit in the same cell."
          loses="No hierarchy: Rt and strain read at the same weight, though one is the epidemic and the other is the price of the orders."
          verdict="Keep as the baseline."
        >
          <div className="flex flex-col gap-3">
            <Instruments />
            <p className="hud-meta hud-meta-sub">
              WITH AN ORDER SELECTED · THE SAME CELLS CARRY ITS GHOST
            </p>
            <Instruments ghost />
          </div>
        </Concept>
        <Concept
          id="instruments-b"
          label="CONCEPT B"
          name="Two bands"
          status="adopt"
          wins="The line says what moves each number: OUTBREAK for the epidemic, LEGITIMACY for what the orders cost. One separator, no new values, no new width below the desk breakpoint."
          loses="Two extra labels at 320 would wrap; the fix is to hide the labels under 860 and keep the readings."
          verdict="Adopted: the labels only, hidden below the desk breakpoint. The instrument's numbers do not change."
        >
          <InstsBanded />
        </Concept>
        <Concept
          id="instruments-c"
          label="CONCEPT C"
          name="Headline and detail"
          status="drop"
          wide
          wins="Rt and ward load are the two numbers that drive containment, so giving them the headline size is honest about priority."
          loses="It buries deaths and trust, and it duplicates what the condition line already says. Two sizes of number on one board is a second hierarchy to learn."
          verdict="Dropped. B gets the grouping without losing a reading; C makes four of six numbers second class."
        >
          <InstsHeadline />
        </Concept>
      </Surface>
    </>
  );
}
