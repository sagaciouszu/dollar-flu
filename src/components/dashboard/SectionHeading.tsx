import type { ReactNode } from "react";
import type { LucideIcon } from "@/components/shd/icons";

interface SectionHeadingProps {
  icon: LucideIcon;
  title: string;
  /** Context or controls, on the same line at the trailing edge. */
  right?: ReactNode;
}

/**
 * The one heading pattern for every section, following the SHD interface
 * language: a single line of condensed caps with an accent icon, context in
 * plain mono caps on the right - no boxed badges, no second line.
 */
export function SectionHeading({ icon: Icon, title, right }: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex min-w-0 items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wide">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{title}</span>
      </h2>
      {right && (
        <div className="flex shrink-0 items-center gap-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
          {right}
        </div>
      )}
    </div>
  );
}
