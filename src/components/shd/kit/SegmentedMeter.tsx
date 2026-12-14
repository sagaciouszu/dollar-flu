import { cn } from "@/lib/utils";
import type { Tone } from "./StatLine";

export interface SegmentedMeterProps {
  value: number;
  segments?: number;
  tone?: Tone;
  className?: string;
}

const FILL_BY_TONE: Record<Tone, string> = {
  default: "bg-primary",
  danger: "bg-destructive",
  success: "bg-success",
  warning: "bg-warning",
};

/**
 * Segmented meter: exactly `segments` spans, the first
 * `round(clampedValue * segments)` filled in the tone colour and the rest
 * in the muted track. Fill state rides on data-filled (never a JS-applied
 * class alone) and tone on data-tone; the container carries meter
 * semantics with the clamped value.
 */
export function SegmentedMeter({
  value,
  segments = 10,
  tone = "default",
  className,
}: SegmentedMeterProps) {
  const count = Math.max(0, Math.floor(segments));
  const clamped = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  const filled = Math.round(clamped * count);
  return (
    // biome-ignore lint/a11y/useSemanticElements: the segmented spans are the visual; a native <meter> would collapse them
    <div
      role="meter"
      aria-hidden="true"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={clamped}
      data-tone={tone}
      className={cn("flex h-2 gap-0.5", className)}
    >
      {Array.from({ length: count }, (_, index) => {
        const isFilled = index < filled;
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length meter segments, order is the state
            key={index}
            data-segment={index}
            data-filled={isFilled || undefined}
            className={cn(
              "h-full flex-1 transition-colors duration-200",
              isFilled ? FILL_BY_TONE[tone] : "bg-muted",
            )}
          />
        );
      })}
    </div>
  );
}
