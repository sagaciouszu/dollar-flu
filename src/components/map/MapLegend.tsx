import type { ReactNode } from "react";
import { lensColor, lensDef, type MapLens } from "@/components/map/lenses";
import {
  gaugeFraction,
  HOTSPOT,
  hotspotCore,
  hotspotRing,
  type MarkerShape,
  POI_COLOR,
  POI_KINDS,
  POI_SHAPE,
  SEVERITY_COLOR,
  SEVERITY_SHAPE,
} from "@/components/map/pixi/marker-shapes";
import { BracketButton, MapInstrument } from "@/components/shd/kit";
import { POI_KIND_LABEL, type Poi } from "@/data/pois";
import { type ResourceConcept, ResourceGlyph } from "@/lib/resource-glyphs";
import type { Level } from "@/sim/types";

export interface MapLegendProps {
  level: Level;
  /** Which lens is painting the choropleth; the legend follows it. */
  lens?: MapLens;
  /** A second lens held for comparison: the legend reads A against B. */
  compareLens?: MapLens | null;
  /** Travel arcs are drawn for this view. */
  hasLinks: boolean;
  /** Event pins are drawn for this view. */
  hasMilestones: boolean;
  /** Layer kinds currently switched off. */
  hidden: ReadonlySet<string>;
  /** Switches one layer on or off. */
  onToggle: (kind: string) => void;
  /** One tap puts every layer back on. */
  onReset?: () => void;
  /** Live hotspot counts for the summary line. */
  hotspots?: { count: number; growing: number; over: number };
}

/** The lens a glyph names, so the scale key and the painted fill say the same thing. */
const LENS_CONCEPT: Record<MapLens, ResourceConcept> = {
  infection: "activeCases",
  capacity: "beds",
  compliance: "trust",
  unrest: "unrest",
  vaccine: "vaccine",
};

/** One marker shape as a DOM/CSS swatch, so the legend needs no SVG. */
function MarkerSwatch({
  shape,
  color,
  label,
}: {
  shape: MarkerShape;
  color: string;
  label: string;
}) {
  return (
    <span className="flex items-center gap-1">
      <span className="flex size-2.5 items-center justify-center" aria-hidden="true">
        <MarkerShapeCss shape={shape} color={color} />
      </span>
      {label}
    </span>
  );
}

function PoiKey({ kind }: { kind: Poi["kind"] }) {
  return (
    <span data-testid={`poi-key-${kind}`} className="flex items-center gap-1">
      <MarkerShapeCss shape={POI_SHAPE[kind]} color={POI_COLOR[kind]} />
      {POI_KIND_LABEL[kind]}
    </span>
  );
}

function MarkerShapeCss({ shape, color }: { shape: MarkerShape; color: string }) {
  const key = { "data-marker-shape": shape, "data-marker-color": color } as const;
  switch (shape) {
    case "circle":
      return <span {...key} className="size-2 rounded-full" style={{ backgroundColor: color }} />;
    case "square":
      return <span {...key} className="size-2" style={{ backgroundColor: color }} />;
    case "diamond":
      return <span {...key} className="size-2 rotate-45" style={{ backgroundColor: color }} />;
    case "triangle":
      return (
        <span
          {...key}
          className="h-0 w-0 border-x-[4px] border-b-[7px] border-x-transparent"
          style={{ borderBottomColor: color }}
        />
      );
    case "cross":
      return (
        <span {...key} className="relative size-2.5">
          <span
            className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2"
            style={{ backgroundColor: color }}
          />
          <span
            className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2"
            style={{ backgroundColor: color }}
          />
        </span>
      );
  }
}

