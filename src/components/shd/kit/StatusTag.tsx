import type { ReactNode } from "react";
import { STATUS, type StatusKind } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * Kit status tag: the badge replacement. Always a glyph plus the word -
 * state is never colour alone - coloured by the existing shd-status-*
 * recipes and exposed as data-status for styling and tests.
 */
export function StatusTag({ status, children }: { status: StatusKind; children: ReactNode }) {
  return (
    <span
      data-status={status}
      className={cn(
        "shd-status",
        `shd-status-${status}`,
        "inline-flex items-center gap-1 border px-1.5 py-0.5 font-data text-xs uppercase tracking-widest",
      )}
    >
      <span aria-hidden="true">{STATUS[status].glyph}</span>
      {children}
    </span>
  );
}
