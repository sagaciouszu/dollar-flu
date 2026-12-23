import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo, useState } from "react";
import { type MarkName, SHDMark } from "@/components/shd/marks";
import { nycBoroughFeatures, usFeatures, worldFeatures } from "@/data/geo";
import { cn } from "@/lib/utils";
import { PROMISES, VERDICT, WIRE } from "../fixtures";
import { Concept, ConceptRow, Surface } from "../lab";
import { MapTiltConcepts } from "./MapTiltConcepts";

/* ------------------------------------------------------------------ pieces */

function ScopeFigure({
  features,
  label,
  highlight,
}: {
  features: FeatureCollection;
  label: string;
  highlight?: string;
}) {
  const { paths, dot } = useMemo(() => {
    const projection = geoMercator().fitSize([320, 180], features);
    const path = geoPath(projection);
    const paths = features.features.map((feature, index) => ({
      key: `${String(feature.id ?? "x")}-${index}`,
      id: String(feature.id ?? ""),
      d: path(feature) ?? "",
    }));
    const chosen =
      paths.find((entry) => entry.id === highlight) ??
      paths.reduce((a, b) => (b.d.length > a.d.length ? b : a));
    return { paths, dot: chosen?.id ?? null };
  }, [features, highlight]);
  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="hud-meta hud-meta-sub">{label}</figcaption>
      <svg viewBox="0 0 320 180" className="w-full" role="img" aria-label={label}>
        {paths.map((entry) => (
          <path
            key={entry.key}
            d={entry.d}
            className={cn(
              "stroke-border",
              entry.id === dot ? "fill-primary/10" : "fill-foreground/[0.03]",
            )}
            strokeWidth={0.6}
          />
        ))}
      </svg>
    </figure>
  );
}

const BORO: Record<string, string> = {
  MN: "Manhattan",
  BK: "Brooklyn",
  QN: "Queens",
  BX: "Bronx",
  SI: "Staten Island",
};

interface Lens {
  word: string;
  values: Record<string, number>;
  format: (value: number) => string;
}

const LENSES: Record<"cases" | "trust" | "orders", Lens> = {
  cases: {
    word: "ACTIVE CASES",
    values: { MN: 8640, BK: 5210, QN: 3120, BX: 2740, SI: 1132 },
    format: (value) => value.toLocaleString("en-US"),
  },
  trust: {
    word: "GOV TRUST",
    values: { MN: 22, BK: 31, QN: 35, BX: 24, SI: 41 },
    format: (value) => `${value}%`,
  },
  orders: {
    word: "OPEN ORDERS",
    values: { MN: 3, BK: 2, QN: 1, BX: 1, SI: 0 },
    format: (value) => String(value),
  },
};

const LAYERS = ["Boroughs", "Filed pins", "Orders", "Promises", "Dark zone"];

