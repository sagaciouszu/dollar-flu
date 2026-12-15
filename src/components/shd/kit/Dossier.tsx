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
  /**
   * The card state triad from the Rogue kit: active is one accent rule,
   * inactive is the opacity ladder, and each is named for assistive tech.
   */
  state?: "normal" | "active" | "inactive";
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
  state = "normal",
}: DossierProps) {
  const stateWord = state === "active" ? "Active" : state === "inactive" ? "Inactive" : null;
  return (
    <section
      data-state={state === "normal" ? undefined : state}
      aria-current={state === "active" ? "true" : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-3",
        state === "active" && "border-l-2 border-primary pl-2",
        state === "inactive" && "opacity-50",
        className,
      )}
    >
      {stateWord && <span className="sr-only">{stateWord}</span>}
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
