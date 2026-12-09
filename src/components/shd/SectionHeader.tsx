import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { TickRule } from "@/components/shd/TickRule";

interface SectionHeaderProps {
  icon: LucideIcon;
  title: string;
  /** Context or controls, on the same line at the trailing edge. */
  right?: ReactNode;
  /** Terminal glyph before the icon; `▸` reads as an SHD prompt. */
  glyph?: string;
}

/**
 * The one heading pattern for every section: prompt glyph, accent icon,
 * condensed caps, a tick rule, then context in mono caps on the right.
 */
export function SectionHeader({ icon: Icon, title, right, glyph = "▸" }: SectionHeaderProps) {
  return (
    <div className="shd-header flex items-center gap-2 px-3 pt-2 pb-1">
      <span className="font-data text-xs text-primary" aria-hidden="true">
        {glyph}
      </span>
      <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <h2 className="shrink-0 font-display text-sm font-semibold uppercase tracking-wide">
        {title}
      </h2>
      <TickRule className="min-w-2 flex-1" />
      {right && (
        <div className="flex shrink-0 items-center gap-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
          {right}
        </div>
      )}
    </div>
  );
}
