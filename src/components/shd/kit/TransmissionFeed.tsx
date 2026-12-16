import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { EventDocumentKind } from "@/sim/model/documents";
import type { EventSeverity, Level } from "@/sim/types";
import { DocumentBody } from "./DocumentBody";

export interface TransmissionFeedEntry {
  key: string;
  day: number;
  severity: EventSeverity;
  title: string;
  body: string;
  document?: EventDocumentKind;
  stats?: string;
  /** The in-world source or the choice that caused this entry, on its own line. */
  attribution?: string;
  level: Level;
  kind: "event" | "directive";
}

export interface TransmissionFeedProps {
  entries: Array<TransmissionFeedEntry>;
  onOpen?: (key: string) => void;
  emptyAction?: ReactNode;
  /**
   * Window the list through @tanstack/react-virtual once it passes 100 rows.
   * The parent must bound the height; the feed owns the scroll container in
   * this mode so the virtualizer can measure it.
   */
  virtualize?: boolean;
  /** Entry that just received focus; the virtual window scrolls to it. */
  focusKey?: string;
  className?: string;
}

/** One severity language for the feed, the inbox, the arrival beat and the dossier. */
export const SEVERITY_META: Record<
  EventSeverity,
  { glyph: string; word: string; rail: string; text: string }
> = {
  info: { glyph: "●", word: "INFO", rail: "bg-info", text: "text-info" },
  warning: { glyph: "▲", word: "WARNING", rail: "bg-warning", text: "text-warning" },
  danger: { glyph: "■", word: "DANGER", rail: "bg-destructive", text: "text-destructive" },
  success: { glyph: "●", word: "SUCCESS", rail: "bg-success", text: "text-success" },
};

/** Above this many rows the feed renders a measured window instead of the full list. */
export const VIRTUAL_THRESHOLD = 100;

const rowClass = (fresh: boolean): string =>
  cn(
    "relative flex gap-2 border-b border-border py-2 pl-3 last:border-b-0",
    fresh && "kit-anim-flicker",
  );

/**
 * One transmission row's content: the semantic rail, day stamp, severity
 * glyph, sr-only severity word and the title/body stack. The list wrappers own
 * the <li> so the plain and virtual lists share exactly one row anatomy.
 */
function TransmissionRow({
  entry,
  onOpen,
}: {
  entry: TransmissionFeedEntry;
  onOpen?: (key: string) => void;
}) {
  const meta = SEVERITY_META[entry.severity];
  const titleClass = "hud-title text-left text-sm font-semibold";
  return (
    <>
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[2px]", meta.rail)} />
      <span className="hud-value shrink-0 pt-0.5 font-data text-xs text-muted-foreground tabular-nums">
        {`T${String(entry.day).padStart(3, "0")}`}
      </span>
      <span aria-hidden="true" className={cn("shrink-0 pt-0.5 text-xs", meta.text)}>
        {meta.glyph}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="sr-only">{entry.severity}</span>
        {onOpen && entry.kind !== "directive" ? (
          <ButtonPrimitive
            type="button"
            onClick={() => onOpen(entry.key)}
            className={cn(
              titleClass,
              "cursor-pointer underline decoration-dotted underline-offset-2 transition-colors outline-none hover:text-primary hover:decoration-solid focus-visible:ring-2 focus-visible:ring-ring/60",
            )}
          >
            {entry.title}
          </ButtonPrimitive>
        ) : (
          <span className={titleClass}>{entry.title}</span>
        )}
        {entry.document ? (
          <DocumentBody kind={entry.document} text={entry.body} />
        ) : entry.body ? (
          <span className="text-sm text-muted-foreground">{entry.body}</span>
        ) : null}
        {entry.stats ? (
          <span className="font-data text-xs text-muted-foreground">{entry.stats}</span>
        ) : null}
        {entry.attribution ? (
          <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            {entry.attribution}
          </span>
        ) : null}
      </div>
    </>
  );
}

function VirtualTransmissionFeed({
  entries,
  onOpen,
  focusKey,
  className,
}: {
  entries: Array<TransmissionFeedEntry>;
  onOpen?: (key: string) => void;
  focusKey?: string;
  className?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 64,
    overscan: 6,
    // First paint before the scroll container is measured (and jsdom, which
    // never measures): assume a rail-height viewport instead of rendering none.
    initialRect: { width: 0, height: 600 },
  });

  // A focused row may sit outside the mounted window; scroll the virtualiser
  // to its index instead of querying DOM that is not there.
  useEffect(() => {
    if (!focusKey) return;
    const index = entries.findIndex((entry) => entry.key === focusKey);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: "auto" });
  }, [focusKey, entries, virtualizer]);

  return (
    <div ref={scrollRef} data-virtualized="" className={cn("min-h-0 overflow-y-auto", className)}>
      <ul className="relative" style={{ height: `${virtualizer.getTotalSize()}px` }}>
        {virtualizer.getVirtualItems().map((item) => {
          const entry = entries[item.index];
          const fresh = item.index === 0;
          return (
            <li
              key={entry.key}
              ref={virtualizer.measureElement}
              data-index={item.index}
              data-entry-key={entry.key}
              data-fresh={fresh ? "" : undefined}
              data-severity={entry.severity}
              data-kind={entry.kind}
              data-level={entry.level}
              className={cn(rowClass(fresh), "absolute top-0 left-0 w-full")}
              style={{ transform: `translateY(${item.start}px)` }}
            >
              <TransmissionRow entry={entry} onOpen={onOpen} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The ISAC transmission log: a dense mono-stamped list. Each row is a mono
 * day stamp (T042), a severity glyph beside a 2px semantic rail, an
 * uppercase title and a muted body, separated by a hairline. The newest
 * row (entries[0], the feed's top) alone carries data-fresh and one 400ms
 * kit-anim-flicker; no row staggers, so a 200-entry feed stays cheap.
 * Severity rides in data attributes and as an sr-only word - state is
 * never colour alone. When onOpen is given an event title is a Base UI
 * Button, the keyboard path into the entry; directive titles stay plain
 * text (orders are informational, they open nothing). With virtualize set
 * and more than 100 entries, only the measured window is mounted.
 */
export function TransmissionFeed({
  entries,
  onOpen,
  emptyAction,
  virtualize = false,
  focusKey,
  className,
}: TransmissionFeedProps) {
  if (entries.length === 0) {
    return (
      <div className={cn("flex flex-col items-start gap-2 py-4", className)}>
        <p className="hud-title text-sm font-semibold">No transmissions logged</p>
        <p className="text-sm text-muted-foreground">Channel quiet. No traffic received.</p>
        {emptyAction}
      </div>
    );
  }

  if (virtualize && entries.length > VIRTUAL_THRESHOLD) {
    return (
      <VirtualTransmissionFeed
        entries={entries}
        onOpen={onOpen}
        focusKey={focusKey}
        className={className}
      />
    );
  }

  return (
    <ul className={cn("flex flex-col", className)}>
      {entries.map((entry, index) => (
        <li
          data-entry-key={entry.key}
          key={entry.key}
          data-fresh={index === 0 ? "" : undefined}
          data-severity={entry.severity}
          data-kind={entry.kind}
          data-level={entry.level}
          className={rowClass(index === 0)}
        >
          <TransmissionRow entry={entry} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}