function LensPlate() {
  const [lens, setLens] = useState<"cases" | "trust" | "orders">("cases");
  const [layers, setLayers] = useState<ReadonlySet<string>>(new Set(["Boroughs", "Filed pins"]));
  const [selected, setSelected] = useState("MN");
  const shapes = useNycShapes();
  const active = LENSES[lens];
  const max = Math.max(...Object.values(active.values));
  const toggle = (layer: string) =>
    setLayers((current) => {
      const next = new Set(current);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex gap-1">
          <legend className="sr-only">Map lens</legend>
          {(Object.keys(LENSES) as Array<keyof typeof LENSES>).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={lens === id}
              onClick={() => setLens(id)}
              className={cn(
                "min-h-6 border px-2 py-0.5 font-data text-xs uppercase tracking-widest",
                lens === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="inline-flex items-center gap-1">
                <SHDMark
                  name={id === "cases" ? "patch" : id === "trust" ? "trust" : "order"}
                  size={12}
                />
                {id}
              </span>
            </button>
          ))}
        </fieldset>
        <span className="hud-meta hud-meta-sub ml-auto">
          {layers.size} OF {LAYERS.length} LAYERS ACTIVE
        </span>
        <button
          type="button"
          className="hud-meta hud-meta-sub underline underline-offset-2"
          onClick={() => setLayers(new Set(["Boroughs", "Filed pins"]))}
        >
          RESET
        </button>
      </div>
      <svg viewBox="0 0 320 240" className="w-full max-w-md">
        <title>New York borough plate, lens {active.word}</title>
        {shapes.map((shape) => {
          const value = active.values[shape.code] ?? 0;
          const share = max === 0 ? 0 : value / max;
          const on = selected === shape.code;
          return (
            // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
            <path
              key={shape.code}
              d={shape.d}
              className={cn("q-boro", on && "on")}
              style={
                !on && layers.has("Boroughs")
                  ? { fill: "var(--foreground)", fillOpacity: 0.03 + share * 0.32 }
                  : undefined
              }
              role="button"
              tabIndex={0}
              aria-label={`${BORO[shape.code] ?? shape.code}, ${active.format(value)}`}
              onClick={() => setSelected(shape.code)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelected(shape.code);
                }
              }}
            />
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-3">
        <span className="hud-meta hud-meta-sub">{active.word}</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0.05, 0.12, 0.2, 0.32].map((step) => (
            <span
              key={step}
              className="h-2 w-4 border border-border bg-foreground"
              style={{ opacity: step * 2 }}
            />
          ))}
        </span>
        <span className="hud-meta hud-meta-sub font-data">0 - {active.format(max)}</span>
        <span className="hud-meta hud-meta-sub ml-auto">
          {selected} · {BORO[selected]} · {active.format(active.values[selected] ?? 0)}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {LAYERS.map((layer) => (
          <button
            key={layer}
            type="button"
            aria-pressed={layers.has(layer)}
            onClick={() => toggle(layer)}
            className={cn(
              "min-h-6 border px-2 py-0.5 font-data text-xs uppercase tracking-widest",
              layers.has(layer)
                ? "border-border text-foreground"
                : "border-border/40 text-muted-foreground line-through",
            )}
          >
            {layer}
          </button>
        ))}
      </div>
    </div>
  );
}

function useNycShapes() {
  return useMemo(() => {
    const features = nycBoroughFeatures();
    const projection = geoMercator().fitSize([320, 240], features);
    const path = geoPath(projection);
    return features.features.map((feature) => ({
      code: String(feature.id ?? ""),
      d: path(feature) ?? "",
    }));
  }, []);
}

/* -------------------------------------------------------------------- map */

function MapScopeAB() {
  const [scope, setScope] = useState<"world" | "us" | "nyc">("world");
  const world = worldFeatures();
  const us = usFeatures();
  const nyc = nycBoroughFeatures();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        {(["world", "us", "nyc"] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={scope === id}
            onClick={() => setScope(id)}
            className={cn(
              "min-h-6 border px-2 py-0.5 font-data text-xs uppercase tracking-widest",
              scope === id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {id}
          </button>
        ))}
      </div>
      {scope === "world" ? (
        <ScopeFigure features={world} label="WORLD · 195 patches · active 873.6M" highlight="840" />
      ) : scope === "us" ? (
        <ScopeFigure features={us} label="US · 51 states · active 293.6M" highlight="36" />
      ) : (
        <ScopeFigure features={nyc} label="NEW YORK CITY · 5 boroughs · active 20.0k" />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- wire */

const ROW_MARK: Record<string, MarkName> = {
  INCOMING: "file",
  "ORDER ISSUED": "order",
  "PROMISE OPENED": "promise",
  "RETURN DUE": "return",
};

function rowMark(text: string): MarkName {
  const key = Object.keys(ROW_MARK).find((entry) => text.startsWith(entry));
  return key ? ROW_MARK[key] : "wire";
}

function WireA() {
  return (
    <section
      aria-label="Day wire"
      className="flex min-w-0 flex-col gap-1 overflow-x-auto whitespace-nowrap"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the wire scrolls sideways, so keyboard users must be able to reach it (axe scrollable-region-focusable)
      tabIndex={0}
    >
      <p className="hud-meta flex items-baseline gap-2">
        {WIRE.tally.map(([label, value]) => (
          <span key={label}>
            {label} {value} ·
          </span>
        ))}
      </p>
      <p className="hud-meta flex items-baseline gap-2 tabular-nums">
        {WIRE.deltas.map(([label, delta, to]) => (
          <span key={label}>
            {label} {delta} {to}
          </span>
        ))}
      </p>
      <ol className="flex list-none flex-col">
        {WIRE.rows.map((row) => (
          <li key={row.stamp + row.text} className="flex items-baseline gap-2">
            <span className="hud-meta">{row.stamp}</span>
            <SHDMark name={rowMark(row.text)} className="self-center text-muted-foreground" />
            <span className={cn("q-wire-row-text", row.tone)}>{row.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function WireB() {
  return (
    <section aria-label="Day wire ticker" className="flex min-w-0 flex-col gap-1">
      <div
        className="flex items-baseline gap-3 overflow-x-auto whitespace-nowrap border-y border-border/50 py-1 font-data text-xs"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the tape scrolls sideways, so keyboard users must be able to reach it (axe scrollable-region-focusable)
        tabIndex={0}
      >
        {[...WIRE.rows].reverse().map((row) => (
          <span key={row.stamp + row.text} className="inline-flex items-baseline gap-1.5">
            <span className="text-muted-foreground">{row.stamp}</span>
            <SHDMark name={rowMark(row.text)} className="self-center" />
            <span className={row.tone}>{row.text}</span>
          </span>
        ))}
      </div>
      <p className="hud-meta hud-meta-sub">
        ONE LINE, NEWEST FIRST · THE TALLY LIVES ON THE DESK LINE
      </p>
    </section>
  );
}

function WireC() {
  const hours = [...new Set(WIRE.rows.map((row) => row.stamp.split(" ")[1]))];
  return (
    <section aria-label="Day wire by hour" className="flex min-w-0 flex-col gap-2">
      <p className="hud-meta flex items-baseline gap-2 tabular-nums">
        {WIRE.deltas.map(([label, delta, to]) => (
          <span key={label}>
            {label} {delta} {to}
          </span>
        ))}
      </p>
      <ol className="flex list-none flex-col gap-2 border-l border-border/60 pl-3">
        {hours.map((hour) => (
          <li key={hour} className="relative flex flex-col gap-0.5">
            <span className="hud-meta hud-meta-sub font-data">{hour}</span>
            {WIRE.rows
              .filter((row) => row.stamp.endsWith(hour))
              .map((row) => (
                <span key={row.stamp + row.text} className="flex items-baseline gap-2 pl-1 text-xs">
                  <SHDMark name={rowMark(row.text)} className="self-center text-muted-foreground" />
                  <span className={row.tone}>{row.text}</span>
                </span>
              ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ----------------------------------------------------------------- ledger */

type Lamp = "check" | "clock" | "x";

function Lamp({ lamp }: { lamp: Lamp }) {
  return (
    <span className="p-lamp" aria-hidden="true">
      <SHDMark
        name={lamp === "check" ? "promise" : lamp === "x" ? "zone" : "watch"}
        className={cn(
          "self-center",
          lamp === "check" && "text-success",
          lamp === "x" && "text-destructive",
        )}
      />
    </span>
  );
}

function LedgerA() {
  return (
    <section aria-label="Promises" className="flex flex-col gap-2">
      <p className="q-kicker">
        PROMISES · {PROMISES.owed.length} TRACKED · {PROMISES.precluded.length} PRECLUDED
      </p>
      <ol className="op-promises">
        {PROMISES.owed.map((item) => (
          <li
            className="op-promise"
            data-state={item.state === "DUE" ? "due" : "open"}
            key={item.title}
          >
            <Lamp lamp={item.state === "DUE" ? "check" : "clock"} />
            <span>
              <span className="p-txt">{item.title}</span>
              <span className="p-meta">
                D{item.due} · {item.owner}
              </span>
            </span>
            <span className="p-state">{item.state === "DUE" ? "Due" : "Open"}</span>
          </li>
        ))}
      </ol>
      <section
        aria-label="If you sign"
        className="flex flex-col gap-1 border-t border-border/60 pt-2"
      >
        <p className="hud-meta hud-meta-sub">IF YOU SIGN · NOT YET OWED</p>
        <ol className="op-promises">
          {PROMISES.ifYouSign.map((item) => (
            <li className="op-promise" data-state="would" key={item.title}>
              <Lamp lamp="clock" />
              <span>
                <span className="p-txt">{item.title}</span>
                <span className="p-meta">D{item.due} · on sign</span>
              </span>
              <span className="p-state">On sign</span>
            </li>
          ))}
          {PROMISES.precluded.map((item) => (
            <li className="op-promise" data-state="precluded" key={item.title}>
              <Lamp lamp="x" />
              <span>
                <span className="p-txt">{item.title}</span>
                <span className="p-meta">D{item.day}</span>
              </span>
              <span className="p-state">Precluded</span>
              <span className="p-reason">By {item.by}</span>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}

const AXIS = [37, 44, 51, 58];

function LedgerB() {
  const items = [
    ...PROMISES.owed.map((item) => ({ ...item, kind: "owed" as const })),
    ...PROMISES.ifYouSign.map((item) => ({ ...item, kind: "would" as const })),
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between border-b border-border/60 pb-1 font-data text-xs text-muted-foreground">
        {AXIS.map((day) => (
          <span key={day}>D{day}</span>
        ))}
      </div>
      <ol className="flex list-none flex-col gap-1">
        {items.map((item) => {
          const left = Math.max(
            0,
            Math.min(100, ((item.due - AXIS[0]) / (AXIS[3] - AXIS[0])) * 100),
          );
          return (
            <li key={item.title} className="flex items-center gap-2">
              <span className="w-40 shrink-0 truncate text-xs">{item.title}</span>
              <span className="relative h-5 min-w-0 flex-1">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden="true" />
                <span
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${left}%` }}
                >
                  <SHDMark
                    name={item.kind === "owed" ? "promise" : "file"}
                    className={cn(
                      "bg-background",
                      item.kind === "owed" ? "text-foreground" : "text-muted-foreground",
                    )}
                  />
                </span>
              </span>
              <span className="hud-meta hud-meta-sub w-14 shrink-0 text-right">D{item.due}</span>
            </li>
          );
        })}
      </ol>
      <p className="hud-meta hud-meta-sub">
        MARK POSITION · THE DAY DUE · HEX · OWED · FILE · IF YOU SIGN
      </p>
    </div>
  );
}

function LedgerC() {
  const columns = [
    { label: "OWED NOW", rows: PROMISES.owed.filter((item) => item.state === "DUE") },
    { label: "SCHEDULED", rows: PROMISES.owed.filter((item) => item.state !== "DUE") },
    { label: "IF YOU SIGN", rows: PROMISES.ifYouSign },
  ];
  return (
    <div className="grid gap-2 md:grid-cols-3">
      {columns.map((column) => (
        <div
          key={column.label}
          className="flex min-w-0 flex-col gap-1 border-t border-border/60 pt-1"
        >
          <p className="hud-meta hud-meta-sub">
            {column.label} · {column.rows.length}
          </p>
          {column.rows.map((item) => (
            <div key={item.title} className="flex flex-col border-b border-border/40 pb-1 text-xs">
              <span className="truncate">{item.title}</span>
              <span className="hud-meta hud-meta-sub">
                D{item.due} · {item.owner}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- verdict */

function DimensionGrid({ deltas }: { deltas?: Record<string, string> }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
      {VERDICT.dimensions.map((dimension) => (
        <span key={dimension.label}>
          {dimension.label} <span className="text-foreground">{dimension.grade}</span>
          {deltas?.[dimension.label] && (
            <span className="ml-1 text-success">{deltas[dimension.label]}</span>
          )}
        </span>
      ))}
    </div>
  );
}

function VerdictA() {
  return (
    <div className="flex flex-col gap-2">
      <span className="inline-flex items-center gap-1.5 hud-meta hud-meta-sub">
        <SHDMark name="verdict" size={12} />
        RUN ENDED · {VERDICT.reason} · D{VERDICT.day}
      </span>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="hud-title text-lg font-semibold">RANK {VERDICT.rank}</span>
        <span className="font-data text-xs text-muted-foreground tabular-nums">
          {VERDICT.preset} · seed {VERDICT.seed}
        </span>
        <span className="text-sm text-muted-foreground">{VERDICT.coaching}</span>
      </div>
      <DimensionGrid />
      <div className="flex flex-col gap-1">
        <span className="hud-meta hud-meta-sub">DIRECTIVES LEDGER</span>
        {VERDICT.ledger.map((row) => (
          <span key={row.order} className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">{row.order}</span>
            <span className="font-data text-xs text-muted-foreground">
              {row.outcome} · {row.when}
            </span>
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <span className="hud-meta hud-meta-sub">WHO PAID</span>
        <span className="text-sm text-muted-foreground">
          {VERDICT.paid.map((entry) => `${entry.place} · ${entry.dead} dead`).join(" · ")}
        </span>
      </div>
    </div>
  );
}

function VerdictB() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <SHDMark name="verdict" className="self-center text-primary" />
        <span className="hud-title text-sm font-semibold">AFTER-ACTION BRIEF</span>
        <span className="hud-meta hud-meta-sub ml-auto">RANK {VERDICT.rank}</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="hud-meta hud-meta-sub">WHAT YOU DID</p>
        {VERDICT.ledger.map((row) => (
          <span key={row.order} className="text-sm">
            {row.order} <span className="text-muted-foreground">· {row.outcome}</span>
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <p className="hud-meta hud-meta-sub">WHAT IT COST</p>
        <p className="text-sm">
          Trust ended at 8%. {VERDICT.weakest} is the weakest line. Brooklyn paid first.
        </p>
      </div>
      <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
        <p className="hud-meta hud-meta-sub">WHAT YOU LEARN</p>
        <p className="text-sm">{VERDICT.coaching}</p>
      </div>
      <p className="hud-meta hud-meta-sub">SHARE CODE · DF-42-CANON-B · REPLAY FROM THE LEDGER</p>
    </div>
  );
}

function VerdictC() {
  const deltas: Record<string, string> = {
    LIVES: "+1",
    CONTAINMENT: "+1",
    LEGITIMACY: "-1",
    READINESS: "=",
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <SHDMark name="verdict" className="self-center text-primary" />
        <span className="hud-title text-lg font-semibold">RANK {VERDICT.rank}</span>
        <span className="hud-meta hud-meta-sub ml-auto">VS LAST RUN · C</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {VERDICT.dimensions.map((dimension) => (
          <div key={dimension.label} className="flex flex-col border-t border-border/60 pt-1">
            <span className="hud-meta hud-meta-sub">{dimension.label}</span>
            <span className="flex items-baseline gap-2">
              <b className="hud-primary font-data text-xl">{dimension.grade}</b>
              <span className="font-data text-xs text-muted-foreground">
                {deltas[dimension.label]}
              </span>
            </span>
            <span className="text-xs text-muted-foreground">{dimension.note}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <span className="hud-meta hud-meta-sub">RECENT RUNS</span>
        {VERDICT.recent.map((run) => (
          <span
            key={`${run.rank}-${run.day}`}
            className="flex items-baseline gap-2 font-data text-xs"
          >
            <b className="text-foreground">{run.rank}</b>
            <span className="text-muted-foreground">
              {run.reason} · D{run.day} · {run.preset}
            </span>
            <button type="button" className="ml-auto underline underline-offset-2">
              replay
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- board */

export function FieldConcepts() {
  return (
    <>
      <Surface
        id="map"
        n="05"
        title="The situation map"
        decides="What the plate is for: drawing the scope you read, keeping one honest plate, or becoming a lens-and-layer instrument."
      >
        <ConceptRow>
          <Concept
            id="map-a"
            label="CONCEPT A"
            name="Three plates"
            status="keep"
            wins="Scope always matches the plate; the wider world is legible; the geometry already ships."
            loses="Two more projections to maintain; at 390 the world plate is a smudge."
            verdict="Kept at board width, with Concept B's scope label. B alone on a phone."
          >
            <MapScopeAB />
          </Concept>
          <Concept
            id="map-b"
            label="CONCEPT B"
            name="One honest plate"
            status="keep"
            wins="One plate, one meaning, stated once; no new cost; the desk knows its post."
            loses="Nothing new on screen; the world readout has no picture."
            verdict="Kept for phone width and as the scope line under the wide plates."
          >
            <div className="flex min-w-0 flex-col gap-2">
              <ScopeFigure features={nycBoroughFeatures()} label="NEW YORK CITY · 5 boroughs" />
              <p className="hud-meta hud-meta-sub">
                DESK SCOPE · NEW YORK CITY · WORLD READOUT IS INTELLIGENCE ONLY
              </p>
            </div>
          </Concept>
        </ConceptRow>
        <Concept
          id="map-c"
          label="CONCEPT C"
          name="The lens board"
          status="park"
          wide
          wins="The skill's real map grammar: one lens at a time, layers that change what exists, a ramp with a numeric legend, and a selection that reads as a value. The borough becomes an instrument, not a picture."
          loses="A lens needs a value per borough per lens (cases and orders exist; trust per borough does not). Layer toggles are new state, and three lenses is a bigger surface than the board currently needs."
          verdict="Parked as a product call: the pattern is right, but it needs per-borough trust and a layer model first. The ramp and the legend are the parts to take now."
        >
          <LensPlate />
        </Concept>
        <MapTiltConcepts />
      </Surface>

      <Surface
        id="wire"
        n="06"
        title="The wire"
        decides="How the day's traffic is told: the current tally and rows, a one-line ticker, or the day as an hour-by-hour narrative."
      >
        <ConceptRow>
          <Concept
            id="wire-a"
            label="CONCEPT A"
            name="Tally and rows"
            status="keep"
            wins="Dense: the counts, the last step's deltas and the rows in one block; it scrolls sideways instead of changing height."
            loses="It reads as a log, not a story: the newest row is at the bottom and nothing groups it by hour."
            verdict="Keep as the wire's base; it is the cheapest complete record."
          >
            <WireA />
          </Concept>
          <Concept
            id="wire-b"
            label="CONCEPT B"
            name="The ticker"
            status="park"
            wins="One line, newest first, no tally duplication. It gives the dock back its height on a phone."
            loses="A horizontal scan hides older rows; the tally it removes is a fact the desk line does not carry (only the open count)."
            verdict="Parked: the height win is real on a phone, but it is a different reading, not a smaller one."
          >
            <WireB />
          </Concept>
        </ConceptRow>
        <Concept
          id="wire-c"
          label="CONCEPT C"
          name="The day in hours"
          status="park"
          wide
          wins="The day becomes the narrative the watch promised: an hour rail, the deltas pinned first, each beat under its stamp. It is the only concept that shows causality in order."
          loses="Taller than the current wire and it repeats the stamps the rows already carry. At 3 beats a day it is fine; at 6 it is a page."
          verdict="Parked with B. The rail is worth taking if the wire ever becomes a page rather than a strip."
        >
          <WireC />
        </Concept>
      </Surface>

      <Surface
        id="ledger"
        n="07"
        title="The promise ledger"
        decides="How obligations and hypotheticals are held apart, and whether a promise is a list row, a point on a day axis, or a bucket."
      >
        <ConceptRow>
          <Concept
            id="ledger-a"
            label="CONCEPT A"
            name="Two lists"
            status="keep"
            wins="Owed and 'if you sign' are separated by a rule and a label; every row has a lamp, a title, a day, an owner and a state. It fits the dock."
            loses="A list of dates does not show whether the wall is getting heavier; the next due day is a number, not a distance."
            verdict="Keep. It is the honest base and the split is tested."
          >
            <LedgerA />
          </Concept>
          <Concept
            id="ledger-b"
            label="CONCEPT B"
            name="The timeline"
            status="park"
            wins="A promise is a point on the run's own axis, so 'what stays and when it comes back' is legible at a glance. Hypotheticals sit off-axis, dimmer."
            loses="At 320 the axis collapses; with many promises the marks collide. It needs an axis component the desk does not have."
            verdict="Parked. The distance-to-due reading is the one thing to steal: a 'D-4' beside the due day."
          >
            <LedgerB />
          </Concept>
        </ConceptRow>
        <Concept
          id="ledger-c"
          label="CONCEPT C"
          name="Three buckets"
          status="drop"
          wide
          wins="Owed now, scheduled and hypothetical as columns: the triage of the wall in one row."
          loses="It hides the run order inside each bucket and duplicates the split A already makes with less width. On a phone the three columns become a long scroll."
          verdict="Dropped: it is A with more chrome and no new fact."
        >
          <LedgerC />
        </Concept>
      </Surface>

      <Surface
        id="verdict"
        n="08"
        title="The verdict"
        decides="What the end of a run is for: the full report, an after-action brief that asks three questions, or a scorecard with history."
      >
        <ConceptRow>
          <Concept
            id="verdict-a"
            label="CONCEPT A"
            name="The report"
            status="keep"
            wins="Complete and already built: rank, rubric, objectives, curve, ledger, who paid, signals, measures, level, archive, share code. It is the teaching instrument."
            loses="Everything is the same weight; the lesson is buried under the record, and the player has to read all of it to find one line."
            verdict="Keep as the record. It is the reference the other two summarise."
          >
            <VerdictA />
          </Concept>
          <Concept
            id="verdict-b"
            label="CONCEPT B"
            name="The after-action brief"
            status="park"
            wins="Three questions, one page: what you did, what it cost, what you learned. The rank stays at the top and the share code at the foot."
            loses="It drops the curve, the objectives and who paid by name - the details that make the rank arguable rather than asserted."
            verdict="Parked: it would be a second page the verdict opens to, not a replacement for the report."
          >
            <VerdictB />
          </Concept>
        </ConceptRow>
        <Concept
          id="verdict-c"
          label="CONCEPT C"
          name="The scorecard"
          status="park"
          wide
          wins="It uses the run ledger: each dimension shows a grade and its change since the last run. The report already lists prior runs; the scorecard adds the per-dimension comparison, so the meta loop reads as a measure rather than a list."
          loses="A delta needs a comparable prior run (preset and seed); with no history it is four empty cells. The 2x2 grid is close to a card grid, which the skill forbids."
          verdict="Parked as a product call. The smallest real win to take now: one 'vs last run' line in the report's rank block, not the grid."
        >
          <VerdictC />
        </Concept>
      </Surface>
    </>
  );
}
