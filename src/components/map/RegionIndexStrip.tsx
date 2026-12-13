import type { RegionIndexEntry } from "@/components/map/region-index";
import { cn } from "@/lib/utils";
import type { PatchId } from "@/sim/types";

export interface RegionIndexStripProps {
  entries: RegionIndexEntry[];
  highlighted?: PatchId | null;
  onHover?: (id: PatchId | null) => void;
  onSelect: (id: PatchId) => void;
}

/**
 * The board-width region index: the five regions the active lens says matter
 * most, as an edge list. Hover points the map at a region, click selects it.
 * Below the board breakpoint it folds away and the map keeps the space.
 */
export function RegionIndexStrip({
  entries,
  highlighted = null,
  onHover,
  onSelect,
}: RegionIndexStripProps) {
  if (entries.length === 0) return null;
  return (
    <nav className="hidden min-w-0 items-stretch gap-2 board:flex" aria-label="Region index">
      <span className="hud-meta hud-meta-sub shrink-0 self-center">INDEX</span>
      <ol className="scrollbar-none flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto">
        {entries.map((entry) => (
          <li key={entry.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(entry.id)}
              onMouseEnter={() => onHover?.(entry.id)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(entry.id)}
              onBlur={() => onHover?.(null)}
              aria-pressed={highlighted === entry.id}
              className={cn(
                "flex min-w-0 items-baseline gap-1.5 border border-border/50 px-2 py-1 transition-colors hover:border-foreground/40 hover:text-foreground",
                highlighted === entry.id && "border-foreground/40 text-foreground",
              )}
            >
              <span className="truncate font-display text-xs uppercase tracking-wider">
                {entry.name}
              </span>
              <span className="font-data text-xs tabular-nums text-muted-foreground">
                {entry.label}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
