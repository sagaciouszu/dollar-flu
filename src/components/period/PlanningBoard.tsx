import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { runGoals } from "@/lib/goals";
import { unrestOf } from "@/lib/unrest";

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/**
 * The planning board: the run's two standing objectives, graded from the same
 * numbers the instruments read. Each row is a name, a grade and a bar; the
 * numbers behind it live once, on the instruments.
 */
export function PlanningBoard() {
  const { hospitalLoad, rt, activeShare, strain, trustGovernment } = useSituationReadout();
  const unrest = unrestOf({ strain, trustGovernment, activeShare });
  const goals = runGoals({ hospitalLoad, unrest: unrest.score, rt, activeShare });

  return (
    <section className="op-ctx-sec board-sec">
      <div className="op-col-head">
        <h2>Planning board</h2>
        <span className="op-ctx-note">SHD-7 · WALL READ</span>
      </div>
      <div className="op-board-display">
        {goals.map((goal) => (
          <div className="op-obj" key={goal.id}>
            <span className="oname">{goal.label}</span>
            <span
              className={`ostate ${goal.status === "nominal" ? "ok" : goal.status === "alert" ? "" : "bad"}`}
            >
              {goal.grade}
            </span>
            <span className="obar">
              <i style={{ width: `${clamp(goal.score, 3, 100).toFixed(0)}%` }} />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
