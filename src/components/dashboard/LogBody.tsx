import { type ReactNode, useEffect, useRef, useState } from "react";
import type { TransmissionFeedEntry } from "@/components/shd/kit";
import { BracketButton, FeedFilter, TransmissionFeed } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { eventKey } from "@/lib/event-key";
import { directiveCostLine, filterFeed, mergeFeed } from "@/lib/feed";
import { levelForRegion } from "@/lib/regions";
import { cn } from "@/lib/utils";
import type { Level } from "@/sim/types";
import { ordersOf, useSandbox } from "@/store/sandbox";

const LEVEL_FILTERS: Array<{ id: Level | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: 0, label: "World" },
  { id: 1, label: "US" },
  { id: 2, label: "NYC" },
];

type SeverityFilter = "all" | "alerts" | "info";

export interface LogBodyProps {
  /** Virtualise the list once it is long; the caller must bound the height. */
  virtualize?: boolean;
  /**
   * A tape collapsed to a line on the smallest width: the filter strip yields
   * below sm so the feed keeps the height it has.
   */
  compact?: boolean;
  /** Action for the no-transmissions empty state; defaults to running the outbreak. */
  emptyAction?: ReactNode;
  className?: string;
}

/**
 * The transmission log body: merged feed, severity/level/topic filters and the
 * feed itself. The command rail's LOG tab and the decision page's log both
 * read the same stream with the same filter semantics.
 */
