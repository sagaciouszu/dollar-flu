import { useSlips } from "@/components/command/AgingTray";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { Gauge } from "@/components/shd/icons";
import { nextHorizon } from "@/lib/horizon";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { BoroughPlate } from "./BoroughPlate";
import { InstrumentWall } from "./InstrumentWall";
import { PlanningBoard } from "./PlanningBoard";
import { PromiseLedger } from "./PromiseLedger";
import { pad2, pad3 } from "./periodChrome";
import { SystemsStrip } from "./SystemsStrip";
import { TimeInstrument } from "./TimeInstrument";

/**
 * The context column: the year instrument, the condition and its scaled
 * instruments, the systems strip, the borough plate, the promise ledger and
 * the planning board. Everything here is a reading of the run; nothing here
 * advances it.
 */
export function ContextColumn() {
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const hour = useWatch((s) => s.hour);
  const slips = useSlips();
  const { condition } = useSituationReadout();
  const next = nextHorizon({
    day,
    interventions: config.interventions,
    scheduled,
    condition,
  });
  const pending = slips.filter(
    (slip) =>
      slip.disposition === "UNREAD" ||
      slip.disposition === "ESCALATED" ||
      slip.disposition === "OPEN",
  ).length;
  return (
    <>
      <section className="op-ctx-sec">
        <div className="op-col-head">
          <h2>Watch</h2>
          <span className="op-ctx-note">
            {pad2(hour)}:00 · PERIOD {pad2(day * 2 + (hour >= 12 ? 1 : 0) + 1)}
          </span>
        </div>
        <TimeInstrument />
      </section>
      <section className="op-ctx-sec" data-readout="condition">
        <div className="op-col-head">
          <Gauge className="op-ico" aria-hidden="true" />
          <h2>Condition</h2>
          <span className="op-ctx-note">PRICED {pad2(hour)}:00</span>
        </div>
        <div className="op-condline">
          <span
            className="op-cond-word hud-primary"
            data-level={
              condition.id === "stable"
                ? "holding"
                : condition.id === "strained"
                  ? "strained"
                  : "critical"
            }
          >
            {condition.label}
          </span>
          <span className="op-cond-sub">
            {pending > 0 ? `▲ ${pad2(pending)} IN QUEUE` : "DESK CLEAR"} · NEXT HORIZON D
            {pad3(next ? day + next.days : 365)}
          </span>
        </div>
        <InstrumentWall />
      </section>
      <section className="op-ctx-sec" data-readout="status">
        <div className="op-col-head">
          <h2>Systems</h2>
          <span className="op-ctx-note">ONE STATE EACH</span>
        </div>
        <SystemsStrip />
      </section>
      <BoroughPlate />
      <PromiseLedger />
      <PlanningBoard />
    </>
  );
}
