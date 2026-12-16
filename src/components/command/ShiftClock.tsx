import { SHIFT_RELIEF, shiftTime } from "@/lib/shift";
import { hourOf } from "@/sim/time";
import { useLastArrival, useSandbox } from "@/store/sandbox";

/**
 * The clock is the shift, not a day label: the time of watch by the run's day,
 * with relief named all shift. The hour is the latest arrived beat's, so the
 * face moves with the tape; the day count sits beside it.
 */
export function ShiftClock() {
  const day = useSandbox((s) => s.day);
  const arrival = useLastArrival();
  return (
    <div className="flex min-w-0 items-baseline gap-2" data-testid="shift-clock">
      <b className="hud-primary hud-glow font-normal tracking-[0.04em] whitespace-nowrap">
        {shiftTime(day, arrival ? hourOf(arrival) : 0)}
      </b>
      <span className="hidden truncate font-data text-xs tracking-[0.06em] text-muted-foreground sm:inline">
        <span className="text-primary">◈</span> SHIFT · RELIEF {SHIFT_RELIEF}
      </span>
    </div>
  );
}
