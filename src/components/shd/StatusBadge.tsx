import type { ReactNode } from "react";
import { STATUS, type StatusKind } from "@/lib/status";

/** Terminal status tag - bracketed, glyph-led, colored by the status manifest. */
export function StatusBadge({
  status,
  pulse = false,
  children,
}: {
  status: StatusKind;
  /** Breathe the glyph (live state). Never pulses the text. */
  pulse?: boolean;
  children?: ReactNode;
}) {
  const entry = STATUS[status];
  return (
    <span
      className={`shd-status shd-status-${status} inline-flex items-center gap-1 border px-1.5 py-0.5 font-data text-xs uppercase tracking-widest`}
    >
      <span
        aria-hidden="true"
        className={pulse ? "animate-pulse motion-reduce:animate-none" : undefined}
      >
        {entry.glyph}
      </span>
      {children ?? entry.tag}
    </span>
  );
}
