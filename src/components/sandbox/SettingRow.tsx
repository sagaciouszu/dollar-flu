import type { ReactNode } from "react";

interface SettingRowProps {
  label: ReactNode;
  /** Current value, shown in tabular numerals before the control. */
  value?: ReactNode;
  children?: ReactNode;
}

/**
 * The Division's settings grammar: label left, value and control right,
 * hairline separated, no boxes around either side.
 */
export function SettingRow({ label, value, children }: SettingRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 last:border-b-0">
      <span className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">{label}</span>
      <span className="flex shrink-0 items-center gap-2">
        {value !== undefined && <span className="font-data text-xs tabular-nums">{value}</span>}
        {children}
      </span>
    </div>
  );
}
