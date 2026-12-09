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
}

/** Mini glyph for the legend's hotspot row, drawn in the same language as the map. */
function HotspotSwatch() {
  return (
    <svg viewBox="-20 -22 40 40" width="14" height="14" aria-hidden="true">
      <HotspotGlyph active={1_000} pressure={1.1} growing />
    </svg>
  );
}

/**
 * The map's signal panel: the prevalence ramp always, then one aligned row per
 * drawn layer with a real on/off switch. Two columns - signal, encoding - so
 * the glyphs line up instead of wrapping into a paragraph.
 */
export function MapLegend({ level, hasLinks, hasMilestones, hidden, onToggle }: MapLegendProps) {
  const [open, setOpen] = useState(false);

  const row = (kind: string, swatch: ReactNode, label: ReactNode) => {
    const off = hidden.has(kind);
    return (
      <button
        type="button"
        key={kind}
        aria-pressed={!off}
        onClick={() => onToggle(kind)}
        className={`col-span-2 grid grid-cols-[auto_1fr] items-center gap-x-2 text-left transition-colors hover:text-foreground ${
          off ? "opacity-40" : ""
        }`}
      >
        <span className="flex w-4 justify-center">{swatch}</span>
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
          Legend {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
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
      {open && (
        <div id="map-legend-detail" className="grid grid-cols-2 items-center gap-x-2 gap-y-1 pt-1">
          {row(
            "hotspots",
            <HotspotSwatch />,
            <>
              hotspots - ring <span className="text-foreground">beds</span>, core{" "}
              <span className="text-foreground">active</span>, ▲ growing
            </>,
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
