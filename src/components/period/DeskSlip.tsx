import { useState } from "react";
import { loadSlipsSeen, saveSlipSeen } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

/** The opening week the slips teach in; after it the briefing is the reference. */
export const SLIP_DAYS = 7;

type SlipId = "read" | "weigh" | "remember";

const SLIPS: Array<{ id: SlipId; verb: string; text: string }> = [
  {
    id: "read",
    verb: "Read",
    text: "Severity and source first, the page second. Keep the numbers, let the adjectives go. Some of it is hard to read. Read it anyway.",
  },
  {
    id: "weigh",
    verb: "Weigh",
    text: "What it buys, what it costs, how long it takes, what it does to Rt. If you can't say all four out loud, don't give it.",
  },
  {
    id: "remember",
    verb: "Remember",
    text: "Choices come back: a follow-up, a promise, a closed door. The door is still yours to answer for.",
  },
];

/**
 * The opening-week slips: one teaching note at a time, pinned to the file
 * dock, each shown only when its subject first appears and dismissed for
 * good. The briefing stays the reference; this is the moment-of-need copy.
 */
export function DeskSlip() {
  const day = useSandbox((s) => s.day);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const threads = useSandbox((s) => s.threads);
  const [seen, setSeen] = useState<Set<string>>(() => loadSlipsSeen());

  const open = dossierEvent
    ? events.find((entry) => (entry.repeatKey ?? entry.id) === dossierEvent)
    : undefined;
  const ready: Record<SlipId, boolean> = {
    read: open !== undefined,
    weigh: (open?.actions?.length ?? 0) > 0,
    remember: threads.scheduled.length > 0 || threads.promises.length > 0,
  };
  const slip = SLIPS.find((entry) => ready[entry.id] && !seen.has(entry.id));
  if (day > SLIP_DAYS || slip === undefined) return null;

  const dismiss = (): void => {
    saveSlipSeen(slip.id);
    setSeen(loadSlipsSeen());
  };
  return (
    <aside
      data-testid="desk-slip"
      aria-label="Desk tip"
      className="mb-2 flex min-w-0 items-baseline gap-2 border border-border/60 px-2 py-1 font-data text-xs"
    >
      {/* Full-strength ink: the kit's hud-meta dims to ~0.54 alpha, which axe
          rightly fails at 12px. */}
      <span className="shrink-0 font-display text-xs uppercase tracking-[0.14em] text-foreground">
        {slip.verb.toUpperCase()}
      </span>
      <p className="min-w-0 flex-1 text-muted-foreground">{slip.text}</p>
      <button
        type="button"
        aria-label="Dismiss tip"
        onClick={() => {
          dismiss();
          // The slip may be the last one and unmount; keep focus in the dock.
          document.getElementById("file")?.focus();
        }}
        className="shrink-0 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        ✕
      </button>
    </aside>
  );
}
