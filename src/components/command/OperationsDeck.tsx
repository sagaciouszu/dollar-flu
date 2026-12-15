import { Keycap } from "@/components/shd/kit";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { directiveById } from "@/sim/directives";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";

/**
 * The operations deck: one hairline strip between the board and the keycaps.
 * Left is the selected region and the map level, centre the open dossier's
 * order shortcuts (1-3, mirrored by the App keyboard map), right the archive
 * and run menu. It is a strip, never a card - the deck adds no fill.
 */
export function OperationsDeck() {
  const selected = useSandbox((s) => s.selectedPatch);
  const level = useSandbox((s) => s.level);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const engine = useSandbox((s) => s.engine);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const lastStep = useSandbox((s) => s.lastStep);

  const event = events.find((entry) => eventKey(entry) === dossierEvent);
  // The world level is intelligence only: the deck offers no orders there.
  const world = level === 0 || event?.level === 0;
  const actions = world ? [] : (event?.actions ?? []).slice(0, 3);
  const window = event ? responseWindow(event.day, event.deadlineDays, engine.day) : null;
  const windowClosed = window?.closed ?? false;
  const regionName = selected ? (PATCH_TREE.nodes.get(selected)?.name ?? selected) : null;
  // The left block names whatever the deck is acting on: the selected region
  // first, or the open transmission when the event carries no patch.
  const context = regionName ?? event?.title ?? null;
  // The one line that answers "what am I supposed to do now?".
  const handled = event ? resolutions.some((entry) => entry.eventId === event.id) : false;
  const move =
    arrivalQueue.length > 0
      ? { label: `READ ${arrivalQueue.length} PENDING`, key: "NEXT" }
      : world
        ? { label: "ADVANCE THE DAY", key: "→" }
        : event && windowClosed && !handled
          ? { label: "WINDOW CLOSED · HOLD ONLY", key: "0" }
          : event && (event.actions?.length ?? 0) > 0 && !handled
            ? { label: "ISSUE ONE ORDER OR HOLD", key: "1-3 / 0" }
            : lastStep && lastStep.newEvents > 0
              ? { label: "REVIEW THE DAY", key: "CLICK" }
              : { label: "ADVANCE THE DAY", key: "→" };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 px-1 py-1">
      <div className="flex min-w-0 items-center gap-2 font-data text-xs uppercase tracking-[0.14em]">
        {context ? (
          <>
            <span className="truncate text-foreground">{context}</span>
            {regionName && <span className="shrink-0 text-muted-foreground">LEVEL {level}</span>}
          </>
        ) : (
          <span className="text-muted-foreground">SELECT A REGION OR TRANSMISSION</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1 font-data text-xs uppercase tracking-[0.14em] text-primary">
        {event &&
          actions.map((id, index) => (
            <span key={id} className="flex items-center gap-1">
              <Keycap>{String(index + 1)}</Keycap>
              <span>{directiveById(id).label}</span>
            </span>
          ))}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span className="hud-meta text-primary">Your move</span>
        <span className="hud-meta hud-value text-foreground">{move.label}</span>
        <Keycap>{move.key}</Keycap>
      </div>
    </div>
  );
}
