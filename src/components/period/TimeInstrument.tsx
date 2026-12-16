import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { dateFor, pad2, pad3 } from "./periodChrome";

/**
 * The year instrument: TODAY, the hour, the day out of the year, the days
 * left and one track carrying the today mark and a tick per live promise.
 * The track scrubs: a click moves the head, arrows step it, exactly as the
 * ruler did.
 */
export function TimeInstrument() {
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const hour = useWatch((s) => s.hour);
  const scrubTo = useWatch((s) => s.scrubTo);

  const pct = (value: number): string =>
    `${Math.min(100, Math.max(0, (value / HORIZON_DAYS) * 100))}%`;
  const left = Math.max(0, HORIZON_DAYS - day);
  const ticks = [...new Set(scheduled.map((entry) => entry.dueDay))]
    .filter((due) => due > day)
    .sort((a, b) => a - b);

  return (
    <div className="op-time">
      <span>
        TODAY · <b>{dateFor(config.startDate, day)}</b> · {pad2(hour)}:00
      </span>
      <span className="sep">·</span>
      <span>
        DAY {pad3(day)}/{HORIZON_DAYS}
      </span>
      <span className="sep">·</span>
      <span className="op-yearline">
        <button
          type="button"
          className="track"
          aria-label={`Year track, day ${day} of ${HORIZON_DAYS}. Click or use the arrow keys to move the head.`}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const share = (event.clientX - rect.left) / Math.max(1, rect.width);
            scrubTo(Math.round(share * HORIZON_DAYS) * 24);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              event.preventDefault();
              scrubTo((day + 1) * 24 + hour);
            } else if (event.key === "ArrowLeft") {
              event.preventDefault();
              scrubTo((day - 1) * 24 + hour);
            }
          }}
        >
          {ticks.map((due) => (
            <i key={due} style={{ left: pct(due) }} />
          ))}
          <b style={{ left: pct(day) }} />
        </button>
        <span className="left">{left} LEFT</span>
      </span>
    </div>
  );
}
