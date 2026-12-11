import { Tabs } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

export type FeedFilterValue = "all" | "alerts" | "info";

export interface FeedFilterCounts {
  all: number;
  alerts: number;
  info: number;
}

export interface FeedFilterProps {
  counts: FeedFilterCounts;
  value: FeedFilterValue;
  onChange: (value: FeedFilterValue) => void;
  className?: string;
}

const FILTERS: Array<{ id: FeedFilterValue; label: string }> = [
  { id: "all", label: "All" },
  { id: "alerts", label: "Alerts" },
  { id: "info", label: "Info" },
];

/**
 * Feed filter as text tabs with counts (ALL 18 / ALERTS 5 / INFO 13) on the
 * Base UI Tabs anatomy. Selection rides on data-active (orange text plus a
 * 2px underline, so state is never colour alone) with aria-selected from
 * Base UI; arrow keys move and activate. Unlike the navigation TabStrip
 * this carries no solid fill - it is a secondary filter inside a region,
 * so the one orange block stays with the shell's active tab.
 */
export function FeedFilter({ counts, value, onChange, className }: FeedFilterProps) {
  return (
    <Tabs.Root
      value={value}
      onValueChange={(next) => {
        if (next === "all" || next === "alerts" || next === "info") onChange(next);
      }}
      className={className}
    >
      <Tabs.List
        activateOnFocus
        className="inline-flex items-stretch gap-1"
        aria-label="Filter transmissions"
      >
        {FILTERS.map((filter) => (
          <Tabs.Tab
            key={filter.id}
            value={filter.id}
            className={cn(
              "hud-meta inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 transition-colors outline-none",
              "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
              "data-active:text-primary data-active:underline data-active:decoration-primary data-active:underline-offset-4 data-active:decoration-2",
            )}
          >
            {filter.label} <span className="hud-value tabular-nums">{counts[filter.id]}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs.Root>
  );
}
