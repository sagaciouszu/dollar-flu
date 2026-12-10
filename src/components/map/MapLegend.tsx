import { ChevronDown, ChevronUp } from "lucide-react";
import { type ReactNode, useState } from "react";
import { prevalenceColor } from "@/components/map/colors";
import {
  HotspotGlyph,
  MarkerSwatch,
  POI_COLOR,
  POI_SHAPE,
  SEVERITY_COLOR,
  SEVERITY_SHAPE,
} from "@/components/map/markers";
import { Button } from "@/components/ui/button";
import type { Level } from "@/sim/types";

// Rendered from the same ramp the map paints with, so the legend cannot drift.
const RAMP = [
  { color: prevalenceColor(0), label: "0" },
  { color: prevalenceColor(100), label: "100" },
  { color: prevalenceColor(1_000), label: "1k" },
  { color: prevalenceColor(10_000), label: "10k+" },
];

export interface MapLegendProps {
  level: Level;
  /** Travel arcs are drawn for this view. */
  hasLinks: boolean;
  /** Event pins are drawn for this view. */
  hasMilestones: boolean;
  /** Layer kinds currently switched off. */
  hidden: ReadonlySet<string>;
  /** Switches one layer on or off. */
  onToggle: (kind: string) => void;
  /** Live hotspot counts for the summary line. */
  hotspots?: { count: number; growing: number; over: number };
}

/** One sample of the hotspot glyph at a given size and load. */
function HotspotSample({
  active,
  pressure,
  label,
}: {
  active: number;
  pressure: number;
  label?: string;
}) {
  return (
    <span className="flex flex-col items-center gap-0.5">
      <svg viewBox="-22 -24 44 46" width="18" height="18" aria-hidden="true">
        <HotspotGlyph active={active} pressure={pressure} growing={false} />
      </svg>
      {label && <span className="font-data text-xs leading-none">{label}</span>}
    </span>
  );
}

/**
 * The map's signal panel: the prevalence ramp and a live count of what is on
 * the map always, then an aligned key with real samples - size means active
 * cases, the ring arc means hospital load, the triangle means growing - and a
 * switch per layer.
 */
export function MapLegend({
  level,
  hasLinks,
  hasMilestones,
  hidden,
  onToggle,
  hotspots,
}: MapLegendProps) {
  const [open, setOpen] = useState(false);

  const row = (kind: string, swatch: ReactNode, label: ReactNode) => {
    const off = hidden.has(kind);
    return (
      <button
        type="button"
        key={kind}
        aria-pressed={!off}
        onClick={() => onToggle(kind)}
        className={`col-span-2 grid grid-cols-[auto_1fr] items-start gap-x-2 text-left transition-colors hover:text-foreground ${
          off ? "opacity-40" : ""
        }`}
      >
        <span className="flex w-4 justify-center pt-0.5">{swatch}</span>
        <span className="min-w-0">{label}</span>
      </button>
    );
  };

  return (
    <div className="flex max-h-[calc(100%-1rem)] flex-col gap-1 overflow-y-auto border border-border/50 bg-card/80 p-2 text-xs text-muted-foreground backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="uppercase tracking-widest">Active per 100k</span>
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={open}
          aria-controls="map-legend-detail"
          className="uppercase tracking-widest text-muted-foreground"
          onClick={() => setOpen((value) => !value)}
        >
          Key {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        </Button>
      </div>
      <div className="flex">
        {RAMP.map((stop) => (
          <span key={stop.label} className="flex w-10 flex-col items-center">
            <span className="h-1.5 w-full" style={{ backgroundColor: stop.color }} />
            <span className="font-data text-xs">{stop.label}</span>
          </span>
        ))}
      </div>
      {hotspots && (
        <span className="font-data text-xs uppercase tracking-widest">
          {hotspots.count === 0
            ? "No active signals"
            : `${hotspots.count} signals · ${hotspots.growing} growing · ${hotspots.over} over capacity`}
        </span>
      )}
      {open && (
        <div
          id="map-legend-detail"
          className="grid grid-cols-2 items-center gap-x-2 gap-y-1.5 pt-1"
        >
          {row(
            "hotspots",
            <svg viewBox="-22 -24 44 46" width="14" height="14" aria-hidden="true">
              <HotspotGlyph active={100} pressure={0.5} growing />
            </svg>,
            <span className="flex flex-col gap-1">
              <span>
                hotspots - <span className="text-foreground">size</span> = active cases,{" "}
                <span className="text-foreground">arc</span> = hospital load, ▲ Rt &gt; 1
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
          {level === 1 &&
            row(
              "roads",
              <span className="h-px w-3 bg-info/60" aria-hidden="true" />,
              <>interstate traffic, brighter where flow is higher</>,
            )}
          {hasLinks &&
            row(
              "travel",
              <span className="h-px w-3 bg-info" aria-hidden="true" />,
              <>travel routes - thicker = more passengers</>,
            )}
          {hasMilestones &&
            row(
              "milestones",
              <MarkerSwatch shape={SEVERITY_SHAPE.danger} color={SEVERITY_COLOR.danger} label="" />,
              <span className="flex flex-wrap items-center gap-x-2">
                events
                <MarkerSwatch
                  shape={SEVERITY_SHAPE.warning}
                  color={SEVERITY_COLOR.warning}
                  label="warn"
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
              <MarkerSwatch shape={POI_SHAPE.airport} color={POI_COLOR.airport} label="" />,
              <span className="flex flex-wrap items-center gap-x-2">
                POIs
                <MarkerSwatch shape={POI_SHAPE.hub} color={POI_COLOR.hub} label="hub" />
                <MarkerSwatch shape={POI_SHAPE.hospital} color={POI_COLOR.hospital} label="hosp" />
                <MarkerSwatch shape={POI_SHAPE.vault} color={POI_COLOR.vault} label="vault" />
              </span>,
            )}
          {level === 2 &&
            row(
              "division",
              <span className="size-2 border border-primary/70 bg-primary/10" aria-hidden="true" />,
              <>Division overlay - playspace, Dark Zone</>,
            )}
        </div>
      )}
    </div>
  );
}
