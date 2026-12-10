import { CircleCheck, ClipboardList, Info, Layers, OctagonX, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { eventKey } from "@/lib/event-key";
import { filterFeed, mergeFeed } from "@/lib/feed";
import { levelForRegion } from "@/lib/regions";
import type { EventSeverity, Level } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const SEVERITY_META: Record<
  EventSeverity,
  {
    border: string;
    badge: "info-light" | "warning-light" | "destructive-light" | "success-light";
    Icon: typeof Info;
  }
> = {
  info: { border: "border-l-info", badge: "info-light", Icon: Info },
  warning: { border: "border-l-warning", badge: "warning-light", Icon: TriangleAlert },
  danger: { border: "border-l-destructive", badge: "destructive-light", Icon: OctagonX },
  success: { border: "border-l-success", badge: "success-light", Icon: CircleCheck },
};

const LEVEL_LABEL = { 0: "WORLD", 1: "US", 2: "NYC" } as const;

const LEVEL_FILTERS: Array<{ id: Level | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: 0, label: "World" },
  { id: 1, label: "US" },
  { id: 2, label: "NYC" },
];

type SeverityFilter = "all" | "alerts" | "info";

export function EventFeed() {
  const events = useSandbox((s) => s.events);
  const directives = useSandbox((s) => s.directives);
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

  // The feed shows what has happened by the displayed day, not the future.
  const visible = mergeFeed(events, directives).filter((entry) => {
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
  const topKey = shown[0]?.key ?? null;
  const [newKey, setNewKey] = useState<string | null>(null);
  const previousTop = useRef<string | null>(null);
  const focusedRow = useRef<HTMLLIElement | null>(null);

  // Keep the focused event on screen when focus arrives from the map or dossier.
  useEffect(() => {
    if (!focusedEvent) return;
    focusedRow.current?.scrollIntoView({ block: "nearest" });
  }, [focusedEvent]);

  useEffect(() => {
    if (topKey && previousTop.current && topKey !== previousTop.current) {
      setNewKey(topKey);
      const timer = setTimeout(() => setNewKey(null), 2500);
      previousTop.current = topKey;
      return () => clearTimeout(timer);
    }
    previousTop.current = topKey;
  }, [topKey]);

  const severityFilters: Array<{
    id: SeverityFilter;
    label: string;
    count: number;
    Icon: typeof Info;
  }> = [
    { id: "all", label: "All", count: visible.length, Icon: Layers },
    { id: "alerts", label: "Alerts", count: alerts, Icon: TriangleAlert },
    { id: "info", label: "Info", count: visible.length - alerts, Icon: Info },
  ];

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center font-data text-xs uppercase tracking-widest">
        {severityFilters.map((entry, index) => (
          <span key={entry.id} className="flex items-center">
            {index > 0 && <span className="px-1 text-muted-foreground/60">/</span>}
            <Button
              size="xs"
              variant="ghost"
              aria-pressed={severity === entry.id}
              className={severity === entry.id ? "text-primary" : "text-muted-foreground"}
              onClick={() => setSeverity(entry.id)}
            >
              {entry.label} <span className="tabular-nums">{entry.count}</span>
            </Button>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center font-data text-xs uppercase tracking-widest">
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

      {topics.length > 0 && (
        <Select
          items={[
            { value: "all", label: "All topics" },
            ...topics.map((name) => ({ value: name, label: name })),
          ]}
          value={activeTopic}
          onValueChange={(value) => setTopic((value as string) ?? "all")}
        >
          <SelectTrigger size="sm" aria-label="Filter by topic">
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

      {shown.length === 0 ? (
        <div className="flex min-h-32 flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-tight">
            {visible.length === 0 ? "No transmissions logged" : "Nothing in this filter"}
          </p>
          <p className="text-xs text-muted-foreground">
            {visible.length === 0
              ? playing
                ? "Listening for the first event…"
                : "Nothing has happened yet."
              : "Switch back to All to see every entry."}
          </p>
          {visible.length === 0 && !playing && (
            <Button size="xs" variant="outline" onClick={play}>
              Run outbreak
            </Button>
          )}
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {shown.map((entry) => {
            const directive = entry.directive;
            if (directive) {
              return (
                <li
                  key={entry.key}
                  className="flex flex-col gap-1 border-l-2 border-l-primary pl-2"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Badge variant="primary-light" className="shrink-0 self-center">
                      <ClipboardList aria-hidden="true" />
                      ORDER ISSUED
                    </Badge>
                    <span className="font-data text-xs text-muted-foreground">D{entry.day}</span>
                    <span className="font-display text-sm font-semibold uppercase tracking-tight">
                      {directive.label}
                    </span>
                    {entry.key === newKey ? (
                      <Badge variant="primary-light" className="ml-auto">
                        New
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="ml-auto">
                        {LEVEL_LABEL[directive.level] ?? "WORLD"}
                      </Badge>
                    )}
                  </div>
                </li>
              );
            }
            const event = entry.event;
            if (!event) return null;
            const meta = SEVERITY_META[event.severity];
            const Icon = meta.Icon;
            const activate = () => {
              focusEvent(eventKey(event));
              if (event.patch) {
                selectPatch(event.patch);
                // Show the patch on the level that actually draws it.
                setLevel(levelForRegion(event.patch));
              }
              openDossier(eventKey(event));
            };
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the title button inside is the keyboard path
              <li
                key={entry.key}
                ref={eventKey(event) === focusedEvent ? focusedRow : undefined}
                onClick={(click) => {
                  if ((click.target as HTMLElement).closest("button")) return;
                  activate();
                }}
                className={`flex cursor-pointer flex-col gap-1 border-l-2 pl-2 transition-colors hover:bg-muted/20 ${meta.border} ${
                  eventKey(event) === focusedEvent ? "bg-muted/40 ring-1 ring-primary/40" : ""
                }`}
              >
                <div className="flex items-baseline gap-2">
                  <Badge variant={meta.badge} size="xs" className="shrink-0 self-center">
                    <Icon className="size-3" aria-hidden="true" />
                    <span className="sr-only">{event.severity}</span>
                  </Badge>
                  <span className="font-data text-xs text-muted-foreground">D{event.day}</span>
                  <button
                    type="button"
                    className="text-left font-display text-sm font-semibold uppercase tracking-tight hover:text-primary"
                    onClick={activate}
                  >
                    {event.title}
                  </button>
                  {entry.key === newKey ? (
                    <Badge variant="primary-light" className="ml-auto">
                      New
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="ml-auto">
                      {LEVEL_LABEL[event.level] ?? "WORLD"}
                    </Badge>
                  )}
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">{event.body}</p>
                {event.stats && event.stats.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {event.stats.map((stat) => (
                      <span
                        key={stat.label}
                        className="flex items-baseline gap-1 border border-border px-1 font-data text-xs"
                      >
                        <span className="uppercase text-muted-foreground">{stat.label}</span>
                        <span className="tabular-nums">{stat.value}</span>
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