export function LogBody({
  virtualize = false,
  compact = false,
  emptyAction,
  className,
}: LogBodyProps = {}) {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const playing = useSandbox((s) => s.playing);
  const play = useSandbox((s) => s.play);
  const focusedEvent = useSandbox((s) => s.focusedEvent);
  const focusEvent = useSandbox((s) => s.focusEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [levelFilter, setLevelFilter] = useState<Level | "all">("all");
  const [topic, setTopic] = useState<string>("all");
  const feedRef = useRef<HTMLDivElement>(null);

  // The feed shows what has happened by the displayed day, not the future.
  const visible = mergeFeed(events, ordersOf(resolutions)).filter((entry) => {
    const entryLevel = entry.event?.level ?? entry.directive?.level ?? 0;
    return entryLevel <= level && entry.day <= day;
  });
  const alerts = visible.filter(
    (entry) => entry.event?.severity === "danger" || entry.event?.severity === "warning",
  ).length;
  const topics = [
    ...new Set(visible.flatMap((entry) => (entry.event?.topic ? [entry.event.topic] : []))),
  ];
  // A topic can scroll out of the window as the day moves; fall back to All.
  const activeTopic = topic !== "all" && topics.includes(topic) ? topic : "all";
  const shown = filterFeed(visible, { severity, level: levelFilter, topic: activeTopic });

  const focusedIndex = focusedEvent ? shown.findIndex((entry) => entry.key === focusedEvent) : -1;

  // Keep the focused event on screen when focus arrives from the map or dossier.
  // TransmissionFeed renders rows in entry order with no per-row ref, so the
  // focused row is located by its index in the shown entries.
  useEffect(() => {
    if (!focusedEvent || focusedIndex < 0) return;
    // Virtualised rows outside the window are not in the DOM; the feed
    // scrolls its virtualiser to the focused key instead.
    const row = [...(feedRef.current?.querySelectorAll("[data-entry-key]") ?? [])].find(
      (el) => el.getAttribute("data-entry-key") === focusedEvent,
    );
    row?.scrollIntoView({ block: "nearest" });
  }, [focusedEvent, focusedIndex]);

  const activate = (key: string) => {
    const entry = shown.find((candidate) => candidate.key === key);
    // Directive rows are informational only: firings of one event share the
    // base id (distinguished by repeatKey), so resolving a directive back to
    // an event could open the wrong firing. Event rows open themselves.
    if (entry?.directive) return;
    const event = entry?.event;
    if (!event) return;
    focusEvent(eventKey(event));
    if (event.patch) {
      selectPatch(event.patch);
      // Show the patch on the level that actually draws it.
      setLevel(levelForRegion(event.patch));
    }
    openDossier(eventKey(event));
  };

  const entries: TransmissionFeedEntry[] = shown.flatMap((entry): TransmissionFeedEntry[] => {
    if (entry.directive) {
      return [
        {
          key: entry.key,
          day: entry.day,
          severity: "info" as const,
          title: entry.directive.label,
          body: ["ORDER ISSUED", directiveCostLine(entry.directive.directiveId)]
            .filter(Boolean)
            .join(" // "),
          level: entry.directive.level,
          kind: "directive" as const,
        },
      ];
    }
    const event = entry.event;
    if (!event) return [];
    const stats = (event.stats ?? []).map((stat) => `${stat.label} ${stat.value}`).join(" · ");
    if (event.document) {
      return [
        {
          key: entry.key,
          day: entry.day,
          severity: event.severity,
          title: event.title,
          body: event.body,
          document: event.document,
          ...(stats ? { stats } : {}),
          ...(event.attribution === undefined ? {} : { attribution: event.attribution }),
          level: event.level,
          kind: "event" as const,
        },
      ];
    }
    const body = [event.body, stats].filter(Boolean).join("  ");
    return [
      {
        key: entry.key,
        day: entry.day,
        severity: event.severity,
        title: event.title,
        body,
        ...(event.attribution === undefined ? {} : { attribution: event.attribution }),
        level: event.level,
        kind: "event" as const,
      },
    ];
  });

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <div
        className={cn(
          "flex min-w-0 items-center gap-2 overflow-x-auto",
          compact && "max-[599px]:hidden",
        )}
      >
        <FeedFilter
          className="shrink-0"
          counts={{ all: visible.length, alerts, info: visible.length - alerts }}
          value={severity}
          onChange={setSeverity}
        />

        <div className="flex shrink-0 flex-wrap items-center font-data text-xs uppercase tracking-widest">
          {LEVEL_FILTERS.map((entry, index) => (
            <span key={entry.id} className="flex items-center">
              {index > 0 && <span className="px-1 text-muted-foreground/60">/</span>}
              <Button
                size="xs"
                variant="ghost"
                aria-pressed={levelFilter === entry.id}
                className={levelFilter === entry.id ? "text-primary" : "text-muted-foreground"}
                onClick={() => setLevelFilter(entry.id)}
              >
                {entry.label}
              </Button>
            </span>
          ))}
        </div>

        {topics.length > 1 && (
          <Select
            items={[
              { value: "all", label: "All topics" },
              ...topics.map((name) => ({ value: name, label: name })),
            ]}
            value={activeTopic}
            onValueChange={(value) => setTopic((value as string) ?? "all")}
          >
            <SelectTrigger size="sm" aria-label="Filter by topic" className="shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All topics</SelectItem>
              {topics.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="flex min-h-32 flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-tight">
            {visible.length === 0 ? "No transmissions logged" : "Nothing in this filter"}
          </p>
          <p className="text-xs text-muted-foreground">
            {visible.length === 0
              ? playing
                ? "Listening for the first transmission…"
                : "Nothing has happened yet."
              : "Switch back to All to see every entry."}
          </p>
          {visible.length === 0 &&
            (emptyAction ??
              (!playing && (
                <BracketButton size="sm" variant="bracket" onClick={play}>
                  Run outbreak
                </BracketButton>
              )))}
        </div>
      ) : (
        <div ref={feedRef} className="min-h-0 flex-1 overflow-y-auto">
          <TransmissionFeed
            entries={entries}
            onOpen={activate}
            virtualize={virtualize}
            focusKey={focusedEvent ?? undefined}
            className="h-full"
          />
        </div>
      )}
    </div>
  );
}
