import { Play, Radio, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { Button } from "@/components/ui/button";
import { levelForRegion } from "@/lib/regions";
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

  // The dossier floats over the rail: move focus into it when it opens and
  // hand focus back to whatever opened it when it closes.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dossierEvent) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus?.();
  }, [dossierEvent]);

  const event = events.find((entry) => entry.id === dossierEvent);
  if (!event) return null;

  const related = events
    .filter(
      (entry) =>
        entry.id !== event.id && (entry.patch === event.patch || entry.severity === event.severity),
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
          </div>
          <p className="text-sm text-muted-foreground">{event.body}</p>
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
          {related.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Related transmissions
              </span>
              {related.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="flex items-baseline gap-2 text-left text-xs hover:text-primary"
                  onClick={() => {
                    openDossier(entry.id);
                    if (entry.patch) {
                      selectPatch(entry.patch);
                      setLevel(levelForRegion(entry.patch));
                    }
                  }}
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
