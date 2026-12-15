import { useCallback, useEffect, useRef, useState } from "react";
import { BracketButton } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { eventKey } from "@/lib/event-key";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { PATCH_TREE, useLastArrival, useSandbox } from "@/store/sandbox";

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
  const arrival = useLastArrival();
  const clearArrival = useSandbox((s) => s.clearArrival);
  const openDossier = useSandbox((s) => s.openDossier);
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const remainingRef = useRef(ARRIVAL_BEAT_MS);
  const startedRef = useRef(0);
  const timedRef = useRef<string | null>(null);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovering || focused;
  const arrivalKey = arrival ? eventKey(arrival) : null;

  // Focus restoration: a keyboard user inside a beat that clears itself would
  // otherwise drop to the page body, so hand focus to the next action.
  const dismiss = useCallback(() => {
    const active = document.activeElement;
    if (ref.current && active instanceof HTMLElement && ref.current.contains(active)) {
      const main = document.getElementById("main");
      const next = document.querySelector<HTMLElement>('[aria-label="Advance day"]') ?? main;
      // The main landmark is a region, not a control: make it focusable only
      // for this hand-off so the keyboard path never falls to the body.
      if (next === main && main) main.tabIndex = -1;
      next?.focus();
    }
    clearArrival();
  }, [clearArrival]);

  useEffect(() => {
    if (!arrival || paused) return;
    // A new beat starts its full hold; a paused one keeps what it has left.
    if (timedRef.current !== arrivalKey) {
      timedRef.current = arrivalKey;
      remainingRef.current = ARRIVAL_BEAT_MS;
    }
    startedRef.current = Date.now();
    const timer = window.setTimeout(dismiss, remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedRef.current));
    };
  }, [arrival, arrivalKey, paused, dismiss]);

  if (!arrival) return null;
  const meta = SEVERITY_META[arrival.severity];
  const key = eventKey(arrival);
  const source = arrival.patch
    ? (PATCH_TREE.nodes.get(arrival.patch)?.name ?? arrival.patch)
    : "SHD NET";
  return (
    <section
      key={key}
      ref={ref}
      aria-label="Incoming transmission"
      onPointerEnter={() => setHovering(true)}
      onPointerLeave={() => setHovering(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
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
            dismiss();
            openDossier(eventKey(arrival));
          }}
        >
          OPEN
        </BracketButton>
        <BracketButton size="sm" variant="ghost" onClick={dismiss}>
          ACK
        </BracketButton>
      </span>
    </section>
  );
}
