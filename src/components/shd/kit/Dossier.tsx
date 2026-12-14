import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DossierProps {
  title: string;
  /** When set, the title is a focus target for a decision that just opened. */
  titleId?: string;
  meta?: string;
  attribution?: string;
  level?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * The spectator dossier stack: title, meta line, attribution, the orange
 * action row, then the level block, with the body (lore, stats, related
 * entries) last. The title wraps long strings instead of overflowing its
 * rail. Plain text blocks separated by hairlines - no card, no fill.
 */
export function Dossier({
  title,
  titleId,
  meta,
  attribution,
  level,
  actions,
  children,
  className,
}: DossierProps) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className="hud-title text-xl leading-tight font-semibold break-words"
        >
          {title}
        </h2>
        {meta && <p className="hud-meta hud-value">{meta}</p>}
        {attribution && <p className="hud-meta">{attribution}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {level && (
        <div className="flex flex-col gap-2">
          <div className="shd-rule" aria-hidden="true" />
          <p className="hud-meta hud-value">{level}</p>
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </section>
  );
}
