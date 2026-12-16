import { useSlips } from "@/components/command/AgingTray";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { runGoals } from "@/lib/goals";
import { unrestOf } from "@/lib/unrest";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { pad3 } from "./periodChrome";

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/**
 * The planning board: the run's standing objectives graded from the same
 * numbers the instruments read, the year's remaining span, and the section
 * chips lit by what is actually on the desk.
 */
export function PlanningBoard() {
  const { hospitalLoad, rt, activeShare, strain, trustGovernment, trustPublicHealth, cash } =
    useSituationReadout();
  const day = useSandbox((s) => s.day);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const promises = useSandbox((s) => s.threads.promises);
  const slips = useSlips();
  const unrest = unrestOf({ strain, trustGovernment, activeShare });
  const goals = runGoals({ hospitalLoad, unrest: unrest.score, rt, activeShare });

  const rows = [
    ...goals.map((goal) => ({
      id: goal.id,
      name: goal.label,
      target: goal.note,
      value: goal.score,
      max: 100,
      state: goal.status === "nominal" ? "ok" : goal.status === "alert" ? "" : "bad",
      word: goal.grade,
    })),
    {
      id: "year",
      name: "Year",
      target: `D${pad3(day)} / D${HORIZON_DAYS}`,
      value: day,
      max: HORIZON_DAYS,
      state: "",
      word: `${Math.max(0, HORIZON_DAYS - day)} LEFT`,
    },
  ];

  const chips: [string, boolean][] = [
    [
      "OPS",
      slips.some((slip) => slip.disposition === "UNREAD" || slip.disposition === "ESCALATED"),
    ],
    ["PLN", scheduled.length + promises.length > 0],
    ["LOG", scheduled.some((entry) => entry.dueDay <= day)],
    ["FIN", cash !== "normal"],
    ["PIO", trustPublicHealth < 0.5],
  ];

  return (
    <section className="op-ctx-sec board-sec">
      <div className="op-col-head">
        <h2>Planning board</h2>
        <span className="op-ctx-note">SHD-7 · WALL READ</span>
      </div>
      <div className="op-board-display">
        {rows.map((row) => (
          <div className="op-obj" key={row.id}>
            <span className="oname">
              {row.name} <span style={{ color: "var(--op-muted)" }}>· {row.target}</span>
            </span>
            <span className={`ostate ${row.state}`}>{row.word}</span>
            <span className="obar">
              <i style={{ width: `${clamp((row.value / row.max) * 100, 3, 100).toFixed(0)}%` }} />
            </span>
          </div>
        ))}
        <div className="op-board-org">
          {chips.map(([name, on]) => (
            <span key={name} className={on ? "on" : "off"}>
              {name}
              <i>{on ? "●" : "○"}</i>
            </span>
          ))}
        </div>
        <div className="op-board-note">WALL 3 OF 6 · DIGITAL · NO MARKER</div>
      </div>
    </section>
  );
}
