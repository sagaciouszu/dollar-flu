import { BracketButton } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { eventKey } from "@/lib/event-key";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";

/** The next few arrivals the strip shows; the count carries the rest. */
const VISIBLE = 3;

/**
 * The arrival queue under the decision page: how many transmissions wait,
 * the next few oldest first (the queue is FIFO), and a go-to per row that
 * opens it in the dossier and drops it from the queue. DISMISS clears the
 * queue; the log keeps every event either way.
 */
export function QueueStrip() {
  const queue = useSandbox((s) => s.arrivalQueue);
  const closures = useSandbox((s) => s.threads.closures);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const dismissArrivals = useSandbox((s) => s.dismissArrivals);

  if (queue.length === 0 && closures.length === 0) {
    return (
      <p className="font-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
        Queue clear {"//"} no pending transmissions
      </p>
    );
  }

  const next = queue.slice(0, VISIBLE);
  return (
    <section aria-label="Arrival queue" className="flex flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2 font-data text-xs uppercase tracking-[0.14em]">
        <span className="hud-meta hud-value shrink-0 text-foreground">QUEUE</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{queue.length} PENDING</span>
        {queue.length > next.length && (
          <span className="min-w-0 truncate text-muted-foreground/70">
            {`NEXT ${next.length} OF ${queue.length}`}
          </span>
        )}
        {queue.length > 0 && (
          <BracketButton
            size="sm"
            variant="ghost"
            className="ml-auto shrink-0"
            onClick={dismissArrivals}
          >
            DISMISS
          </BracketButton>
        )}
      </div>
      <ol className="flex flex-col">
        {next.map((event) => {
          const meta = SEVERITY_META[event.severity];
          return (
            <li
              key={eventKey(event)}
              className="flex min-w-0 items-center gap-2 border-b border-border/60 py-1 last:border-b-0"
            >
              <span aria-hidden="true" className={cn("shrink-0 text-xs", meta.text)}>
                {meta.glyph}
              </span>
              <span className="sr-only">{meta.word}</span>
              <span className="hud-title min-w-0 flex-1 truncate text-sm font-semibold">
                {event.title}
              </span>
              <span className="shrink-0 font-data text-xs uppercase tracking-widest text-muted-foreground tabular-nums">
                {`D${event.day}`}
              </span>
              <BracketButton
                size="sm"
                variant="bracket"
                className="shrink-0"
                aria-label={`Open ${event.title}`}
                onClick={() => revealArrival(eventKey(event))}
              >
                OPEN
              </BracketButton>
            </li>
          );
        })}
      </ol>
      {closures.length > 0 && (
        <ul aria-label="Precluded transmissions" className="flex flex-col">
          {closures.map((entry) => (
            <li
              key={`${entry.id}-${entry.day}`}
              data-testid="queue-precluded"
              className="flex min-w-0 items-baseline gap-2 border-b border-border/60 py-1 font-data text-xs uppercase tracking-[0.14em] text-muted-foreground last:border-b-0"
            >
              <span aria-hidden="true" className="shrink-0">
                ✕
              </span>
              <span className="min-w-0 flex-1 truncate line-through decoration-muted-foreground/70">
                {entry.title}
              </span>
              <span className="shrink-0 tabular-nums">PRECLUDED D{entry.day}</span>
              <span className="min-w-0 max-w-40 truncate text-muted-foreground/70">
                {entry.cause ?? "no cause on file"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
