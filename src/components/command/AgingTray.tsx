import { BracketButton } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { type Slip, slipsOf } from "@/lib/aging";
import { activeFlags } from "@/lib/threads";
import { cn } from "@/lib/utils";
import { hourOf } from "@/sim/time";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

/** The tray's read of the run: every slip with its age, window and disposition. */
export function useSlips(): Slip[] {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openedEvents = useSandbox((s) => s.openedEvents);
  const day = useSandbox((s) => s.day);
  const engineDay = useSandbox((s) => s.engine.day);
  const level = useSandbox((s) => s.level);
  const hour = useWatch((s) => s.hour);
  return slipsOf({ events, resolutions, dossierEvent, openedEvents, day, engineDay, level, hour });
}

const DISP_TONE: Record<Slip["disposition"], string> = {
  UNREAD: "text-foreground",
  READ: "text-muted-foreground",
  OPEN: "text-primary",
  ESCALATED: "text-destructive",
  ISSUED: "text-success",
};

function windowWord(slip: Slip): string {
  if (slip.windowDays === null) return "NO WINDOW";
  if (slip.overdue) return "WINDOW CLOSED";
  return `${slip.remainingDays ?? 0}D LEFT`;
}

/** One slip: severity glyph, title, and the line that ages it. */
export function SlipRow({ slip, onOpen }: { slip: Slip; onOpen: () => void }) {
  const meta = SEVERITY_META[slip.event.severity];
  return (
    <button
      type="button"
      data-slip={slip.key}
      data-disp={slip.disposition}
      data-open={slip.disposition === "OPEN" ? "true" : undefined}
      data-overdue={slip.overdue ? "true" : undefined}
      onClick={onOpen}
      className={cn(
        "grid w-full min-w-0 grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2 border-b border-l-2 border-border/60 px-2.5 py-1.5 text-left transition-colors hover:bg-foreground/5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
        slip.disposition === "OPEN"
          ? "border-l-primary bg-foreground/[0.035]"
          : "border-l-transparent",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "row-span-2 pt-0.5 font-data text-xs leading-snug",
          slip.event.severity === "danger"
            ? "text-destructive"
            : slip.event.severity === "warning"
              ? "text-warning"
              : "text-muted-foreground",
        )}
      >
        {meta.glyph}
      </span>
      <span className="min-w-0 text-sm leading-snug text-foreground break-words">
        {slip.event.title}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 font-data text-xs text-muted-foreground">
        <span className="tracking-[0.04em]">REC {slip.received}</span>
        <span className={slip.overdue ? "text-destructive" : "text-primary"}>
          AGE {slip.ageHours}H
        </span>
        {slip.windowDays !== null && (
          <span aria-hidden="true" className="window-bar w-12 shrink-0">
            <i
              className={slip.overdue ? "bg-destructive" : undefined}
              style={{ width: `${Math.round(slip.spent * 100)}%` }}
            />
          </span>
        )}
        <span className="tracking-[0.04em]">{windowWord(slip)}</span>
        <span className={cn("ml-auto tracking-[0.1em] uppercase", DISP_TONE[slip.disposition])}>
          {slip.disposition}
        </span>
      </span>
    </button>
  );
}

function useSlipAction(): (slip: Slip) => void {
  const openDossier = useSandbox((s) => s.openDossier);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  return (slip) => {
    const queued = arrivalQueue.some((entry) => (entry.repeatKey ?? entry.id) === slip.key);
    if (queued) revealArrival(slip.key);
    else openDossier(slip.key);
  };
}

/**
 * The aging tray: the queue as slips, oldest first, each carrying its received
 * time, its age, its response window and its disposition. An unread slip past
 * its window escalates in place. Selecting a slip opens its file.
 */
