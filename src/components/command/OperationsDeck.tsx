import { BracketButton, HoldButton, Keycap } from "@/components/shd/kit";
import { previewDirective } from "@/lib/choice";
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
  const directives = useSandbox((s) => s.directives);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const config = useSandbox((s) => s.config);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const lastStep = useSandbox((s) => s.lastStep);
  const heldEvents = useSandbox((s) => s.heldEvents);

  const event = events.find((entry) => eventKey(entry) === dossierEvent);
  const actions = (event?.actions ?? []).slice(0, 3);
  const reviewing = day < engine.day;
  const window = event ? responseWindow(event.day, event.deadlineDays, engine.day) : null;
  const windowClosed = window?.closed ?? false;
  const issued = event ? directives.some((entry) => entry.eventId === event.id) : false;
  const regionName = selected ? (PATCH_TREE.nodes.get(selected)?.name ?? selected) : null;
  // The left block names whatever the deck is acting on: the selected region
  // first, or the open transmission when the event carries no patch.
  const context = regionName ?? event?.title ?? null;
  // The one line that answers "what am I supposed to do now?".
  const handled = event
    ? directives.some((entry) => entry.eventId === event.id) || heldEvents.has(event.id)
    : false;
  const move =
    arrivalQueue.length > 0
      ? { label: `READ ${arrivalQueue.length} PENDING`, key: "NEXT" }
      : event && windowClosed && !handled
        ? { label: "RESPONSE WINDOW CLOSED", key: "0" }
        : event && (event.actions?.length ?? 0) > 0 && !handled
          ? { label: "ISSUE ONE ORDER OR HOLD", key: "1-3 / 0" }
          : lastStep && lastStep.newEvents > 0
            ? { label: "REVIEW THE DAY", key: "LOG" }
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

      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1">
        {event &&
          actions.map((id, index) => {
            const directive = directiveById(id);
            const preview = previewDirective(id, config);
            const disabled = reviewing || windowClosed || issued || preview.disabledReason !== null;
            const issue = () =>
              issueDirective(id, {
                eventId: event.id,
                level: event.level,
                patch: event.patch,
                day: event.day,
                deadlineDays: event.deadlineDays,
              });
            const label = (
              <>
                <Keycap>{String(index + 1)}</Keycap>
                {directive.label}
              </>
            );
            // A permanent order commits only through the hold control; the
            // keycap still shows the shortcut that reaches it.
            return preview.permanent ? (
              <HoldButton
                key={id}
                variant="ghost"
                size="sm"
                className="text-primary"
                data-hold-id={id}
                disabled={disabled}
                onConfirm={issue}
                reason="A standing order changes the run's rules for good and cannot be taken back. Hold to confirm."
              >
                {label}
              </HoldButton>
            ) : (
              <BracketButton
                key={id}
                variant="ghost"
                size="sm"
                className="text-primary"
                disabled={disabled}
                onClick={issue}
              >
                {label}
              </BracketButton>
            );
          })}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span className="hud-meta text-primary">Your move</span>
        <span className="hud-meta hud-value text-foreground">{move.label}</span>
        <Keycap>{move.key}</Keycap>
      </div>
    </div>
  );
}
