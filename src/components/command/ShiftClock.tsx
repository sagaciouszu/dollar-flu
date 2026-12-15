import { SHIFT_RELIEF, shiftTime } from "@/lib/shift";
import { useSandbox } from "@/store/sandbox";

/**
 * The clock is the shift, not a day label: the time of watch by the run's day,
 * with relief named all shift. The day count sits beside it; this is the face
 * the desk reads.
 */
export function ShiftClock() {
  const day = useSandbox((s) => s.day);
  return (
    <div className="flex min-w-0 items-baseline gap-2" data-testid="shift-clock">
      <b className="font-data text-lg font-normal tracking-[0.04em] whitespace-nowrap tabular-nums sm:text-xl">
        {shiftTime(day)}
      </b>
      <span className="hidden truncate font-data text-xs tracking-[0.06em] text-muted-foreground sm:inline">
        <span className="text-primary">◈</span> SHIFT · RELIEF {SHIFT_RELIEF}
      </span>
    </div>
  );
}
