import { ChevronLeft, ChevronRight, Play, Radio, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { Button } from "@/components/ui/button";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { directiveById, directiveCost } from "@/sim/directives";
import type { EventSeverity } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const ASSESSMENT: Record<EventSeverity, string> = {
  info: "informational - no immediate action required",
  warning: "conditions degrading - monitor and prepare",
  danger: "hostile conditions - immediate response advised",
  success: "situation improving - hold the line",
};

/** Expanded intel for one event, floating over the rail so the map stays visible. */
export function EventDossier() {
  const events = useSandbox((s) => s.events);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const openDossier = useSandbox((s) => s.openDossier);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const play = useSandbox((s) => s.play);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const directives = useSandbox((s) => s.directives);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);

  // The dossier floats over the rail: move focus into it when it opens and
  // hand focus back to whatever opened it when it closes.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dossierEvent) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus?.();
  }, [dossierEvent]);

  const event = events.find((entry) => eventKey(entry) === dossierEvent);
  if (!event) return null;

  // A displayed day behind the live engine day is a review of the past: the
  // order would land at the wrong point in the run, so the store refuses it.
  const reviewing = day < engine.day;
  const actions = event.actions ?? [];
  const issued = directives.find((entry) => entry.eventId === event.id);

  const ordered = events
    .filter((entry) => entry.level <= level && entry.day <= day)
    .sort((a, b) => a.day - b.day);
  const index = ordered.findIndex((entry) => eventKey(entry) === eventKey(event));
  const previous = index > 0 ? ordered[index - 1] : undefined;
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined;

  const open = (id: string): void => {
    const target = events.find((entry) => eventKey(entry) === id);
    openDossier(id);
    if (target?.patch) {
      selectPatch(target.patch);
      setLevel(levelForRegion(target.patch));
    }
  };

  const related = events
    .filter(
      (entry) =>
        entry.day <= day &&
        eventKey(entry) !== eventKey(event) &&
        (entry.patch === event.patch || entry.severity === event.severity),
    )
    .slice(-4)
    .reverse();

  return (
    <div className="fixed inset-3 z-30 bg-background lg:absolute lg:inset-0 lg:z-20">
      <Frame
        ref={panelRef}
        stacked
        dense
        role="dialog"
        aria-label="ISAC dossier"
        tabIndex={-1}
        className="h-full overflow-hidden bg-card outline-none"
      >
        <FrameHeader>
          <SectionHeading
            icon={Radio}
            title="ISAC Dossier"
            right={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Dismiss dossier"
                onClick={closeDossier}
              >
                <X aria-hidden="true" />
              </Button>
            }
          />
        </FrameHeader>
        <FramePanel className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          <div className="flex flex-col gap-0.5">
            <span className="font-display text-base font-semibold uppercase tracking-tight">
              {event.title}
            </span>
            <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
              D{event.day} · {event.severity} · {event.patch ?? "aggregate"}
            </span>
            {(event.chapter || event.topic) && (
              <span className="font-data text-xs uppercase tracking-widest text-primary">
                {[event.chapter, event.topic].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>

          {index >= 0 && (
            <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
              <Button
                size="xs"
                variant="ghost"
                aria-label="Previous event"
                disabled={!previous}
                onClick={() => previous && open(eventKey(previous))}
              >
                <ChevronLeft aria-hidden="true" /> Prev
              </Button>
              <span className="font-data text-xs tabular-nums text-muted-foreground">
                {index + 1} / {ordered.length}
              </span>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Next event"
                disabled={!next}
                onClick={() => next && open(eventKey(next))}
              >
                Next <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          )}

          <p className="text-sm text-muted-foreground">{event.body}</p>
          {event.lore && (
            <p className="border-l border-border/60 pl-2 font-data text-xs italic text-muted-foreground">
              {event.lore}
            </p>
          )}
          {event.stats !== undefined && event.stats.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {event.stats.map((stat) => (
                <span
                  key={stat.label}
                  className="flex items-baseline gap-1 border border-border px-1 font-data text-xs"
                >
                  <span className="text-muted-foreground">{stat.label}</span>
                  {stat.value}
                </span>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            SHD assessment: {ASSESSMENT[event.severity]}.
          </p>

          {actions.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Directives
              </span>
              {!issued && (
                <p className="text-xs text-muted-foreground">
                  One directive per event. {actions.length > 1 ? "Choose once." : ""}
                </p>
              )}
              {actions.map((id) => {
                const directive = directiveById(id);
                const isIssued = issued?.directiveId === id;
                const locked = reviewing || issued !== undefined;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={locked}
                    title={reviewing ? "Return to live to issue" : undefined}
                    onClick={() =>
                      issueDirective(id, {
                        eventId: event.id,
                        level: event.level,
                        patch: event.patch,
                      })
                    }
                    className={`flex flex-col gap-0.5 border p-2 text-left transition-colors ${
                      locked
                        ? "cursor-not-allowed border-border/60 opacity-50"
                        : "border-border/60 hover:border-primary hover:text-primary"
                    } ${isIssued ? "border-primary/60 opacity-100" : ""}`}
                  >
                    <span className="flex items-baseline justify-between gap-2 font-display text-xs font-semibold uppercase tracking-tight">
                      {directive.label}
                      {isIssued && <span className="font-data text-primary">Issued</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">{directive.description}</span>
                    <span className="font-data text-xs uppercase tracking-widest text-muted-foreground/80">
                      {(directiveCost(directive).trust ?? 0) < 0
                        ? "Restores public trust"
                        : "Cost: public trust"}
                    </span>
                  </button>
                );
              })}
              {reviewing && (
                <p className="text-xs text-muted-foreground">Return to live to issue.</p>
              )}
            </div>
          )}

          {related.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Related transmissions
              </span>
              {related.map((entry) => (
                <button
                  key={eventKey(entry)}
                  type="button"
                  className="flex items-baseline gap-2 text-left text-xs transition-colors hover:text-primary"
                  onClick={() => open(eventKey(entry))}
                >
                  <span className="font-data text-muted-foreground">D{entry.day}</span>
                  <span className="font-display uppercase tracking-tight">{entry.title}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
            <span className="text-xs text-muted-foreground">
              Simulation paused while the dossier is open.
            </span>
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                closeDossier();
                play();
              }}
            >
              <Play aria-hidden="true" /> Resume
            </Button>
          </div>
        </FramePanel>
      </Frame>
    </div>
  );
}