/** One sample of the hotspot glyph at a given size and load, drawn in CSS. */
function HotspotSample({
  active,
  pressure,
  growing = false,
  label,
}: {
  active: number;
  pressure: number;
  growing?: boolean;
  label?: string;
}) {
  const color =
    pressure > 1
      ? SEVERITY_COLOR.danger
      : pressure >= 0.8
        ? SEVERITY_COLOR.warning
        : SEVERITY_COLOR.success;
  const core = hotspotCore(active);
  const ring = hotspotRing(core);
  const arc = gaugeFraction(pressure) * 360;
  const mask =
    "radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))";
  return (
    <span className="flex flex-col items-center gap-0.5">
      <span className="relative" style={{ width: ring * 2, height: ring * 2 }} aria-hidden="true">
        <span
          className="absolute inset-0 rounded-full border"
          style={{ borderColor: color, opacity: HOTSPOT.baseRingAlpha }}
        />
        <span
          className="absolute inset-0 rounded-full"
          style={{
            background: `conic-gradient(from -90deg, ${color} 0deg ${arc}deg, transparent ${arc}deg 360deg)`,
            mask,
            WebkitMask: mask,
          }}
        />
        {growing && (
          <span
            className="absolute top-0 left-1/2 h-0 w-0 -translate-x-1/2 -translate-y-full border-x-transparent"
            style={{
              borderLeftWidth: HOTSPOT.triangleHalfWidth,
              borderRightWidth: HOTSPOT.triangleHalfWidth,
              borderBottomWidth: HOTSPOT.triangleHeight,
              borderBottomColor: SEVERITY_COLOR.danger,
            }}
          />
        )}
        <span
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff7f00] ring-1 ring-[#202226]"
          style={{ width: core, height: core }}
        />
      </span>
      {label && <span className="font-data text-xs leading-none">{label}</span>}
    </span>
  );
}

/**
 * The map's legend instrument: collapsed to one summary line (title, tick
 * rule, encodings count) by default. Open, it groups the prevalence ramp,
 * the live hotspot count, then an aligned key with real samples - size
 * means active cases, the ring arc means hospital load, the triangle means
 * growing - and a switch per layer.
 */
