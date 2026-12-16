import { Biohazard } from "@/components/shd/icons";
import { activeOf } from "@/sim/aggregate";
import { useSandbox } from "@/store/sandbox";
import { dateFor, num } from "./periodChrome";
import { useSystems } from "./useSystems";

/**
 * The incident strip: the active incident, its live case and death counts,
 * and the one ISAC line. The line is the systems wall's own read, so the desk
 * never says the same thing twice.
 */
export function IncidentBar() {
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const config = useSandbox((s) => s.config);
  const { isac } = useSystems();
  const world = engine.aggregate("WORLD");
  const active = activeOf(world);
  const deaths = world.d;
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
      {isac && <span className="op-isac">{isac}</span>}
    </div>
  );
}
