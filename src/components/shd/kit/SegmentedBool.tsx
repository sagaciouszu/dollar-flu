import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@/lib/utils";

export interface SegmentedBoolProps {
  value: boolean;
  onChange: (value: boolean) => void;
  labels?: [string, string];
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

/**
 * A boolean as two text words (On / Off by default): the first label is
 * the true word, the second the false word. The active word is warm white
 * with an underline and rides on data-active plus aria-pressed, so the
 * state is never colour alone; the inactive word is muted.
 */
export function SegmentedBool({
  value,
  onChange,
  labels = ["On", "Off"],
  disabled,
  className,
  "aria-label": ariaLabel,
}: SegmentedBoolProps) {
  const options = [
    { word: labels[0], selected: true },
    { word: labels[1], selected: false },
  ];
  return (
    // biome-ignore lint/a11y/useSemanticElements: the two text buttons are the control; a fieldset would add legend chrome the kit row does not carry
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("inline-flex items-center gap-2", className)}
    >
      {options.map((option) => {
        const active = option.selected === value;
        return (
          <ButtonPrimitive
            key={option.word}
            type="button"
            aria-pressed={active}
            data-active={active || undefined}
            disabled={disabled}
            onClick={() => onChange(option.selected)}
            className={cn(
              "hud-title cursor-pointer px-1 py-0.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              "data-active:underline data-active:decoration-2 data-active:underline-offset-4",
            )}
          >
            {option.word}
          </ButtonPrimitive>
        );
      })}
    </div>
  );
}
