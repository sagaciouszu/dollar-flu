import { useEffect } from "react";
import { BracketButton } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { eventKey } from "@/lib/event-key";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";

/** How long one arrival beat holds before the desk clears it. */
export const ARRIVAL_BEAT_MS = 6000;

/**
 * The arrival beat: one stamped transmission bar for the newest arrival -
 * INCOMING // severity glyph and word // source - with a single ISAC line,
 * an OPEN that takes the player to the dossier, and an ACK. It is a beat,
 * never a row: it clears itself, and the queue and the log keep the record.
 * Severity always rides as a glyph and a word, never colour alone.
 */
export function TransmissionBanner() {
  const arrival = useSandbox((s) => s.lastArrival);
  const clearArrival = useSandbox((s) => s.clearArrival);
  const openDossier = useSandbox((s) => s.openDossier);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!arrival) return;
    const timer = window.setTimeout(clearArrival, ARRIVAL_BEAT_MS);
    return () => window.clearTimeout(timer);
  }, [arrival, clearArrival]);

  if (!arrival) return null;
  const meta = SEVERITY_META[arrival.severity];
  const key = eventKey(arrival);
  const source = arrival.patch ?? "SHD NET";
  return (
    <section
      key={key}
      aria-label="Incoming transmission"
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border border-border/60 px-2 py-1 font-data text-xs uppercase tracking-[0.14em]",
        reduced ? null : "kit-anim-flicker beat-callout",
      )}
    >
      <span className="hud-meta hud-value shrink-0 text-foreground">INCOMING</span>
      <span aria-hidden="true" className="text-muted-foreground/60">
        {"//"}
      </span>
      <span className={cn("flex shrink-0 items-center gap-1", meta.text)}>
        <span aria-hidden="true">{meta.glyph}</span>
        {meta.word}
      </span>
      <span aria-hidden="true" className="text-muted-foreground/60">
        {"//"}
      </span>
      <span className="hud-value shrink-0 text-muted-foreground">{source}</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        <span className="text-foreground">ISAC</span>
        {" // "}
        {arrival.title}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <BracketButton
          size="sm"
          variant="bracket"
          onClick={() => {
            clearArrival();
            openDossier(key);
          }}
        >
          OPEN
        </BracketButton>
        <BracketButton size="sm" variant="ghost" onClick={clearArrival}>
          ACK
        </BracketButton>
      </span>
    </section>
  );
}
