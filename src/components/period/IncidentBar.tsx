import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { Biohazard } from "@/components/shd/icons";
import { nextHorizon } from "@/lib/horizon";
import { activeOf } from "@/sim/aggregate";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { dateFor, num, pad3 } from "./periodChrome";

/**
 * The incident strip: the active incident, its live case and death counts,
 * and the one ISAC line. The line is the condition's own read, never a
 * separate copy of the numbers beside it.
 */
export function IncidentBar() {
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const config = useSandbox((s) => s.config);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const { condition, deaths, rt, hospitalLoad } = useSituationReadout();
  const active = activeOf(engine.aggregate("WORLD"));
  const next = nextHorizon({
    day,
    interventions: config.interventions,
    scheduled,
    condition,
  });
  const horizon = next ? day + next.days : HORIZON_DAYS;
  const isac =
    `Rt ${rt.toFixed(2)} · ward ${Math.round(hospitalLoad * 100)}% · ` +
    `${condition.cause ?? "no single cause named"} · next horizon D${pad3(horizon)}`;
  return (
    <div className="op-incident">
      <span className="op-sev">
        <Biohazard className="op-ico op-sm" aria-hidden="true" /> Active incident
      </span>
      <span>
        <b>DOLLAR FLU</b> · NEW YORK CITY · P1 · {dateFor(config.startDate, day)}
      </span>
      <span className="ib-num">
        <b>{num(active)}</b> ACTIVE · <b>{num(deaths)}</b> DEAD
      </span>
      <span className="op-isac">{isac}</span>
    </div>
  );
}
