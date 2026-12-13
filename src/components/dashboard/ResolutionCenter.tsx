import { EventFeed } from "@/components/dashboard/EventFeed";
import { RunControls } from "@/components/dashboard/RunControls";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Timeline } from "@/components/dashboard/Timeline";
import { ListChecks, Radar, Radio } from "@/components/shd/icons";
import { Frame, FrameHeader, FramePanel, TickRule } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import { eventKey } from "@/lib/event-key";
import { INTERVENTION_LABELS } from "@/lib/labels";
import { trustBand } from "@/lib/trust";
import { directiveById } from "@/sim/directives";
import { resolveTrust } from "@/sim/resources";
import { PERMANENT_KINDS, useSandbox } from "@/store/sandbox";

/**
 * The operations strip under the map: the event log first, the command deck
 * second, the intel board last. It is where the game happens, so it sits in
 * the open rather than behind a menu.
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

  const visible = events.filter((event) => event.level <= level && event.day <= day);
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
  const chapter = [...events].reverse().find((event) => event.chapter)?.chapter ?? "Prologue";
  const trust = resolveTrust(config, "contact");
  const band = trustBand(trust);

  return (
    <div className="grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-3">
      <Frame stacked dense className="min-h-0 overflow-hidden">
        <FrameHeader>
          <SectionHeading icon={Radio} title="Event Log" right={<span>{visible.length}</span>} />
        </FrameHeader>
        <FramePanel className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2">
          <EventFeed />
        </FramePanel>
      </Frame>

      <Frame stacked dense className="min-h-0 overflow-hidden">
        <FrameHeader>
          <SectionHeading
            icon={ListChecks}
            title="Operations"
            right={<span>{objectives.length} open</span>}
          />
        </FrameHeader>
        <FramePanel className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          <section aria-label="Command deck" className="flex flex-col gap-2">
            <span className="hud-meta">Objectives</span>
            {objectives.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing actionable right now. Step the run to surface the next event.
              </p>
            ) : (
              objectives.map((event) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the title button inside is the keyboard path
                <article
                  key={eventKey(event)}
                  onClick={(click) => {
                    if ((click.target as HTMLElement).closest("button")) return;
                    openDossier(eventKey(event));
                  }}
                  className="cursor-pointer border border-border/60 p-2 transition-colors hover:border-primary/60"
                >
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
                  {PERMANENT_KINDS.has(entry.kind) ? (
                    <span className="font-data text-xs uppercase tracking-widest text-warning">
                      Permanent
                    </span>
                  ) : (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => toggleIntervention(entry.kind)}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))
            )}
          </section>

          <TickRule />
          <div className="flex flex-col gap-2">
            <RunControls />
            <Timeline />
          </div>
        </FramePanel>
      </Frame>

      <Frame stacked dense className="min-h-0 overflow-hidden">
        <FrameHeader>
          <SectionHeading icon={Radar} title="Intel" />
        </FrameHeader>
        <FramePanel className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Chapter</span>
            <span className="font-display text-xs uppercase tracking-tight text-primary">
              {chapter}
            </span>
          </div>
          <TickRule />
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
          <TickRule />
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
        </FramePanel>
      </Frame>
    </div>
  );
}
