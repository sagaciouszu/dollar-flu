import { CircleCheck, Info, Layers, OctagonX, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { levelForRegion } from "@/lib/regions";
import type { EventSeverity } from "@/sim/types";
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

type FeedFilter = "all" | "alerts" | "info";

export function EventFeed() {
  const events = useSandbox((s) => s.events);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const playing = useSandbox((s) => s.playing);
  const play = useSandbox((s) => s.play);
  const focusedEvent = useSandbox((s) => s.focusedEvent);
  const focusEvent = useSandbox((s) => s.focusEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const [filter, setFilter] = useState<FeedFilter>("all");

  // The feed shows what has happened by the displayed day, not the future.
  const visible = events.filter((event) => event.level <= level && event.day <= day);
  const alerts = visible.filter(
    (event) => event.severity === "danger" || event.severity === "warning",
  ).length;
  const isInfo = (event: { severity: EventSeverity }) =>
    event.severity === "info" || event.severity === "success";
  const shown = visible
    .filter((event) =>
      filter === "all" ? true : filter === "info" ? isInfo(event) : !isInfo(event),
    )
    .slice()
    .reverse();
  const topId = shown[0]?.id ?? null;
  const [newId, setNewId] = useState<string | null>(null);
  const previousTop = useRef<string | null>(null);

  useEffect(() => {
    if (topId && previousTop.current && topId !== previousTop.current) {
      setNewId(topId);
      const timer = setTimeout(() => setNewId(null), 2500);
      previousTop.current = topId;
      return () => clearTimeout(timer);
    }
    previousTop.current = topId;
  }, [topId]);

  const filters: Array<{ id: FeedFilter; label: string; count: number; Icon: typeof Info }> = [
    { id: "all", label: "All", count: visible.length, Icon: Layers },
    { id: "alerts", label: "Alerts", count: alerts, Icon: TriangleAlert },
    { id: "info", label: "Info", count: visible.length - alerts, Icon: Info },
  ];

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center font-data text-xs uppercase tracking-widest">
        {filters.map((entry, index) => (
          <span key={entry.id} className="flex items-center">
            {index > 0 && <span className="px-1 text-muted-foreground/60">/</span>}
            <Button
              size="xs"
              variant="ghost"
              aria-pressed={filter === entry.id}
              className={filter === entry.id ? "text-primary" : "text-muted-foreground"}
              onClick={() => setFilter(entry.id)}
            >
              {entry.label} <span className="tabular-nums">{entry.count}</span>
            </Button>
          </span>
        ))}
      </div>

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
          {shown.map((event) => {
            const meta = SEVERITY_META[event.severity];
            const Icon = meta.Icon;
            return (
              <li
                key={event.id}
                className={`flex flex-col gap-1 border-l-2 pl-2 ${meta.border} ${
                  event.id === focusedEvent ? "bg-muted/40 ring-1 ring-primary/40" : ""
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
                    className="font-display text-left text-sm font-semibold uppercase tracking-tight hover:text-primary"
                    onClick={() => {
                      if (event.id === focusedEvent) {
                        openDossier(event.id);
                        return;
                      }
                      focusEvent(event.id);
                      if (event.patch) {
                        selectPatch(event.patch);
                        // Show the patch on the level that actually draws it.
                        setLevel(levelForRegion(event.patch));
                      }
                    }}
                  >
                    {event.title}
                  </button>
                  {event.id === newId ? (
                    <Badge variant="primary-light" className="ml-auto">
                      New
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="ml-auto">
                      {LEVEL_LABEL[event.level] ?? "WORLD"}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{event.body}</p>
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
