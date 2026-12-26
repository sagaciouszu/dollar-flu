import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { runGoals } from "@/lib/goals";
import { unrestOf } from "@/lib/unrest";

/**
 * The watch instrument: what the dock shows when no file is open. The two
 * standing goals only - the condition and Rt it once repeated live solely
 * in the situation field's readout line (centralized 26 Dec). It projects
 * the run and never advances it.
 */
export function WatchInstrument() {
  const { hospitalLoad, activeShare, rt, strain, trustGovernment, guardStrength } =
    useSituationReadout();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, guardStrength }).score;
  const goals = runGoals({ hospitalLoad, unrest, rt, activeShare });
  return (
    <section aria-label="Watch instrument" className="q-watch flex flex-col gap-3">
      <p className="q-kicker">WATCH · NO FILE OPEN</p>
      <h1 className="q-title-idx">The watch</h1>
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
