import { ListChecks } from "lucide-react";
import { RunControls } from "@/components/dashboard/RunControls";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Timeline } from "@/components/dashboard/Timeline";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { Button } from "@/components/ui/button";
import { eventKey } from "@/lib/event-key";
import { INTERVENTION_LABELS } from "@/lib/labels";
import { trustBand } from "@/lib/trust";
import { directiveById } from "@/sim/directives";
import { useSandbox } from "@/store/sandbox";

/**
 * The operations deck: the command deck (objectives, active measures, run
 * controls) takes two thirds, the intel board the last third. It is where the
 * game actually happens, so it sits under the map rather than behind a menu.
 */
export function ResolutionCenter() {
  const events = useSandbox((s) => s.events);
  const directives = useSandbox((s) => s.directives);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const config = useSandbox((s) => s.config);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const openDossier = useSandbox((s) => s.openDossier);
  const toggleIntervention = useSandbox((s) => s.toggleIntervention);

  const issued = new Set(directives.map((entry) => entry.eventId));
  const objectives = events
    .filter(
      (event) =>
        event.day <= day &&
        event.level <= level &&
        (event.actions?.length ?? 0) > 0 &&
        !issued.has(event.id),
    )
    .slice(-5)
    .reverse();
  const measures = config.interventions.filter(
    (entry) => entry.startDay <= day && (entry.endDay === undefined || day < entry.endDay),
  );
  const recentOrders = [...directives].slice(-4).reverse();
  const trust = config.trust ?? 0.5;
  const band = trustBand(trust);
  const chapter = [...events].reverse().find((event) => event.chapter)?.chapter ?? "Prologue";

  return (
    <Frame stacked dense className="min-h-0 flex-1 overflow-hidden">
      <FrameHeader>
        <SectionHeading
          icon={ListChecks}
          title="Operations"
          right={<span>{objectives.length} open</span>}
        />
      </FrameHeader>
      <FramePanel className="grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-3">
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto lg:col-span-2">
          <section aria-label="Command deck" className="flex flex-col gap-2">
            <span className="hud-meta">Objectives</span>
            {objectives.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing actionable right now. Step the run to surface the next event.
              </p>
            ) : (
              objectives.map((event) => (
                <article key={eventKey(event)} className="border border-border/60 p-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <button
                      type="button"
                      className="text-left font-display text-xs font-semibold uppercase tracking-tight transition-colors hover:text-primary"
                      onClick={() => openDossier(eventKey(event))}
                    >
                      {event.title}
                    </button>
                    <span className="shrink-0 font-data text-xs text-muted-foreground">
                      D{event.day}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(event.actions ?? []).map((id) => {
                      const directive = directiveById(id);
                      return (
                        <Button
                          key={id}
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            issueDirective(id, {
                              eventId: event.id,
                              level: event.level,
                              patch: event.patch,
                            })
                          }
                        >
                          {directive.label}
                        </Button>
                      );
                    })}
                  </div>
                </article>
              ))
            )}
          </section>

          <section aria-label="Active measures" className="flex flex-col gap-1">
            <span className="hud-meta">Active measures</span>
            {measures.length === 0 ? (
              <p className="text-xs text-muted-foreground">No measures in force.</p>
            ) : (
              measures.map((entry) => (
                <div
                  key={entry.kind}
                  className="flex items-center justify-between gap-2 border-b border-border/30 py-0.5 text-xs"
                >
                  <span className="font-display uppercase tracking-tight">
                    {INTERVENTION_LABELS[entry.kind]}
                  </span>
                  <span className="font-data text-muted-foreground">
                    D{entry.startDay}
                    {entry.endDay ? `-${entry.endDay}` : ""} · {Math.round(entry.strength * 100)}%
                  </span>
                  <Button size="xs" variant="ghost" onClick={() => toggleIntervention(entry.kind)}>
                    Revoke
                  </Button>
                </div>
              ))
            )}
          </section>

          <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
            <RunControls />
            <Timeline />
          </div>
        </div>

        <aside
          aria-label="Intel board"
          className="flex min-h-0 flex-col gap-2 overflow-y-auto border-t border-border/60 pt-2 lg:border-t-0 lg:border-l lg:pl-3 lg:pt-0"
        >
          <span className="hud-meta">Intel board</span>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Chapter</span>
            <span className="font-display text-xs uppercase tracking-tight text-primary">
              {chapter}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              Recent orders
            </span>
            {recentOrders.length === 0 ? (
              <p className="text-xs text-muted-foreground">No directives issued.</p>
            ) : (
              recentOrders.map((order) => (
                <div key={order.key} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-display uppercase tracking-tight">
                    {order.label}
                  </span>
                  <span className="shrink-0 font-data text-muted-foreground">D{order.day}</span>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              Public trust
            </span>
            <div className="flex items-center gap-2">
              <span className="font-display text-xs uppercase tracking-tight">{band.label}</span>
              <div className="flex h-1 flex-1 gap-0.5" aria-hidden="true">
                {Array.from({ length: 8 }, (_, index) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length meter segments
                    key={index}
                    className={`h-full flex-1 ${index < Math.round(trust * 8) ? "bg-primary" : "bg-muted"}`}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Status</span>
            <span className="font-data text-xs">
              {measures.length} measures · {directives.length} orders
            </span>
          </div>
        </aside>
      </FramePanel>
    </Frame>
  );
}
