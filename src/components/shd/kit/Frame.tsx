import type { ReactNode } from "react";
import { TickRule } from "@/components/shd/TickRule";
import { cn } from "@/lib/utils";

interface FrameProps {
  title?: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Kit frame: a single hairline border with four corner brackets, an
 * optional title row (title, tick rule, meta, actions) and a body.
 * Presentation only - the caller owns body padding and layout.
 */
export function Frame({ title, meta, actions, children, className }: FrameProps) {
  const showHeader = Boolean(title || meta || actions);
  return (
    <section className={cn("relative flex flex-col border border-border", className)}>
      <span className="shd-corner shd-corner-tl" aria-hidden="true" />
      <span className="shd-corner shd-corner-tr" aria-hidden="true" />
      <span className="shd-corner shd-corner-bl" aria-hidden="true" />
      <span className="shd-corner shd-corner-br" aria-hidden="true" />
      {showHeader && (
        <header className="shd-header flex items-center gap-2 px-3 py-2">
          {title && (
            <span className="hud-title min-w-0 truncate text-sm font-semibold">{title}</span>
          )}
          <TickRule className="min-w-2 flex-1" />
          {meta && <span className="hud-meta hud-value min-w-0 truncate">{meta}</span>}
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
