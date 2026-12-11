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
        "grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border px-3 py-2",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2 justify-self-start">{left}</div>
      <div className="flex items-center justify-self-center">{center}</div>
      <div className="flex items-center gap-2 justify-self-end">{right}</div>
    </header>
  );
}
