import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface TickSliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  onCommit: (value: number) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

function firstValue(next: number | readonly number[]): number {
  return Array.isArray(next) ? (next[0] ?? 0) : (next as number);
}

/**
 * The kit tick slider on the Base UI Slider anatomy (Root, Control, Track,
 * Indicator, Thumb): a square thumb on a tick track, with the formatted
 * value as a tabular readout beside it. The thumb follows the pointer via
 * a local draft while dragging, and onCommit fires only on the Base UI
 * value-committed event (drag end) - never per drag frame, so a live
 * caller never rebuilds mid-drag. Tick marks render only when the step
 * count is small enough to read (2-41 ticks).
 */
export function TickSlider({
  value,
  min,
  max,
  step,
  format,
  onCommit,
  disabled,
  className,
  "aria-label": ariaLabel,
}: TickSliderProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  const tickCount = step > 0 ? Math.round((max - min) / step) + 1 : 0;
  const showTicks = tickCount >= 2 && tickCount <= 41;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex min-w-24 flex-1 flex-col gap-1">
        <SliderPrimitive.Root
          value={[shown]}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onValueChange={(next) => setDraft(firstValue(next))}
          onValueCommitted={(next) => {
            setDraft(null);
            onCommit(firstValue(next));
          }}
          className="w-full"
        >
          <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50">
            <SliderPrimitive.Track className="relative h-1 grow bg-muted select-none">
              <SliderPrimitive.Indicator className="h-full bg-primary select-none" />
            </SliderPrimitive.Track>
            <SliderPrimitive.Thumb
              aria-label={ariaLabel}
              className="relative block size-3 shrink-0 border border-foreground bg-background transition-colors outline-none select-none after:absolute after:-inset-2 hover:bg-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none"
            />
          </SliderPrimitive.Control>
        </SliderPrimitive.Root>
        {showTicks && (
          <div aria-hidden="true" className="flex h-1.5 w-full justify-between">
            {Array.from({ length: tickCount }, (_, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: tick marks are positional, order is the state
                key={index}
                data-tick
                className="h-full w-px bg-border"
              />
            ))}
          </div>
        )}
      </div>
      <span className="hud-value min-w-6 text-right text-sm tabular-nums">
        {format ? format(shown) : String(shown)}
      </span>
    </div>
  );
}
