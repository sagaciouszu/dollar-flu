import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { EventSeverity, Level } from "@/sim/types";

export interface TransmissionFeedEntry {
  key: string;
  day: number;
  severity: EventSeverity;
  title: string;
  body: string;
  level: Level;
  kind: "event" | "directive";
}

export interface TransmissionFeedProps {
  entries: Array<TransmissionFeedEntry>;
  onOpen?: (key: string) => void;
  emptyAction?: ReactNode;
  className?: string;
}

const SEVERITY_META: Record<EventSeverity, { glyph: string; rail: string; text: string }> = {
  info: { glyph: "●", rail: "bg-info", text: "text-info" },
  warning: { glyph: "▲", rail: "bg-warning", text: "text-warning" },
  danger: { glyph: "■", rail: "bg-destructive", text: "text-destructive" },
  success: { glyph: "●", rail: "bg-success", text: "text-success" },
};

/**
 * The ISAC transmission log: a dense mono-stamped list. Each row is a mono
 * day stamp (T042), a severity glyph beside a 2px semantic rail, an
 * uppercase title and a muted body, separated by a hairline. The newest
 * row (entries[0], the feed's top) alone carries data-fresh and one 400ms
 * kit-anim-flicker; no row staggers, so a 200-entry feed stays cheap.
 * Severity rides in data attributes and as an sr-only word - state is
 * never colour alone. When onOpen is given an event title is a Base UI
 * Button, the keyboard path into the entry; directive titles stay plain
 * text (orders are informational, they open nothing).
 */
export function TransmissionFeed({
  entries,
  onOpen,
  emptyAction,
  className,
}: TransmissionFeedProps) {
  if (entries.length === 0) {
    return (
      <div className={cn("flex flex-col items-start gap-2 py-4", className)}>
        <p className="hud-title text-sm font-semibold">No transmissions logged</p>
        <p className="text-sm text-muted-foreground">Nothing has come in on this channel yet.</p>
        {emptyAction}
      </div>
    );
  }

  return (
    <ul className={cn("flex flex-col", className)}>
      {entries.map((entry, index) => {
        const meta = SEVERITY_META[entry.severity];
        const isNewest = index === 0;
        const titleClass = "hud-title text-left text-sm font-semibold";
        return (
          <li
            key={entry.key}
            data-fresh={isNewest ? "" : undefined}
            data-severity={entry.severity}
            data-kind={entry.kind}
            data-level={entry.level}
            className={cn(
              "relative flex gap-2 border-b border-border py-2 pl-3 last:border-b-0",
              isNewest && "kit-anim-flicker",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("absolute inset-y-0 left-0 w-[2px]", meta.rail)}
            />
            <span className="hud-value shrink-0 pt-0.5 font-data text-xs text-muted-foreground tabular-nums">
              {`T${String(entry.day).padStart(3, "0")}`}
            </span>
            <span aria-hidden="true" className={cn("shrink-0 pt-0.5 text-xs", meta.text)}>
              {meta.glyph}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="sr-only">{entry.severity}</span>
              {onOpen && entry.kind !== "directive" ? (
                <ButtonPrimitive
                  type="button"
                  onClick={() => onOpen(entry.key)}
                  className={cn(
                    titleClass,
                    "cursor-pointer transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60",
                  )}
                >
                  {entry.title}
                </ButtonPrimitive>
              ) : (
                <span className={titleClass}>{entry.title}</span>
              )}
              {entry.body ? (
                <span className="text-sm text-muted-foreground">{entry.body}</span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
