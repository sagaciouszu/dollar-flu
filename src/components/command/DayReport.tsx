import { BracketButton } from "@/components/shd/kit";
import { nextHorizon } from "@/lib/horizon";
import { formatCompact } from "@/lib/series";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";
import { SystemCallout } from "./SystemCallout";
import { TransmissionBanner } from "./TransmissionBanner";

/** Direction in words: the sign never rides on colour alone. */
type SignWord = "UP" | "DOWN" | "FLAT";

const SIGN_GLYPH: Record<SignWord, string> = { UP: "▲", DOWN: "▼", FLAT: "■" };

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

/** One metric: label, sign glyph and word, signed delta and (for the headline) its total. */
function DeltaStat({ label, delta, total }: { label: string; delta: number; total?: number }) {
  const sign = signOf(delta);
  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <span className="hud-meta hud-meta-sub">{label}</span>
      <span className={cn("flex items-center gap-0.5", signTone(delta))}>
        <span aria-hidden="true">{SIGN_GLYPH[sign]}</span>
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
 * cases (delta then running total), hospitalised and dead deltas, the
 * transmissions that arrived, the next horizon and a dismiss action. The beat
 * wrapper owns the single polite live region; this report is never a modal and
 * never over the map.
 */
export function DayReport() {
  const lastStep = useSandbox((s) => s.lastStep);
  const day = useSandbox((s) => s.day);
  const interventions = useSandbox((s) => s.config.interventions);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const dismissStep = useSandbox((s) => s.dismissStep);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const reduced = useReducedMotion();
  const { condition } = useSituationReadout();
  // Scheduled effects still ahead of the run: the inbox owns their details.
  const pending = scheduled.filter((entry) => entry.dueDay > day).length;
  const horizon = nextHorizon({ day, interventions, scheduled, condition });

  return (
    <>
      {lastStep && (
        <section
          key={lastStep.day}
          aria-label="Day resolution"
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border border-border/60 px-2 py-1 font-data text-xs",
            reduced ? null : "kit-anim-slide beat-report",
          )}
        >
          <span className="hud-meta hud-value shrink-0">{`T+${lastStep.day}`}</span>
          {lastStep.cause && (
            <>
              <Separator />
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="hud-meta hud-meta-sub">
                  {lastStep.cause.kind === "order" ? "ORDER" : "HOLD"}
                </span>
                <span className="text-foreground">{lastStep.cause.label}</span>
              </span>
            </>
          )}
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
          <Separator />
          <span className="flex min-w-0 items-center gap-1">
            <span className="hud-meta hud-meta-sub">NEXT</span>
            <span className="min-w-0 truncate text-foreground">
              {horizon ? `${horizon.label} ${horizon.days}D` : "NO SCHEDULED EVENT"}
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
  return (
    <div role="status" aria-live="polite" aria-atomic="false">
      <TransmissionBanner />
      <SystemCallout />
      <DayReport />
    </div>
  );
}
