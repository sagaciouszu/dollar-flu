import { type KeyboardEvent, useId, useMemo, useRef, useState } from "react";
import { BracketButton, Keycap, StatusTag, TickRule } from "@/components/shd/kit";
import { type ForecastItem, type ForecastKind, forecastNextDay } from "@/lib/forecast";
import { formatCompact } from "@/lib/series";
import { statusOfSeverity } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";

/** The strip stays one line while idle: five items at most, the rest behind +N MORE. */
const MAX_VISIBLE = 5;

/** Kind glyphs share the terminal's geometric vocabulary, never colour alone. */
const KIND_GLYPH: Record<ForecastKind, string> = {
  capacity: "▤",
  cash: "$",
  deaths: "†",
  measure: "◷",
  thread: "↩",
  event: "◆",
};

const SEVERITY_WORD: Record<ForecastItem["severity"], string> = {
  info: "INFO",
  warning: "WARNING",
  danger: "DANGER",
  success: "SUCCESS",
};

/** Capacity ranges are percentage points; every other range is a count. */
function rangeLabel(item: ForecastItem): string | null {
  if (!item.range) return null;
  const [low, high] = item.range;
  return item.kind === "capacity"
    ? `${Math.round(low)}–${Math.round(high)}%`
    : `${formatCompact(low)}–${formatCompact(high)}`;
}

/**
 * The next-day resolution strip under the command bar: what advancing the day
 * will resolve, in forecast order, so stepping is a read-then-commit action
 * instead of a gamble. One item expands at a time (focus, click or keyboard);
 * the detail row carries the reason and the projected range. The strip never
 * blocks the map - it is a single hairline line until an item opens.
 */
export function ResolutionStrip() {
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const history = useSandbox((s) => s.history);
  const threads = useSandbox((s) => s.threads);
  const stepPrimary = useSandbox((s) => s.stepPrimary);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const [expanded, setExpanded] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const detailId = useId();

  const items = useMemo(() => {
    const snapshot = history.at(day);
    if (!snapshot) return [];
    return forecastNextDay({
      day,
      config,
      snapshot,
      previous: history.at(day - 1),
      pending: threads.scheduled,
    });
  }, [day, config, history, threads]);

  const visible = items.slice(0, MAX_VISIBLE);
  const hidden = items.length - visible.length;
  const expandedItem = visible.find((item) => item.id === expanded) ?? null;

  // Left/right walk the strip; focusing an item is what expands it, so the
  // keyboard and the pointer land in the same state.
  const onItemKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + delta + visible.length) % visible.length;
    listRef.current?.querySelectorAll<HTMLButtonElement>("[data-resolution-item]")[next]?.focus();
  };

  return (
    <section
      aria-label="Next day resolutions"
      className="flex flex-col gap-1 border border-border/60 px-2 py-1"
    >
      {items.length === 0 ? (
        <BracketButton
          variant="ghost"
          size="sm"
          className="hud-meta self-start"
          onClick={stepPrimary}
        >
          NO QUEUED RESOLUTIONS <span aria-hidden="true">{"//"}</span> ADVANCE DAY
        </BracketButton>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-2">
            <span className="hud-meta hud-value shrink-0">{`NEXT DAY // ${items.length} QUEUED`}</span>
            <TickRule className="min-w-2 flex-1" />
            <Keycap className="shrink-0">←→</Keycap>
          </div>
          <div className="flex min-w-0 items-start gap-2">
            <ol
              ref={listRef}
              aria-label="Queued resolutions"
              className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1"
            >
              {visible.map((item, index) => {
                const open = expanded === item.id;
                return (
                  <li key={item.id} className="flex min-w-0 flex-col">
                    <button
                      type="button"
                      data-resolution-item
                      aria-expanded={open}
                      aria-controls={`${detailId}-detail`}
                      onClick={() => setExpanded(item.id)}
                      onFocus={() => setExpanded(item.id)}
                      onKeyDown={(event) => onItemKeyDown(event, index)}
                      className={cn(
                        "flex min-w-0 items-center gap-1.5 border px-1.5 py-0.5 text-left transition-colors",
                        open
                          ? "border-primary/60 text-foreground"
                          : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 shrink-0 text-center font-data text-xs"
                      >
                        {KIND_GLYPH[item.kind]}
                      </span>
                      <span className="hud-title min-w-0 truncate text-xs">{item.label}</span>
                      {item.value && (
                        <span className="shrink-0 font-data text-xs tabular-nums text-foreground">
                          {item.value}
                        </span>
                      )}
                      <StatusTag status={statusOfSeverity(item.severity)}>
                        {SEVERITY_WORD[item.severity]}
                      </StatusTag>
                    </button>
                  </li>
                );
              })}
            </ol>
            {hidden > 0 && (
              <BracketButton
                variant="ghost"
                size="sm"
                className="hud-meta shrink-0"
                onClick={() => setRailTab("log")}
              >
                {`+${hidden} MORE`}
              </BracketButton>
            )}
          </div>
          {expandedItem && (
            <div
              id={`${detailId}-detail`}
              className="flex flex-col gap-0.5 border-t border-border/40 pt-1 text-xs text-muted-foreground"
            >
              <p>
                <span className="hud-meta mr-1 text-foreground">{expandedItem.label}</span>
                {expandedItem.detail}
              </p>
              {rangeLabel(expandedItem) && (
                <p className="font-data text-xs text-foreground">
                  RANGE {rangeLabel(expandedItem)}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
