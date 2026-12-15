import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SegmentedMeter } from "./SegmentedMeter";

/** Semantic tone for stat values and meter fills. One meaning per hue. */
export type Tone = "default" | "danger" | "success" | "warning";

export interface StatLineProps {
  label: string;
  value: string;
  unit?: string;
  meter?: number;
  tone?: Tone;
  /** Decorative glyph beside the label; the label and value still carry the meaning. */
  icon?: ReactNode;
  className?: string;
}

const TEXT_BY_TONE: Record<Tone, string> = {
  default: "text-foreground",
  danger: "text-destructive",
  success: "text-success",
  warning: "text-warning",
};

/**
 * Label/value pair: an uppercase meta label on the left, a tabular-numeral
 * value (plus optional unit) on the right, and an optional segmented meter
 * underneath. Tone rides on data-tone and colours the value and meter;
 * the default tone leaves the value in warm white.
 */
export function StatLine({
  label,
  value,
  unit,
  meter,
  tone = "default",
  icon,
  className,
}: StatLineProps) {
  return (
    <div data-tone={tone} className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 hud-meta hud-meta-sub">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        <span className={cn("hud-value text-sm tabular-nums", TEXT_BY_TONE[tone])}>
          {`${value}${unit ?? ""}`}
        </span>
      </div>
      {meter !== undefined && <SegmentedMeter value={meter} tone={tone} />}
    </div>
  );
}
