import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "@/components/shd/icons";
import {
  BracketButton,
  Dossier,
  HoldButton,
  Keycap,
  Prose,
  StatLine,
  StatusTag,
  TextLink,
} from "@/components/shd/kit";
import { previewDirective, rtPreview } from "@/lib/choice";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { statusOfSeverity } from "@/lib/status";
import { archiveById } from "@/sim/model/archive";
import type { EventRecord, EventSeverity } from "@/sim/types";
import { HOLD_STRAIN_COST, HOLD_TRUST_COST, resolutionOf, useSandbox } from "@/store/sandbox";

const ASSESSMENT: Record<EventSeverity, string> = {
  info: "informational - no immediate action required",
  warning: "conditions degrading - monitor and prepare",
  danger: "hostile conditions - immediate response advised",
  success: "situation improving - hold the line",
};

const LEVEL_LABEL = { 0: "WORLD", 1: "US", 2: "NYC" } as const;

/** Story turns that deserve weight even when they carry no order. */
const PIVOTAL_IDS = new Set([
  "index-cluster",
  "canon-index-cluster",
  "pandemic-first-export",
  "pandemic-pheic",
  "pandemic-declared",
  "us-emergency",
  "shd-activated",
  "nyc-emergency",
  "vaccine-trial-failure",
  "vaccine-retrial-success",
]);

/**
 * The order card for one event: every option's effect, cost, forecast and
 * exact Rt move, the hold rule for irreversible orders, the issued/held
 * stamp and the explicit do-nothing consequence. It is one full-width block
 * so the same anatomy serves the rail and the decision page hero.
 */