export function MapLegend({
  level,
  lens = "infection",
  compareLens = null,
  hasLinks,
  hasMilestones,
  hidden,
  onToggle,
  onReset,
  hotspots,
}: MapLegendProps) {
  const def = lensDef(lens);
  // While a second lens is held the map paints B: the scale and title follow
  // it, and the A/B block keeps both names in view.
  const compareDef = compareLens ? lensDef(compareLens) : null;
  const shownLens = compareLens ?? lens;
  const shown = lensDef(shownLens);
  // Rendered from the same ramp the map paints with, so the legend cannot drift.
  const ramp = shown.stops.map((stop) => ({
    color: lensColor(shownLens, stop.value),
    label: stop.label,
  }));
  // One encoding per grouped entry below: the ramp and the hotspot key are
  // always drawn; the rest appear only when their layer is on this view.
  // The switchable layers this view actually has. The summary counts these,
  // not the encodings: a layer that is not drawn cannot be "off".
  const layers = [
    "hotspots",
    ...(level === 1 || level === 2 ? ["roads"] : []),
    ...(hasLinks ? ["travel"] : []),
    ...(hasMilestones ? ["milestones"] : []),
    ...(level === 2 ? ["pois", "division"] : []),
  ];
  const activeLayers = layers.filter((kind) => !hidden.has(kind)).length;
  const encodings =
    2 +
    (level === 1 ? 1 : 0) +
    (hasLinks ? 1 : 0) +
    (hasMilestones ? 1 : 0) +
    (level === 2 ? 2 : 0);

  const row = (kind: string, swatch: ReactNode, label: ReactNode) => {
    const off = hidden.has(kind);
    return (
      <button
        type="button"
        key={kind}
        aria-pressed={!off}
        onClick={() => onToggle(kind)}
        className={`col-span-2 grid grid-cols-[auto_1fr] items-start gap-x-2 text-left transition-colors hover:text-foreground ${
          off ? "text-muted-foreground line-through" : ""
        }`}
      >
        <span className="flex w-4 justify-center pt-0.5">{swatch}</span>
        <span className="min-w-0">{label}</span>
      </button>
    );
  };

  return (
    <MapInstrument
      title={shown.title}
      summary={compareDef ? `A/B · ${encodings} encodings` : `${encodings} encodings`}
      className="max-w-[22rem] bg-background/70 backdrop-blur-sm"
    >
      <div className="flex max-h-72 flex-col gap-2 overflow-y-auto text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span className="font-data text-xs uppercase tracking-widest">
            {activeLayers} of {layers.length} layers active
          </span>
          {onReset && (
            <BracketButton
              size="sm"
              variant="ghost"
              aria-label="Reset layers"
              disabled={hidden.size === 0}
              onClick={onReset}
            >
              RESET
            </BracketButton>
          )}
        </div>
        {compareDef && (
          <section
            aria-label="Lens comparison"
            className="flex flex-col gap-0.5 border border-border/60 px-1.5 py-1"
          >
            <span className="font-data text-xs uppercase tracking-widest">
              A {"//"} {def.label}
            </span>
            <span className="font-data text-xs uppercase tracking-widest text-foreground">
              B {"//"} {compareDef.label}
            </span>
          </section>
        )}
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1 hud-meta hud-meta-sub">
            <ResourceGlyph concept={LENS_CONCEPT[shownLens]} />
            Scale
          </span>
          <div className="flex">
            {ramp.map((stop) => (
              <span key={stop.label} className="flex w-10 flex-col items-center">
                <span className="h-1.5 w-full" style={{ backgroundColor: stop.color }} />
                <span className="font-data text-xs">{stop.label}</span>
              </span>
            ))}
          </div>
          {shown.criticalAt !== undefined && (
            <span className="flex items-center gap-1.5 font-data text-xs text-muted-foreground">
              <span
                className="relative inline-block size-3 border border-foreground/70"
                style={{ backgroundColor: lensColor(shownLens, shown.criticalAt) }}
                aria-hidden="true"
              >
                <span className="absolute inset-[2px] border border-foreground" />
              </span>
              <span>
                <span className="text-foreground">RING</span> = CRITICAL at {shown.criticalLabel}
              </span>
            </span>
          )}
        </div>
        {hotspots && (
          <span className="font-data text-xs uppercase tracking-widest">
            {hotspots.count === 0
              ? "No active signals"
              : `${hotspots.count} signals · ${hotspots.growing} growing · ${hotspots.over} over capacity`}
          </span>
        )}
        <div className="grid grid-cols-2 items-center gap-x-2 gap-y-1.5">
          {row(
            "hotspots",
            <HotspotSample active={100} pressure={0.5} growing />,
            <span className="flex flex-col gap-1">
              <span>
                hotspots. <span className="text-foreground">Size</span> is active cases,{" "}
                <span className="text-foreground">arc</span> is hospital load,{" "}
                <span className="inline-flex items-center gap-0.5">
                  <ResourceGlyph concept="rising" /> Rt above 1
                </span>
              </span>
              <span className="flex items-end gap-3">
                <HotspotSample active={1} pressure={0.2} label="1" />
                <HotspotSample active={100} pressure={0.5} label="100" />
                <HotspotSample active={10_000} pressure={0.9} label="10k" />
                <span className="flex flex-col gap-1 pb-1">
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 bg-success" aria-hidden="true" /> &lt; 80%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 bg-warning" aria-hidden="true" /> 80-100%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 bg-destructive" aria-hidden="true" /> &gt; 100%
                  </span>
                </span>
              </span>
            </span>,
          )}
          {(level === 1 || level === 2) &&
            row(
              "roads",
              <span className="h-px w-3 bg-info/60" aria-hidden="true" />,
              level === 1 ? (
                <>interstate traffic, brighter where flow is higher</>
              ) : (
                <>major roads (context only)</>
              ),
            )}
          {hasLinks &&
            row(
              "travel",
              <span className="h-px w-3 bg-info" aria-hidden="true" />,
              <>travel routes, thicker for more passengers</>,
            )}
          {hasMilestones &&
            row(
              "milestones",
              <MarkerSwatch
                shape={SEVERITY_SHAPE.danger}
                color={SEVERITY_COLOR.danger}
                label="danger"
              />,
              <span className="flex flex-wrap items-center gap-x-2">
                events
                <MarkerSwatch
                  shape={SEVERITY_SHAPE.warning}
                  color={SEVERITY_COLOR.warning}
                  label="warning"
                />
                <MarkerSwatch
                  shape={SEVERITY_SHAPE.info}
                  color={SEVERITY_COLOR.info}
                  label="info"
                />
              </span>,
            )}
          {level === 2 &&
            row(
              "pois",
              <span className="grid grid-cols-2 gap-0.5" aria-hidden="true">
                {POI_KINDS.map((kind) => (
                  <MarkerShapeCss key={kind} shape={POI_SHAPE[kind]} color={POI_COLOR[kind]} />
                ))}
              </span>,
              <span className="flex flex-wrap items-center gap-x-2">
                POIs
                {POI_KINDS.map((kind) => (
                  <PoiKey key={kind} kind={kind} />
                ))}
                <span className="flex items-center gap-0.5">
                  <ResourceGlyph concept="cash" />
                  cash
                </span>
              </span>,
            )}
          {level === 2 &&
            row(
              "division",
              <span className="size-2 border border-primary/70 bg-primary/10" aria-hidden="true" />,
              <>Division overlay. Playspace and Dark Zone.</>,
            )}
        </div>
      </div>
    </MapInstrument>
  );
}
