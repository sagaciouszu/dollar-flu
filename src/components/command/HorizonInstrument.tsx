import { nextHorizon } from "@/lib/horizon";
import { ResourceGlyph } from "@/lib/resource-glyphs";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

/**
 * The permanent horizon line: days left in the run, and the next scheduled
 * thing (projected failure, measure ending, or transmission). One line, always
 * in the status column, so the clock ahead is never a surprise.
 */
export function HorizonInstrument() {
  const day = useSandbox((s) => s.day);
  const interventions = useSandbox((s) => s.config.interventions);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const { condition } = useSituationReadout();
  const next = nextHorizon({ day, interventions, scheduled, condition });
  const remaining = Math.max(0, HORIZON_DAYS - day);
  return (
    <div
      data-testid="horizon"
      className="flex min-w-0 items-center justify-between gap-2 font-data text-xs tracking-widest text-muted-foreground uppercase"
    >
      <span className="flex shrink-0 items-center gap-1">
        <ResourceGlyph concept="horizon" />
        Horizon <span className="text-foreground tabular-nums">{remaining}D</span>
      </span>
      <span className="min-w-0 truncate text-right">
        {next ? next.label + " " + next.days + "D" : "NO SCHEDULED EVENT"}
      </span>
    </div>
  );
}
