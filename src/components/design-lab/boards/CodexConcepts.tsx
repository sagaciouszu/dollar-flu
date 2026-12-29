import { geoMercator, geoPath } from "d3-geo";
import { useMemo, useState } from "react";
import { TabStrip } from "@/components/shd/kit";
import { ArchiveCard } from "@/components/shd/kit/ArchiveCard";
import { SHDMark } from "@/components/shd/marks";
import { nycBoroughFeatures } from "@/data/geo";
import { advanceDarkZone, darkZoneReading, initialDarkZone } from "@/lib/dark-zone";
import { cn } from "@/lib/utils";
import { type ArchiveEntry, CHAPTERS } from "@/sim/model/archive";
import { ARCHIVE_TOTAL, DARK_ZONE_ENTRIES } from "../fixtures";
import { Concept, ConceptRow, Surface } from "../lab";

/* --------------------------------------------------------------- archive */

const ENTRIES: ArchiveEntry[] = [
  {
    id: "BNK-ANL-014",
    chapter: "01-bank-notes",
    title: "The note nobody would take",
    body: "A teller in the Flatiron branch refused three bills in one shift. The notes were not counterfeit by any test the bank had. The desk has no test that says a thing is clean because it looks clean. Filed for the record, not for the answer.",
    register: "analyst",
    provenance: "canon",
    sources: ["DOHMH intake log, week 1"],
    subject: { kind: "strain", id: "green-poison" },
    unlocks: { eventIds: ["bank-floor"] },
    related: ["BNK-DOC-002"],
  },
  {
    id: "DRK-DOC-031",
    chapter: "03-dark-zone",
    title: "Checkpoint ledger, gate 4",
    body: "Supplies in: six crates. Supplies out: four. The difference is written off as spillage, in the same hand that signs for the crates. The gate log says the gate was sealed all week. The travel column says otherwise.",
    register: "human",
    provenance: "inference",
    sources: [],
    subject: { kind: "place", id: "dark-zone" },
    unlocks: { measureKinds: ["darkZone"] },
    related: ["DRK-ANL-032"],
  },
  {
    id: "COL-ANL-008",
    chapter: "04-collapse",
    title: "The count that stopped",
    body: "Death reporting lags the morgue by two days and the morgue lags the wards by one. The desk keeps the last number it can defend and marks the rest as unknown. A number that is wrong is worse than a number that is late.",
    register: "isac",
    provenance: "canon",
    sources: ["City Emergency telemetry, period 6"],
    subject: { kind: "agency", id: "shd" },
    unlocks: {},
  },
];

const ACTIVATED = new Set(["BNK-ANL-014", "DRK-DOC-031"]);

