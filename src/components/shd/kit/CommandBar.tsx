import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CommandBarProps {
  left: ReactNode;
  center?: ReactNode;
  right: ReactNode;
  className?: string;
}

/**
 * The kit command bar: a CSS grid pinning its slots to the three edges
 * (left, centre, right) over a bottom hairline. The centre cell always
 * renders so the right slot stays pinned when centre is absent.
 */
export function CommandBar({ left, center, right, className }: CommandBarProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-border px-2 py-1 sm:px-3 sm:py-2",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">{left}</div>
      <div className="flex min-w-0 flex-1 items-center justify-center">{center}</div>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{right}</div>
    </header>
  );
}