export function AgingTray({ className }: { className?: string }) {
  const slips = useSlips();
  const act = useSlipAction();
  const openArchive = useSandbox((s) => s.openArchive);
  const escalated = slips.filter((slip) => slip.disposition === "ESCALATED").length;
  return (
    <section
      id="aging-tray"
      aria-label="Aging tray"
      className={cn("flex min-h-0 flex-col", className)}
    >
      <div className="wl-sec-head">
        <span>TRAY · UNANSWERED</span>
        <span className={escalated > 0 ? "wl-num text-destructive" : "wl-num"}>
          {escalated > 0 ? `${escalated} ESCALATED` : `${slips.length} ON FILE`}
        </span>
      </div>
      <div className="slips-grid flex min-h-0 flex-col overflow-y-auto">
        {slips.length === 0 ? (
          <div className="flex flex-col items-start gap-2 px-2.5 py-4">
            <span className="font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
              Tray clear
            </span>
            <p className="text-sm text-muted-foreground">
              No slip is waiting. The tape keeps the run's shape; the archive keeps what it filed.
            </p>
            <BracketButton size="sm" variant="bracket" onClick={() => openArchive()}>
              Open archive
            </BracketButton>
          </div>
        ) : (
          slips.map((slip) => <SlipRow key={slip.key} slip={slip} onOpen={() => act(slip)} />)
        )}
      </div>
      <PromiseQueue />
    </section>
  );
}

/**
 * The promised returns under the slips: each scheduled transmission with its
 * hour, how far ahead it is, and GO to open it at that hour. A promise an
 * order has precluded is struck in place, with the gate that closed it named.
 */
export function PromiseQueue() {
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const hour = useWatch((s) => s.hour);
  const openReturn = useWatch((s) => s.openReturn);
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  const headAbs = day * 24 + hour;
  const ahead = scheduled
    .map((entry) => {
      const precluded =
        (entry.requiresFlag !== undefined && !active.has(entry.requiresFlag)) ||
        (entry.excludesFlag !== undefined && active.has(entry.excludesFlag));
      return { entry, precluded, dueAbs: entry.dueDay * 24 + hourOf(entry) };
    })
    .sort((a, b) => a.dueAbs - b.dueAbs);
  return (
    <div className="wl-promises">
      <div className="wl-sec-head">
        <span>PROMISES</span>
        <span className="wl-num">{ahead.length} AHEAD</span>
      </div>
      {ahead.length === 0 ? (
        <div className="wl-empty">
          <span>NONE</span>
          <span>NO THREAD OPEN</span>
        </div>
      ) : (
        ahead.map(({ entry, precluded, dueAbs }) => {
          const left = dueAbs - headAbs;
          const countdown = left <= 0 ? "DUE" : left < 24 ? `${left}H` : `${Math.ceil(left / 24)}D`;
          return (
            <div key={entry.id} className="wl-promise" data-precluded={precluded || undefined}>
              <span className="wl-dia" aria-hidden="true">
                ◇
              </span>
              <b>
                D{String(entry.dueDay).padStart(3, "0")} · {String(hourOf(entry)).padStart(2, "0")}
                :00
              </b>
              <span className="wl-promise-title">{entry.title}</span>
              <span className="wl-countdown">{precluded ? "PRECLUDED" : countdown}</span>
              {!precluded && (
                <button
                  type="button"
                  className="wl-go"
                  onClick={() => openReturn(`return-${entry.id}`, entry.flagId)}
                >
                  GO
                </button>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

/**
 * The compact tray strip: the oldest slip's pressure in one pinned line below
 * the console breakpoint, where the full tray sits further down the stack.
 */
export function AgingStrip({ className }: { className?: string }) {
  const slips = useSlips();
  const act = useSlipAction();
  const oldest = slips.find((slip) => slip.disposition !== "ISSUED") ?? slips[0];
  if (oldest === undefined) return null;
  const unread = slips.filter((slip) => slip.disposition === "UNREAD").length;
  return (
    <button
      type="button"
      data-testid="aging-strip"
      aria-label={`Open the oldest slip: ${oldest.event.title}, ${oldest.ageDays} days old`}
      onClick={() => {
        act(oldest);
      }}
      className={cn(
        "flex w-full min-w-0 items-center gap-2 border-b border-border bg-card px-3 py-1.5 text-left font-data text-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <span className="shrink-0 text-muted-foreground">
        TRAY <b className="font-normal text-foreground">{unread}</b>
      </span>
      <span className="min-w-0 flex-1 truncate text-foreground">{oldest.event.title}</span>
      <span className={oldest.overdue ? "shrink-0 text-destructive" : "shrink-0 text-primary"}>
        {oldest.ageDays}D
      </span>
      {oldest.windowDays !== null && (
        <span aria-hidden="true" className="window-bar w-10 shrink-0">
          <i
            className={oldest.overdue ? "bg-destructive" : undefined}
            style={{ width: `${Math.round(oldest.spent * 100)}%` }}
          />
        </span>
      )}
    </button>
  );
}
