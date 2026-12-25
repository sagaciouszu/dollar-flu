import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ConceptStatus = "adopt" | "keep" | "park" | "drop";

const STATUS: Record<ConceptStatus, { word: string; className: string }> = {
  adopt: { word: "ADOPTED", className: "text-success" },
  keep: { word: "KEEP", className: "text-info" },
  park: { word: "PARKED", className: "text-warning" },
  drop: { word: "DROPPED", className: "text-destructive" },
};

export interface LabSection {
  id: string;
  n: string;
  label: string;
}

/** The review's contents: one line per surface, numbered like a filed index. */
export function LabIndex({ items }: { items: LabSection[] }) {
  return (
    <nav
      aria-label="Concept review index"
      className="flex flex-col gap-2 border-y border-border py-3"
    >
      <p className="hud-meta hud-meta-sub">
        CONCEPT REVIEW · {items.length} SURFACES · EACH CONCEPT BUILT, NOT DESCRIBED
      </p>
      <ol className="flex list-none flex-wrap gap-x-5 gap-y-1 font-data text-xs">
        {items.map((item) => (
          <li key={item.id}>
            <a
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              href={`#${item.id}`}
            >
              <span className="text-primary">{item.n}</span> {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One surface of the game, with the question its concept pass must answer. */
export function Surface({
  id,
  n,
  title,
  decides,
  children,
}: {
  id: string;
  n: string;
  title: string;
  decides: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 border-t border-border pt-6"
    >
      <header className="flex flex-col gap-1">
        <p className="hud-meta hud-meta-sub">SURFACE {n}</p>
        <h2 id={`${id}-title`} className="hud-title text-lg font-semibold">
          {title}
        </h2>
        <p className="max-w-3xl text-sm text-muted-foreground">{decides}</p>
      </header>
      {children}
    </section>
  );
}

/**
 * One concept: a working variant of the surface, then its judged note. The
 * status word is the verdict the review records; the note says why.
 */
export function Concept({
  id,
  label,
  name,
  status,
  wide,
  children,
  wins,
  loses,
  verdict,
}: {
  id: string;
  label: string;
  name: string;
  status: ConceptStatus;
  wide?: boolean;
  children: ReactNode;
  wins: string;
  loses: string;
  verdict: string;
}) {
  const tag = STATUS[status];
  return (
    <article
      id={id}
      data-concept={id}
      aria-labelledby={`${id}-name`}
      className={cn(
        "flex min-w-0 flex-col gap-3 border border-border/70 p-3",
        wide && "md:col-span-2",
      )}
    >
      <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="hud-meta hud-meta-sub">{label}</span>
        <h3 id={`${id}-name`} className="hud-title text-sm font-semibold">
          {name}
        </h3>
        <span
          data-concept-status={status}
          className={cn(
            "ml-auto font-data text-xs tracking-widest uppercase [font-variant-numeric:tabular-nums]",
            tag.className,
          )}
        >
          [{tag.word}]
        </span>
      </header>
      <div className="min-w-0" data-concept-body="">
        {children}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border/50 pt-2 text-xs">
        <dt className="hud-meta hud-meta-sub">WINS</dt>
        <dd>{wins}</dd>
        <dt className="hud-meta hud-meta-sub">LOSES</dt>
        <dd>{loses}</dd>
        <dt className="hud-meta hud-meta-sub">VERDICT</dt>
        <dd>{verdict}</dd>
      </dl>
    </article>
  );
}

/** Concepts side by side at board width, stacked on a phone. */
export function ConceptRow({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">{children}</div>;
}
