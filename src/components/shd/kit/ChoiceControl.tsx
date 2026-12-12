import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/shd/icons";
import { cn } from "@/lib/utils";

export interface ChoiceControlOption {
  value: string;
  label: string;
}

export interface ChoiceControlProps {
  value: string;
  options: Array<ChoiceControlOption>;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

/**
 * The kit choice control on the Base UI Select anatomy (Root, Trigger,
 * Portal, Positioner, Popup, List, Item). The selected label sits between
 * a chevron on either side in a flat, square trigger - no rounded chrome.
 * Highlight state rides on the data-highlighted attribute from Base UI;
 * the chosen item carries a check glyph alongside its label.
 */
export function ChoiceControl({
  value,
  options,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel,
}: ChoiceControlProps) {
  return (
    <SelectPrimitive.Root
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(next);
      }}
    >
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-7 cursor-pointer items-center gap-1.5 border border-border bg-transparent px-2 text-sm whitespace-nowrap text-foreground transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
      >
        <ChevronLeftIcon
          data-chevron
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <SelectPrimitive.Value className="hud-value flex-1 text-left tabular-nums" />
        <ChevronRightIcon
          data-chevron
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          side="bottom"
          align="start"
          sideOffset={4}
          className="isolate z-50"
        >
          <SelectPrimitive.Popup className="max-h-(--available-height) min-w-36 overflow-y-auto border border-border bg-popover text-popover-foreground outline-none">
            <SelectPrimitive.List className="p-1">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="relative flex w-full cursor-pointer items-center gap-2 py-1 pr-2 pl-1.5 text-sm outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <SelectPrimitive.ItemText className="flex-1 whitespace-nowrap">
                    {option.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="flex size-4 shrink-0 items-center justify-center">
                    <CheckIcon aria-hidden="true" className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
