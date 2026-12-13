import { useEffect, useRef } from "react";
import { MAP_LENSES, type MapLens } from "@/components/map/lenses";
import { cn } from "@/lib/utils";

/** How long a press must last before it becomes a comparison. */
export const HOLD_MS = 180;

export interface LensStripProps {
  lens: MapLens;
  onLensChange: (lens: MapLens) => void;
  compareLens: MapLens | null;
  onCompare: (lens: MapLens | null) => void;
  className?: string;
}

/**
 * The prototype lens strip: tap switches lens as before; press and hold a
 * second lens paints with it until release. A press shorter than the hold
 * window is only a click, so a slow click still selects; a hold that compared
 * never also chooses, so letting go always returns to the active lens.
 */
export function LensStrip({
  lens,
  onLensChange,
  compareLens,
  onCompare,
  className,
}: LensStripProps) {
  const holdRef = useRef<MapLens | null>(null);
  const timerRef = useRef<number | null>(null);
  const suppressRef = useRef<MapLens | null>(null);
  const clearTimer = () => {
    if (timerRef.current === null) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };
  const begin = (id: MapLens) => {
    if (id === lens) return;
    suppressRef.current = null;
    holdRef.current = id;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (holdRef.current === id) onCompare(id);
    }, HOLD_MS);
  };
  const end = () => {
    if (timerRef.current !== null) clearTimer();
    else if (holdRef.current) suppressRef.current = holdRef.current;
    holdRef.current = null;
    onCompare(null);
  };
  const select = (id: MapLens) => {
    if (suppressRef.current === id) {
      suppressRef.current = null;
      return;
    }
    onLensChange(id);
  };
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );
  return (
    <div className={cn("flex min-w-0 items-center gap-1", className)}>
      {MAP_LENSES.map((entry) => {
        const active = entry.id === lens;
        const comparing = entry.id === compareLens;
        return (
          <button
            key={entry.id}
            type="button"
            aria-pressed={active}
            title={active ? undefined : "Hold to compare, tap to switch"}
            onPointerDown={() => begin(entry.id)}
            onPointerUp={end}
            onPointerLeave={end}
            onPointerCancel={end}
            onKeyDown={(event) => {
              if ((event.key === " " || event.key === "Enter") && !event.repeat) begin(entry.id);
            }}
            onKeyUp={(event) => {
              if (event.key === " " || event.key === "Enter") end();
            }}
            onClick={() => select(entry.id)}
            className={cn(
              "shrink-0 border px-2 py-1 font-display text-xs uppercase tracking-widest transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : comparing
                  ? "border-primary/70 bg-primary/10 text-foreground"
                  : "border-border/60 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {entry.label}
          </button>
        );
      })}
      <span className="hud-meta hud-meta-sub hidden truncate board:inline">Hold to compare</span>
    </div>
  );
}