export function OrderCard({ event }: { event: EventRecord }) {
  const issueDirective = useSandbox((s) => s.issueDirective);
  const resolutions = useSandbox((s) => s.resolutions);
  const holdEvent = useSandbox((s) => s.holdEvent);
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const level = useSandbox((s) => s.level);

  // A displayed day behind the live engine day is a review of the past: the
  // order would land at the wrong point in the run, so the store refuses it.
  const reviewing = day < engine.day;
  const actions = event.actions ?? [];
  // The world level is intelligence only: no order surface, just the note.
  if (level === 0 || event.level === 0) {
    return (
      <p
        data-testid="read-only-note"
        className="border-t border-border/60 pt-2 font-data text-xs uppercase tracking-[0.14em] text-muted-foreground"
      >
        READ-ONLY {"//"} INTELLIGENCE
      </p>
    );
  }
  // Every action's anatomy is computed once: effect, cost, forecast, commitment.
  const previews = actions.map((id) => previewDirective(id, config));
  // Exact immediate Rt move per option, on the live US aggregate.
  const usState = engine.aggregate("US");
  const usPopulation = engine.tree.nodes.get("US")?.population ?? 1;
  const rtPreviews = actions.map((id) => rtPreview(id, config, engine.day, usState, usPopulation));
  const resolution = resolutionOf(resolutions, event.id);
  const issued = resolution?.kind === "order" ? resolution : undefined;
  const held = resolution?.kind === "hold";
  const window = responseWindow(event.day, event.deadlineDays, engine.day);
  const windowClosed = window?.closed ?? false;
  const orderClass =
    "h-auto min-h-7 min-w-0 shrink justify-start whitespace-normal px-0 py-1 text-left text-sm text-primary hover:text-primary";

  if (actions.length === 0 && !issued && !held && !reviewing) return null;

  return (
    <div
      data-testid="order-card"
      className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-2"
    >
      {actions.length > 0 && (
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1">
            <span className="hud-title text-sm font-semibold tracking-[0.2em] text-foreground uppercase">
              Your move
            </span>
            <span className="hud-meta hud-meta-sub">
              {issued ? "ORDER ISSUED" : held ? "HELD" : actions.length + " OPTIONS"}
            </span>
          </div>
          {window && (
            <div className="flex flex-wrap items-center gap-2">
              <StatusTag
                status={windowClosed ? "critical" : window.remainingDays <= 1 ? "alert" : "standby"}
              >
                {windowClosed
                  ? "WINDOW CLOSED"
                  : `RESPONSE WINDOW // ${window.remainingDays}D LEFT`}
              </StatusTag>
              <span className="text-xs text-muted-foreground">
                {windowClosed
                  ? "Orders can no longer be issued. The hold remains available."
                  : `Order by day ${window.deadlineDay}.`}
              </span>
            </div>
          )}
          {(issued !== undefined || held) && (
            <div className="flex items-center gap-2 py-2">
              <StatusTag status={issued ? "nominal" : "standby"}>
                {issued ? "ISSUED" : "HELD"}
              </StatusTag>
              <span className="hud-title min-w-0 truncate text-sm">
                {issued?.label ?? "No order"}
              </span>
            </div>
          )}
          {issued === undefined &&
            !held &&
            actions.map((id, actionIndex) => {
              const preview = previews[actionIndex];
              const rt = rtPreviews[actionIndex];
              const disabled =
                reviewing ||
                windowClosed ||
                issued !== undefined ||
                preview.disabledReason !== null;
              const issue = () => {
                // Close first: the post-decision step may auto-open a new
                // interrupt, which must not be closed with the old dossier.
                closeDossier();
                issueDirective(id, {
                  eventId: event.id,
                  level: event.level,
                  patch: event.patch,
                  day: event.day,
                  deadlineDays: event.deadlineDays,
                });
              };
              return (
                <div
                  key={id}
                  data-directive-id={id}
                  className="flex min-w-0 flex-col gap-1 border-b border-border/40 py-2 transition-colors last:border-b-0 hover:bg-primary/5"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-5 shrink-0 items-center justify-center border border-primary/50 font-data text-xs text-primary"
                    >
                      {actionIndex + 1}
                    </span>
                    {preview.permanent ? (
                      <HoldButton
                        variant="ghost"
                        size="sm"
                        className={orderClass}
                        data-hold-id={id}
                        disabled={disabled}
                        onConfirm={issue}
                        reason="A standing order changes the run's rules and cannot be re-decided. Hold to confirm."
                      >
                        {preview.label}
                      </HoldButton>
                    ) : (
                      <BracketButton
                        variant="ghost"
                        size="sm"
                        className={orderClass}
                        disabled={disabled}
                        onClick={issue}
                      >
                        {preview.label}
                      </BracketButton>
                    )}
                  </div>
                  <span className="flex min-w-0 flex-wrap gap-x-2 font-data text-xs uppercase tracking-widest">
                    <span className="text-foreground">{preview.effect}</span>
                    <span className="text-warning">{preview.cost}</span>
                    <span className="text-muted-foreground">{preview.forecast}</span>
                    {rt && (
                      <span className="text-muted-foreground">
                        RT {rt.before.toFixed(2)} {"→"}{" "}
                        <span className={rt.after < rt.before ? "text-success" : "text-warning"}>
                          {rt.after.toFixed(2)}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {preview.permanent
                      ? "Standing order - cannot be re-decided"
                      : "Measure - temporary, can be renewed or lifted"}
                  </span>
                  {preview.disabledReason && (
                    <span className="font-data text-xs uppercase tracking-widest text-warning">
                      {preview.disabledReason}
                    </span>
                  )}
                </div>
              );
            })}
          {reviewing && (
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Past day. Return to live to issue.
            </p>
          )}
        </div>
      )}

      {(issued || held || reviewing) && (
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag status={statusOfSeverity(event.severity)}>{event.severity}</StatusTag>
          {issued && <StatusTag status="nominal">Issued</StatusTag>}
          {held && <StatusTag status="standby">Held</StatusTag>}
          {reviewing && <StatusTag status="standby">Reviewing</StatusTag>}
        </div>
      )}

      {/* Doing nothing is only a choice when there is something else to
          choose. A read-only transmission is presented as the warning it is. */}
      {actions.length > 0 && issued === undefined && !held && (
        <div className="flex min-w-0 flex-col gap-1 border-t border-border/60 pt-1">
          <div className="flex items-center justify-between gap-2">
            <BracketButton
              variant="ghost"
              size="sm"
              className="h-auto min-h-7 min-w-0 shrink justify-start whitespace-normal px-0 py-1 text-left text-sm text-muted-foreground hover:text-foreground"
              disabled={reviewing || issued !== undefined || held}
              onClick={() => holdEvent(event.id)}
            >
              Do nothing
            </BracketButton>
            <Keycap>0</Keycap>
          </div>
          <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            No order {"//"} trust and strain still move {"//"} situation continues
          </span>
          <span className="text-xs text-muted-foreground">
            {"Consequence: trust -" +
              Math.round(HOLD_TRUST_COST * 100) +
              "%, strain +" +
              HOLD_STRAIN_COST +
              ". " +
              ASSESSMENT[event.severity] +
              ". The event is logged as held."}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * The dossier page for one event: severity, previous/next navigation, lore,
 * archive links, stats, related transmissions and, unless the caller places
 * the order card itself, the order block. It reads the run from the store so
 * the rail and the decision page hero share one body.
 */
export function DossierBody({
  event,
  showOrders = true,
  orderSlot,
  titleId,
}: {
  event: EventRecord;
  showOrders?: boolean;
  orderSlot?: ReactNode;
  titleId?: string;
}) {
  const events = useSandbox((s) => s.events);
  const openDossier = useSandbox((s) => s.openDossier);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const openArchive = useSandbox((s) => s.openArchive);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const play = useSandbox((s) => s.play);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);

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

  // Topic only: a chapter name would tell the player where they are in a story
  // the run is not following.
  const breadcrumb = event.topic;
  // Turning points are marked in-world as priority traffic, not labelled as plot.
  const pivotal = (event.actions?.length ?? 0) > 0 || PIVOTAL_IDS.has(event.id);
  const meta =
    "D" +
    event.day +
    " · " +
    event.severity +
    " · " +
    (event.patch ?? "aggregate") +
    (pivotal ? " · PRIORITY" : "");
  const attribution = breadcrumb || event.attribution || undefined;
  const archiveEntry = event.archiveId ? archiveById(event.archiveId) : undefined;

  return (
    <Dossier
      title={event.title}
      titleId={titleId}
      meta={meta}
      attribution={attribution}
      className={pivotal ? "border-l-2 border-primary/70 pl-2" : undefined}
      level={`LEVEL ${event.level}: ${LEVEL_LABEL[event.level] ?? "WORLD"}`}
    >
      {/* Pertinent read first: what happened, before any action or colour. */}
      <Prose text={event.body} />

      <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
        <span className="hud-meta text-foreground">Stakes</span>
        <span>{ASSESSMENT[event.severity]}.</span>
      </p>

      {showOrders && <OrderCard event={event} />}

      {event.lore && (
        <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
          <span className="hud-meta hud-meta-sub">
            {`Assessment // ${event.attribution ?? attribution ?? "ISAC"}`}
          </span>
          <p className="border-l border-border/60 pl-2 font-data text-xs text-muted-foreground">
            {event.lore}
          </p>
        </div>
      )}

      {archiveEntry && (
        <TextLink
          kind="archive"
          className="w-full flex-wrap items-baseline gap-x-1 border border-border/60 px-2 py-1 font-display text-xs tracking-wide hover:border-primary/60"
          onClick={() => {
            closeDossier();
            openArchive(event.archiveId);
          }}
        >
          <span className="font-data">{event.archiveId}</span>
          <span className="text-muted-foreground">{archiveEntry.title}</span>
        </TextLink>
      )}

      {event.stats !== undefined && event.stats.length > 0 && (
        <div className="flex flex-col gap-1">
          {event.stats.map((stat) => (
            <StatLine key={stat.label} label={stat.label} value={stat.value} />
          ))}
        </div>
      )}

      {related.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            Related transmissions
          </span>
          {related.map((entry) => (
            <TextLink
              key={eventKey(entry)}
              kind="dossier"
              className="items-baseline gap-2 text-xs"
              onClick={() => open(eventKey(entry))}
            >
              <span className="font-data text-muted-foreground">D{entry.day}</span>
              <span className="font-display uppercase tracking-tight">{entry.title}</span>
            </TextLink>
          ))}
        </div>
      )}

      {orderSlot}

      {/* One control bar, pinned to the bottom of the reading column. */}
      <div aria-hidden="true" className="h-10 shrink-0" />
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-border/60 bg-background/95 px-2 py-1 backdrop-blur">
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Previous event"
          disabled={!previous}
          onClick={() => previous && open(eventKey(previous))}
        >
          <ChevronLeft aria-hidden="true" /> Prev
        </BracketButton>
        {index >= 0 && (
          <span className="font-data text-xs tabular-nums text-muted-foreground">
            {index + 1} / {ordered.length}
          </span>
        )}
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Next event"
          disabled={!next}
          onClick={() => next && open(eventKey(next))}
        >
          Next <ChevronRight aria-hidden="true" />
        </BracketButton>
        <BracketButton
          size="sm"
          variant="bracket"
          className="ml-2"
          onClick={() => {
            closeDossier();
            play();
          }}
        >
          <Play aria-hidden="true" /> Resume
        </BracketButton>
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Dismiss dossier"
          onClick={closeDossier}
        >
          <X aria-hidden="true" />
        </BracketButton>
      </div>
    </Dossier>
  );
}

/**
 * The open event's decision page: the full dossier readout with the order
 * card at full width beneath it. The shell gives it the wide centre-left
 * column; the map and status keep the context column.
 */
export function EventHero({ event }: { event: EventRecord }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pb-1">
      <div data-measure="read" className="flex w-full max-w-[72ch] flex-col text-sm">
        <DossierBody
          event={event}
          showOrders={false}
          orderSlot={<OrderCard event={event} />}
          titleId="decision-title"
        />
      </div>
    </div>
  );
}