function ArchiveA() {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = ENTRIES.filter((entry) =>
    `${entry.id} ${entry.title} ${entry.body}`.toLowerCase().includes(needle),
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="q-kicker">
        ARCHIVE · {shown.length} OF {ENTRIES.length} SHOWN · {ARCHIVE_TOTAL} IN THE CODEX
      </p>
      <label className="flex items-center gap-2 border border-border/60 px-2 py-1">
        <SHDMark name="archive" size={12} />
        <span className="sr-only">Search the archive</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="SEARCH ID, TITLE, BODY"
          className="w-full bg-transparent font-data text-xs uppercase tracking-widest outline-none"
        />
      </label>
      {CHAPTERS.map((chapter) => {
        const entries = shown.filter((entry) => entry.chapter === chapter.id);
        if (entries.length === 0) return null;
        return (
          <section key={chapter.id} className="flex flex-col gap-2 border-t border-border/40 pt-2">
            <p className="hud-meta hud-meta-sub">
              CHAPTER {chapter.order} · {chapter.title.toUpperCase()} · {entries.length}
            </p>
            {entries.map((entry) => (
              <ArchiveCard key={entry.id} entry={entry} activated={ACTIVATED} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function ArchiveB() {
  const [selected, setSelected] = useState("01-bank-notes");
  const opened = CHAPTERS.filter((chapter) =>
    ENTRIES.some((entry) => entry.chapter === chapter.id),
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="q-kicker">
        CODEX · {opened.length} OF {CHAPTERS.length} CHAPTERS OPENED · {ENTRIES.length} ENTRIES
      </p>
      <ol className="flex list-none flex-col">
        {CHAPTERS.map((chapter) => {
          const count = ENTRIES.filter((entry) => entry.chapter === chapter.id).length;
          const sealed = count === 0;
          return (
            <li key={chapter.id}>
              <button
                type="button"
                disabled={sealed}
                aria-pressed={selected === chapter.id}
                onClick={() => setSelected(chapter.id)}
                className={cn(
                  "flex w-full items-baseline justify-between gap-2 border-b border-border/40 py-1 text-left text-xs",
                  sealed ? "text-muted-foreground/60" : "hover:text-foreground",
                  selected === chapter.id && "text-primary",
                )}
              >
                <span className="flex items-baseline gap-2">
                  <SHDMark name="archive" size={12} className="self-center" />
                  {chapter.title}
                </span>
                <span className="hud-meta hud-meta-sub tabular-nums">
                  {sealed ? "SEALED" : `${count} FILED`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-col gap-2 pt-1">
        {ENTRIES.filter((entry) => entry.chapter === selected).map((entry) => (
          <ArchiveCard key={entry.id} entry={entry} activated={ACTIVATED} />
        ))}
      </div>
    </div>
  );
}

function ArchiveC() {
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <ArchiveCard entry={ENTRIES[0]} activated={ACTIVATED} />
      <aside className="flex min-w-0 flex-col gap-2 border-l border-border/40 pl-3">
        <p className="hud-meta hud-meta-sub">PROVENANCE · CANON</p>
        <p className="hud-meta hud-meta-sub">SUBJECT · STRAIN · GREEN-POISON</p>
        <p className="hud-meta hud-meta-sub">RELATED · BNK-DOC-002</p>
        <label className="flex flex-col gap-1">
          <span className="hud-meta hud-meta-sub">YOUR NOTE</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            className="w-full resize-none border border-border/60 bg-transparent p-2 font-data text-xs outline-none focus-visible:border-primary"
            placeholder="What did you conclude?"
          />
        </label>
        <button
          type="button"
          className="min-h-6 self-start border border-border px-2 py-1 font-data text-xs uppercase tracking-widest hover:border-primary"
          onClick={() => setSaved(note.trim() || null)}
        >
          Save note
        </button>
        {saved && <p className="text-xs text-muted-foreground">Saved for this entry: {saved}</p>}
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------- briefing */

const BRIEF_TABS = [
  { id: "post", label: "Post" },
  { id: "work", label: "Work" },
  { id: "pressures", label: "Pressures" },
  { id: "objectives", label: "Objectives" },
  { id: "clock", label: "Clock" },
  { id: "ends", label: "Ends" },
  { id: "stays", label: "Stays" },
];

const BRIEF_COPY: Record<string, { title: string; body: string }> = {
  post: {
    title: "Your post",
    body: "You're the analyst on the outbreak desk. You don't treat anyone and you don't drive anything. You read what the day sends, and you tell the agency what to do next.",
  },
  work: {
    title: "The work",
    body: "Read, weigh, decide, watch, remember. An order shows what it buys, what it costs, how long it takes and what it does to Rt. If you can't say all four out loud, don't give it.",
  },
  pressures: {
    title: "The four pressures",
    body: "Beds, trust, strain, cash. Full beds kill. Trust is spent by enforcement and restored by reassurance. Strain is the street's ledger. Cash is never a separate crisis.",
  },
  objectives: {
    title: "Your objectives",
    body: "Public safety: hold the wards and the calm. Stop the spread: Rt down, active share down.",
  },
  clock: {
    title: "The clock",
    body: "A day passes for every order or hold. Space moves the day on while a decision is open, and stops or starts the clock when none is.",
  },
  ends: {
    title: "The shift ends",
    body: "Contained: fourteen clear days. Protected: enough immune. Horizon: day 365. Collapse: the ladder fails.",
  },
  stays: {
    title: "What stays",
    body: "Decisions can't be undone. Measures can be lifted at the price of what they protected. Some orders never lift. History gets filed by whoever survives it.",
  },
};

function BriefingA() {
  return (
    <div className="flex flex-col gap-3">
      {[
        { title: "Your post", body: BRIEF_COPY.post.body },
        { title: "The work", body: BRIEF_COPY.work.body },
        { title: "The four pressures", body: BRIEF_COPY.pressures.body },
      ].map((section) => (
        <section key={section.title} className="flex flex-col gap-1">
          <h4 className="hud-meta text-foreground">{section.title}</h4>
          <p className="text-sm text-muted-foreground">{section.body}</p>
        </section>
      ))}
      <p className="hud-meta hud-meta-sub">…AND FOUR MORE SECTIONS BEFORE THE FIRST MOVE</p>
    </div>
  );
}

function BriefingB() {
  return (
    <div className="flex flex-col gap-2">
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
      <p className="hud-meta hud-meta-sub">
        ONE NOTE AT A TIME · DISMISSED FOR GOOD · THE BRIEFING STAYS AS REFERENCE
      </p>
    </div>
  );
}

function BriefingC() {
  const [tab, setTab] = useState("post");
  const copy = BRIEF_COPY[tab];
  return (
    <div className="flex flex-col gap-2 border border-border/60 p-2">
      <div className="flex items-baseline gap-2">
        <SHDMark name="briefing" className="self-center text-primary" />
        <span className="hud-title text-sm font-semibold">FIELD BRIEFING</span>
        <span className="hud-meta hud-meta-sub ml-auto">RE-OPEN ANY TIME</span>
      </div>
      <TabStrip
        tabs={BRIEF_TABS}
        value={tab}
        onValueChange={setTab}
        trailing={
          <span className="hud-meta hud-meta-sub">
            {BRIEF_TABS.findIndex((entry) => entry.id === tab) + 1} OF {BRIEF_TABS.length}
          </span>
        }
      >
        <div className="flex flex-col gap-1 pt-2">
          <h4 className="hud-meta text-foreground">{copy.title}</h4>
          <p className="text-sm text-muted-foreground">{copy.body}</p>
        </div>
      </TabStrip>
      <p className="hud-meta hud-meta-sub">FIRST WEEK · READ ONE · WEIGH ONE · WATCH ONE RETURN</p>
    </div>
  );
}

/* -------------------------------------------------------------- dark zone */

const SEEDED_ZONE = (() => {
  let seeded = initialDarkZone();
  for (let day = 0; day < 8; day++) {
    seeded = advanceDarkZone(seeded, { activeInside: 30_000 });
  }
  return seeded;
})();

function GatePanel() {
  const [state, setState] = useState(SEEDED_ZONE);
  const reading = darkZoneReading(state);
  type OrderInput = Omit<Parameters<typeof advanceDarkZone>[1], "activeInside">;
  const order = (input: OrderInput) =>
    setState((current) => advanceDarkZone(current, { ...input, activeInside: 30_000 }));
  return (
    <div className="flex flex-col gap-2 border border-border p-2">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1.5 hud-value font-data text-xs">
          <SHDMark name="zone" size={12} className="text-primary" />
          {reading.line}
        </span>
        <span className="hud-meta hud-meta-sub">
          TRAVEL LEAK {(reading.travelLeak * 100).toFixed(0)}%
        </span>
        <span className="hud-meta hud-meta-sub">RUNG {reading.rung.toUpperCase()}</span>
        {state.stabilised && <span className="hud-meta hud-meta-sub text-success">STABILISED</span>}
        {state.lost && <span className="hud-meta hud-meta-sub text-destructive">ZONE LOST</span>}
      </div>
      <div className="flex flex-wrap gap-1">
        {(
          [
            ["Advance a day", {}],
            ["Send supplies", { sendSupplies: true }],
            ["Set supply gate", { gate: "supply" }],
            ["Pull people out", { extract: true }],
          ] as Array<[string, OrderInput]>
        ).map(([label, input]) => (
          <button
            key={label}
            type="button"
            className="min-h-6 border border-border px-2 py-1 font-data text-xs uppercase tracking-widest hover:border-primary"
            onClick={() => order(input)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="min-h-6 border border-primary px-2 py-1 font-data text-xs uppercase tracking-widest text-primary"
          onClick={() => order({ gate: state.gate === "supply" ? "sealed" : "supply" })}
        >
          {state.gate === "supply" ? "Seal the gate" : "Supply gate"}
        </button>
      </div>
    </div>
  );
}

function DarkZoneB() {
  return (
    <div className="flex flex-col gap-2 border border-border/60 p-2">
      <p className="hud-meta hud-meta-sub">THE NAMED CORDON</p>
      <p className="text-sm">
        One permanent order. Contact halves inside the line, travel nearly stops, strain accrues
        daily, and it cannot be lifted.
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 font-data text-xs text-muted-foreground">
        <span>ARCHIVE WEIGHT · {DARK_ZONE_ENTRIES} ENTRIES</span>
        <span>MECHANICS · ONE CONTACT MODIFIER</span>
        <span>DECISIONS · NONE INSIDE</span>
      </div>
      <p className="hud-meta hud-meta-sub">
        SCOPE-DOWN OPTION · STOP GROWING THE ARCHIVE, ACCEPT THE LABEL
      </p>
    </div>
  );
}

function ZoneInset() {
  const shapes = useMemo(() => {
    const features = nycBoroughFeatures();
    const projection = geoMercator().fitSize([320, 240], features);
    const path = geoPath(projection);
    return features.features.map((feature) => ({
      code: String(feature.id ?? ""),
      d: path(feature) ?? "",
      centroid: path.centroid(feature) as [number, number],
    }));
  }, []);
  const manhattan = shapes.find((shape) => shape.code === "MN");
  const [cx, cy] = manhattan?.centroid ?? [160, 120];
  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox="0 0 320 240"
        className="w-full max-w-md"
        role="img"
        aria-label="Dark Zone inset on the Manhattan plate"
      >
        {shapes.map((shape) => (
          <path
            key={shape.code}
            d={shape.d}
            className={cn("q-boro", shape.code === "MN" && "on")}
            strokeWidth={0.8}
          />
        ))}
        <rect
          x={cx - 34}
          y={cy - 44}
          width={68}
          height={88}
          fill="none"
          stroke="var(--op-amber)"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
        <rect
          x={cx - 5}
          y={cy - 38}
          width={10}
          height={8}
          fill="var(--background)"
          stroke="var(--op-amber)"
        />
        <rect
          x={cx - 5}
          y={cy + 30}
          width={10}
          height={8}
          fill="var(--background)"
          stroke="var(--op-amber)"
        />
      </svg>
      <dl className="grid max-w-md grid-cols-2 gap-x-4 gap-y-0.5 font-data text-xs uppercase tracking-widest">
        {(
          [
            ["The line", "Manhattan cordon"],
            ["Contamination", String(Math.round(darkZoneReading(SEEDED_ZONE).contamination))],
            ["Supplies", darkZoneReading(SEEDED_ZONE).supplies.toFixed(1)],
            ["Gate", SEEDED_ZONE.gate],
          ] as Array<[string, string]>
        ).map(([term, value]) => (
          <div key={term} className="flex justify-between gap-2 border-b border-border/40 py-0.5">
            <dt className="text-muted-foreground">{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="hud-meta hud-meta-sub">
        ONE INSET · THE CORDON, THE GATE AND THE BOOKS ON THE MAP THAT ALREADY DRAWS THE PATCH
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ board */

export function CodexConcepts() {
  return (
    <>
      <Surface
        id="archive"
        n="09"
        title="The archive"
        decides="How the codex is entered and what it remembers: a grouped index, a shelf of chapters, or a reader with a margin."
      >
        <ConceptRow>
          <Concept
            id="archive-a"
            label="CONCEPT A"
            name="The index"
            status="keep"
            wins="The entry itself is the page: register, title, body in its own voice, subject, related ids, sources. Grouped by chapter, searchable, and it never spoils a sealed entry."
            loses="The codex as a whole is invisible: you see the entries that exist, not the six chapters or what is still sealed."
            verdict="Keep as the reader's base."
          >
            <ArchiveA />
          </Concept>
          <Concept
            id="archive-b"
            label="CONCEPT B"
            name="The shelf"
            status="park"
            wins="Six chapters with counts, sealed rows dimmed but present, and the selected chapter's entries under it. The codex becomes a thing with a shape you can finish."
            loses="Naming sealed chapters reveals the arc's shape; the counts line already gives the totals without it. Two levels (shelf, then entry) where the index has one."
            verdict="Parked with the naming decision: the shelf is worth it only if sealed chapters may be named, or if they read CHAPTER N · SEALED."
          >
            <ArchiveB />
          </Concept>
        </ConceptRow>
        <Concept
          id="archive-c"
          label="CONCEPT C"
          name="The reader's margin"
          status="park"
          wide
          wins="The archive stops being read-only: provenance, subject and related ids sit in a margin, and the player can leave a note on an entry. It is the only concept that keeps the player's own reading, in a game about analysis."
          loses="A note needs storage (versioned, corrupt-safe), a way to find it again, and a decision about whether notes persist across runs. The margin costs width at board size and folds on a phone."
          verdict="Parked as a product call. If taken: notes in the existing archive localStorage, margin folding under the entry below 860."
        >
          <ArchiveC />
        </Concept>
      </Surface>

      <Surface
        id="briefing"
        n="10"
        title="The briefing"
        decides="How the game teaches: the wall of sections, slips at the moment of need, or a tabbed field manual."
      >
        <ConceptRow>
          <Concept
            id="briefing-a"
            label="CONCEPT A"
            name="The wall"
            status="keep"
            wins="Everything is on the page, in the voice, in order. A player who reads it once knows the whole game."
            loses="Seven sections before the first move; the player cannot tell which line matters now. The study's opening complaint."
            verdict="Keep as the reference behind the slips, not as the first read."
          >
            <BriefingA />
          </Concept>
          <Concept
            id="briefing-b"
            label="CONCEPT B"
            name="The slips"
            status="adopt"
            wins="One note at a time, pinned to the instrument it explains, dismissed for good. The stepped overlay lost this A/B earlier: teaching at the moment of need beats teaching before it."
            loses="A player who skips a slip never sees it again (dismissed for good); the briefing must stay complete for that case."
            verdict="Adopted and already in the game. The briefing remains the complete reference."
          >
            <BriefingB />
          </Concept>
        </ConceptRow>
        <Concept
          id="briefing-c"
          label="CONCEPT C"
          name="The field manual"
          status="park"
          wide
          wins="The same seven sections as tabs: a re-opened briefing answers one question without a scroll. It is the only concept built for the second visit, which is most visits."
          loses="A first-time reader does not know which tab holds what; tabs hide the length that is the honest warning. It is also more UI for the least-used surface."
          verdict="Parked. If taken: tabs for re-open, the full wall for the first read."
        >
          <BriefingC />
        </Concept>
      </Surface>

      <Surface
        id="dark-zone"
        n="11"
        title="The Dark Zone"
        decides="Is the zone a system, a set piece, or a place on the map: how its books, its gate and its weight are shown."
      >
        <ConceptRow>
          <Concept
            id="dark-a"
            label="CONCEPT A"
            name="The gate books"
            status="adopt"
            wins="The zone has an interior: contamination rises with the cases inside, supplies push it down, the gate is sealed or supply-only and never opens for passage, and the zone can be lost or stabilised. Orders move real books."
            loses="A second failure state to watch, and the books are another readout on an already dense strip."
            verdict="Adopted and wired: the model, the orders, the strip line and the two end-state events all ship."
          >
            <GatePanel />
          </Concept>
          <Concept
            id="dark-b"
            label="CONCEPT B"
            name="The named cordon"
            status="keep"
            wins="One order, one effect, perfectly predictable; 60 archive entries already give it weight."
            loses="It is a lockdown with a name. The synthesis says the borrowable parts are the gate, the extraction and the rogue status, and none are here."
            verdict="Kept only as the fallback reading: what the zone is if the books are ever removed."
          >
            <DarkZoneB />
          </Concept>
        </ConceptRow>
        <Concept
          id="dark-c"
          label="CONCEPT C"
          name="The inset"
          status="park"
          wide
          wins="The books become place, not numbers: the cordon drawn on the plate that already exists, the gate as a mark, contamination as a readout beside the line. It is the City Emergency way to say jurisdiction."
          loses="The map is a stamp at several widths; an inset needs its own space and a zoom rule. It is a map project, not a panel change."
          verdict="Parked as a map project. The strip line and the panel stay the current readout."
        >
          <ZoneInset />
        </Concept>
      </Surface>
    </>
  );
}
