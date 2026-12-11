import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TickRule } from "./TickRule";

interface FrameProps extends Omit<ComponentProps<"section">, "title"> {
  title?: string;
  meta?: string;
  actions?: ReactNode;
  /**
   * Legacy stacked frame (the pre-kit shd/frame API): panels sit flush
   * against each other and the section carries the shd-panel gradient.
   * Kept so the dashboard and map screens that compose FramePanel children
   * keep their exact chrome; new code should use title/meta/actions.
   */
  stacked?: boolean;
  /** Legacy: drop the outer padding so the panel fills the frame edge to edge. */
  dense?: boolean;
  /** Accepted for API compatibility with the old ReUI frame; no effect. */
  variant?: "default" | "inverse" | "ghost";
  spacing?: "xs" | "sm" | "default" | "lg";
}

/**
 * Kit frame: a single hairline border with four corner brackets, an
 * optional title row (title, tick rule, meta, actions) and a body.
 * Presentation only - the caller owns body padding and layout. The legacy
 * stacked/dense form renders the same cornered section with the panel
 * gradient the older screens were built on.
 */
export function Frame({
  title,
  meta,
  actions,
  stacked,
  dense,
  variant,
  spacing,
  children,
  className,
  ...props
}: FrameProps) {
  void variant;
  void spacing;
  const legacy = stacked !== undefined || dense !== undefined;
  const showHeader = Boolean(title || meta || actions);
  return (
    <section
      className={cn(
        "relative flex flex-col border border-border",
        legacy && "shd-panel border-border/60 bg-card/40",
        stacked && "gap-0",
        legacy && (dense ? "p-0" : "p-1"),
        className,
      )}
      {...props}
    >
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

/** Legacy header row for screens composing FramePanel children. */
export function FrameHeader({ className, ...props }: ComponentProps<"header">) {
  return <header className={cn("shd-header flex flex-col px-3 py-1.5", className)} {...props} />;
}

/** Legacy inset panel: the bordered, filled body surface inside a Frame. */
export function FramePanel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative grow overflow-hidden border border-border/50 bg-card/60 p-3",
        className,
      )}
      {...props}
    />
  );
}
