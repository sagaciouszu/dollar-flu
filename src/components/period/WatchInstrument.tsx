import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { runGoals } from "@/lib/goals";
import { unrestOf } from "@/lib/unrest";
import { ConditionGlyph, conditionLevel } from "./PeriodHead";

/**
 * The watch instrument: what the dock shows when no file is open. The
 * condition line, the reproduction number and the two standing goals, all
 * from the same derivation the status rail reads. It projects the run and
 * never advances it.
 */
export function WatchInstrument() {
  const { condition, hospitalLoad, activeShare, rt, strain, trustGovernment, guardStrength } =
    useSituationReadout();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, guardStrength }).score;
  const goals = runGoals({ hospitalLoad, unrest, rt, activeShare });
  const level = conditionLevel(condition.id);
  return (
    <section aria-label="Watch instrument" className="q-watch flex flex-col gap-3">
      <p className="q-kicker">WATCH · NO FILE OPEN</p>
      <h1 className="q-title-idx">The watch</h1>
      <p className="q-readline">
        <span className="q-cond" data-readout="condition" data-level={level}>
          <ConditionGlyph level={level} />
          <span className="hud-primary">{condition.label}</span>
        </span>
        <span className="q-sep" aria-hidden="true">
          ·
        </span>
        <span className="flex items-baseline gap-1">
          <span className="q-inst-k">Rt</span>
          <b className="q-inst-v">{rt.toFixed(2)}</b>
        </span>
      </p>
      <ul className="flex list-none flex-col gap-2">
        {goals.map((goal) => (
          <li
            key={goal.id}
            data-goal={goal.id}
            data-grade={goal.grade}
            className="flex flex-col gap-1"
          >
            <span className="flex items-baseline gap-2">
              <span className="hud-meta">{goal.label}</span>
              <b className="hud-primary">{goal.grade}</b>
            </span>
            <span className="hud-meta">{goal.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
