import { BracketButton } from "@/components/shd/kit";
import { formatCompact } from "@/lib/series";
import { useSandbox } from "@/store/sandbox";

/** Direction in words: the sign never rides on colour alone. */
type SignWord = "UP" | "DOWN" | "FLAT";

function signOf(delta: number): SignWord {
  return delta > 0 ? "UP" : delta < 0 ? "DOWN" : "FLAT";
}

function signed(delta: number): string {
  if (delta === 0) return "0";
  return `${delta > 0 ? "+" : "-"}${formatCompact(Math.abs(delta))}`;
}

/** One metric: label, sign word, signed delta and (for the headline) its total. */
function DeltaStat({ label, delta, total }: { label: string; delta: number; total?: number }) {
  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <span className="hud-meta hud-meta-sub">{label}</span>
      <span className="text-foreground">{signOf(delta)}</span>
      <span className="tabular-nums text-foreground">
        {signed(delta)}
        {total === undefined ? null : (
          <span className="text-muted-foreground">{` ${formatCompact(total)}`}</span>
        )}
      </span>
    </span>
  );
}

function Separator() {
  return (
    <span aria-hidden="true" className="text-muted-foreground">
      {"//"}
    </span>
  );
}

/**
 * The post-step resolution report: one hairline line under the forecast with
 * what the resolved day changed - active cases (delta then running total),
 * hospitalised and dead deltas, the transmissions that arrived - plus the
 * follow-ups still pending and a dismiss action. It is a polite live region
 * rendered above the board, never a modal and never over the map.
 */
export function DayReport() {
  const lastStep = useSandbox((s) => s.lastStep);
  const day = useSandbox((s) => s.day);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const dismissStep = useSandbox((s) => s.dismissStep);
  const setRailTab = useSandbox((s) => s.setRailTab);
  // Scheduled effects still ahead of the run: the inbox owns their details.
  const pending = scheduled.filter((entry) => entry.dueDay > day).length;

  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {lastStep && (
        <section
          key={lastStep.day}
          aria-label="Day resolution"
          className="kit-anim-slide beat-report flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border border-border/60 px-2 py-1 font-data text-xs"
        >
          <span className="hud-meta hud-value shrink-0">{`T+${lastStep.day}`}</span>
          <Separator />
          <DeltaStat label="NEW CASES" delta={lastStep.activeDelta} total={lastStep.active} />
          <Separator />
          <DeltaStat label="HOSPITAL" delta={lastStep.hospitalizedDelta} />
          <Separator />
          <DeltaStat label="DEATHS" delta={lastStep.deathsDelta} />
          <Separator />
          <span className="flex items-center gap-1 whitespace-nowrap">
            <span className="tabular-nums text-foreground">{lastStep.newEvents}</span>
            <span className="hud-meta hud-meta-sub">
              {lastStep.newEvents === 1 ? "TRANSMISSION" : "TRANSMISSIONS"}
            </span>
          </span>
          {pending > 0 && (
            <>
              <Separator />
              <BracketButton variant="ghost" size="sm" onClick={() => setRailTab("inbox")}>
                {`PENDING ${pending}`}
              </BracketButton>
            </>
          )}
          <BracketButton variant="ghost" size="sm" className="ml-auto" onClick={dismissStep}>
            DISMISS
          </BracketButton>
        </section>
      )}
    </div>
  );
}
