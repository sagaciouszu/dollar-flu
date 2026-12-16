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
              <span className="wl-promise-title">
                {dueAbs <= headAbs ? entry.title : "RETURN SCHEDULED"}
              </span>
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
