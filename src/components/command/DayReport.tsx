import { BracketButton } from "@/components/shd/kit";
import { type ResourceConcept, ResourceGlyph } from "@/lib/resource-glyphs";
import { formatCompact } from "@/lib/series";
import { shiftTime } from "@/lib/shift";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { hourOf } from "@/sim/time";
import { useLastArrival, useSandbox } from "@/store/sandbox";
import { SystemCallout } from "./SystemCallout";

/** Direction in words: the sign never rides on colour alone. */
type SignWord = "UP" | "DOWN" | "FLAT";

function signOf(delta: number): SignWord {
  return delta > 0 ? "UP" : delta < 0 ? "DOWN" : "FLAT";
}

function signed(delta: number): string {
  if (delta === 0) return "0";
  return `${delta > 0 ? "+" : "-"}${formatCompact(Math.abs(delta))}`;
}

function signTone(delta: number): string {
  return delta > 0 ? "text-destructive" : delta < 0 ? "text-success" : "text-muted-foreground";
}

/** One metric: its glyph, label, sign word, signed delta and (for the headline) the total. */
function DeltaStat({
  label,
  delta,
  total,
  concept,
}: {
  label: string;
  delta: number;
  total?: number;
  concept: ResourceConcept;
}) {
  const sign = signOf(delta);
  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <ResourceGlyph concept={concept} />
      <span className="hud-meta hud-meta-sub">{label}</span>
      <span className={cn("flex items-center gap-0.5", signTone(delta))}>
        <span>{sign}</span>
      </span>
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
 * what the resolved day changed - the order or hold that advanced it, active
 * cases (delta then running total), hospitalized and dead deltas, the
 * transmissions that arrived and a dismiss action. The beat
 * wrapper owns the single polite live region; this report is never a modal and
 * never over the map.
 */
export function DayReport() {
  const lastStep = useSandbox((s) => s.lastStep);
  const day = useSandbox((s) => s.day);
  const threads = useSandbox((s) => s.threads);
  const dismissStep = useSandbox((s) => s.dismissStep);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const reduced = useReducedMotion();
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  // Scheduled effects still ahead that can still arrive: the inbox owns their details.
  const pending = threads.scheduled.filter(
    (entry) => entry.dueDay > day && !isReturnPrecluded(entry, active),
  ).length;

  return (
    <>
      {lastStep && (
        <section
          key={lastStep.day}
          aria-label="Day resolution"
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-dotted border-border px-2.5 py-0.5 font-data text-xs",
            reduced ? null : "kit-anim-slide beat-report",
          )}
        >
          <span className="hud-meta hud-value shrink-0">
            {`D${lastStep.day} ${shiftTime(lastStep.day, lastStep.hour)}`}
          </span>
          {lastStep.cause && (
            <>
              <Separator />
              <span className="flex items-center gap-1 whitespace-nowrap">
                {lastStep.cause.kind === "order" && (
                  <span className="hud-meta hud-meta-sub">ORDER</span>
                )}
                <span className="text-foreground">{lastStep.cause.label}</span>
              </span>
            </>
          )}
          <Separator />
          <DeltaStat
            label="ACTIVE (NET)"
            delta={lastStep.activeDelta}
            total={lastStep.active}
            concept="activeCases"
          />
          <Separator />
          <DeltaStat label="HOSPITALIZED" delta={lastStep.hospitalizedDelta} concept="beds" />
          <Separator />
          <DeltaStat label="DEATHS" delta={lastStep.deathsDelta} concept="deaths" />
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
    </>
  );
}

/**
 * The day beat: arrival stamp, ISAC callout and resolution report in that
 * order, inside one polite live region so a resolved day is one announcement,
 * not three. The map sweep is the beat's first frame and lives over the map.
 */
export function DayBeat() {
  const lastArrival = useLastArrival();
  const lastCallout = useSandbox((s) => s.lastCallout);
  const lastStep = useSandbox((s) => s.lastStep);
  // Announce a summary, not the controls: a live region holding buttons
  // interrupts itself with their labels.
  const summary = [
    lastArrival
      ? `${lastArrival.title} at ${shiftTime(lastArrival.day, hourOf(lastArrival))}`
      : null,
    lastCallout?.text,
    lastStep ? `Day ${lastStep.day} resolved at ${shiftTime(lastStep.day, lastStep.hour)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-1">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {summary}
      </p>
      <SystemCallout />
      <DayReport />
    </div>
  );
}
