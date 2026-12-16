import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

/**
 * The year instrument: one track carrying the today mark and a tick per live
 * promise, with the days left. The track scrubs: a click moves the head and
 * the arrow keys step it. The day and the hour are read once, in the head.
 */
export function TimeInstrument() {
  const day = useSandbox((s) => s.day);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const scrubTo = useWatch((s) => s.scrubTo);

  const pct = (value: number): string =>
    `${Math.min(100, Math.max(0, (value / HORIZON_DAYS) * 100))}%`;
  const left = Math.max(0, HORIZON_DAYS - day);
  const ticks = [...new Set(scheduled.map((entry) => entry.dueDay))]
    .filter((due) => due > day)
    .sort((a, b) => a - b);

  return (
    <div className="op-time">
      <span className="op-yearline">
        <span className="op-year-k">YEAR</span>
        <button
          type="button"
          className="track"
          aria-label={`Year track, day ${day} of ${HORIZON_DAYS}. Click or use the arrow keys to move the head.`}
          aria-keyshortcuts="ArrowLeft ArrowRight"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const share = (event.clientX - rect.left) / Math.max(1, rect.width);
            scrubTo(Math.round(share * HORIZON_DAYS) * 24);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              event.preventDefault();
              scrubTo((day + 1) * 24);
            } else if (event.key === "ArrowLeft") {
              event.preventDefault();
              scrubTo((day - 1) * 24);
            }
          }}
        >
          {ticks.map((due) => (
            <i key={due} style={{ left: pct(due) }} />
          ))}
          <b style={{ left: pct(day) }} />
        </button>
        <span className="left">{left} LEFT</span>
        <kbd className="op-kbd">←→</kbd>
      </span>
    </div>
  );
}
