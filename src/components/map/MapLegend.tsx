import { Activity, ChevronDown, ChevronUp, HeartPulse, Plane } from "lucide-react";
import { useState } from "react";
import { MarkerSwatch, POI_SHAPE, SEVERITY_SHAPE } from "@/components/map/markers";
import { Button } from "@/components/ui/button";
import type { Level } from "@/sim/types";

const RAMP = [
  { color: "#26282c", label: "0" },
  { color: "#5c4a2a", label: "100" },
  { color: "#8a5a18", label: "1k" },
  { color: "#c96a00", label: "10k+" },
];

const POI_COLOR: Record<string, string> = {
  airport: "#47e6dc",
  hub: "#f4ffff",
  hospital: "#8cc83c",
  vault: "#ffdb00",
};

const SEVERITY_COLOR: Record<string, string> = {
  danger: "#ff3300",
  warning: "#ffdb00",
  info: "#47e6dc",
  success: "#8cc83c",
};

export interface MapLegendProps {
  level: Level;
  /** Travel arcs are drawn for this view. */
  hasLinks: boolean;
  /** Event pins are drawn for this view. */
  hasMilestones: boolean;
  /** Highlights one marker class on the map while an entry is hovered. */
  onHighlight?: (kind: string | null) => void;
}

/**
 * Legend of encodings actually drawn at the current level: world and US views
 * have no POIs, and pins or routes appear only when there is something to pin.
 */
export function MapLegend({ level, hasLinks, hasMilestones, onHighlight }: MapLegendProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="uppercase tracking-widest">Active per 100k</span>
          <div className="flex">
            {RAMP.map((stop) => (
              <span key={stop.label} className="flex flex-col items-center">
                <span className="h-1.5 w-10" style={{ backgroundColor: stop.color }} />
                <span className="font-data text-xs">{stop.label}</span>
              </span>
            ))}
          </div>
        </div>
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={open}
          className="uppercase tracking-widest text-muted-foreground"
          onClick={() => setOpen((value) => !value)}
        >
          Legend {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        </Button>
      </div>
      {open && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            className="flex items-center gap-1"
            onMouseEnter={() => onHighlight?.("hotspots")}
            onMouseLeave={() => onHighlight?.(null)}
            onFocus={() => onHighlight?.("hotspots")}
            onBlur={() => onHighlight?.(null)}
            onClick={() => onHighlight?.(null)}
          >
            <Activity className="size-3 text-destructive" aria-hidden="true" /> ring: Rt above 1
            (growing)
          </button>
          <button
            type="button"
            className="flex items-center gap-1"
            onMouseEnter={() => onHighlight?.("hotspots")}
            onMouseLeave={() => onHighlight?.(null)}
            onFocus={() => onHighlight?.("hotspots")}
            onBlur={() => onHighlight?.(null)}
            onClick={() => onHighlight?.(null)}
          >
            <HeartPulse className="size-3 text-primary" aria-hidden="true" /> dot: hospital load
          </button>
          {hasLinks && (
            <button
              type="button"
              className="flex items-center gap-1"
              onMouseEnter={() => onHighlight?.("travel")}
              onMouseLeave={() => onHighlight?.(null)}
              onFocus={() => onHighlight?.("travel")}
              onBlur={() => onHighlight?.(null)}
              onClick={() => onHighlight?.(null)}
            >
              <Plane className="size-3 text-info" aria-hidden="true" /> travel routes - thicker =
              more passengers
            </button>
          )}
          {hasMilestones && (
            <button
              type="button"
              className="flex flex-wrap items-center gap-x-2 gap-y-1"
              onMouseEnter={() => onHighlight?.("milestones")}
              onMouseLeave={() => onHighlight?.(null)}
              onFocus={() => onHighlight?.("milestones")}
              onBlur={() => onHighlight?.(null)}
              onClick={() => onHighlight?.(null)}
            >
              <span className="w-full text-foreground uppercase tracking-widest">Events</span>
              <MarkerSwatch
                shape={SEVERITY_SHAPE.danger}
                color={SEVERITY_COLOR.danger}
                label="alert"
              />
              <MarkerSwatch
                shape={SEVERITY_SHAPE.warning}
                color={SEVERITY_COLOR.warning}
                label="warning"
              />
              <MarkerSwatch shape={SEVERITY_SHAPE.info} color={SEVERITY_COLOR.info} label="info" />
            </button>
          )}
          {level === 2 && (
            <button
              type="button"
              className="flex flex-wrap items-center gap-x-2 gap-y-1"
              onMouseEnter={() => onHighlight?.("pois")}
              onMouseLeave={() => onHighlight?.(null)}
              onFocus={() => onHighlight?.("pois")}
              onBlur={() => onHighlight?.(null)}
              onClick={() => onHighlight?.(null)}
            >
              <span className="w-full text-foreground uppercase tracking-widest">POIs</span>
              <MarkerSwatch shape={POI_SHAPE.airport} color={POI_COLOR.airport} label="airport" />
              <MarkerSwatch shape={POI_SHAPE.hub} color={POI_COLOR.hub} label="hub" />
              <MarkerSwatch
                shape={POI_SHAPE.hospital}
                color={POI_COLOR.hospital}
                label="hospital"
              />
              <MarkerSwatch shape={POI_SHAPE.vault} color={POI_COLOR.vault} label="vault" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
