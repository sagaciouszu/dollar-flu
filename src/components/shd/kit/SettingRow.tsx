import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SettingRowProps {
  label: string;
  hint?: string;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * The kit settings row: label left (with an optional muted hint under it),
 * control right, hairline between rows. No boxes around either side.
 * A disabled row dims by opacity only (data-disabled) - the label and
 * control stay readable; disabling the control itself is the caller job.
 */
export function SettingRow({ label, hint, disabled, children, className }: SettingRowProps) {
  return (
    <div
      data-disabled={disabled || undefined}
      className={cn(
        "flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0",
        disabled && "opacity-50",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-foreground">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}
