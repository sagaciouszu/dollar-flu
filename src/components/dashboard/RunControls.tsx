import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "@/components/shd/icons";
import { Button } from "@/components/ui/button";
import { nextEventDay, previousEventDay } from "@/lib/stepper";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";

/**
 * Transport controls for the spectator loop: day steps, event jumps and
 * play/pause. Slim by design - it sits between the map and the curve.
 */
export function RunControls() {
  const day = useSandbox((s) => s.day);
  const events = useSandbox((s) => s.events);
  const playing = useSandbox((s) => s.playing);
  const seek = useSandbox((s) => s.seek);
  const play = useSandbox((s) => s.play);
  const pause = useSandbox((s) => s.pause);

  const previousEvent = previousEventDay(events, day);
  const nextEvent = nextEventDay(events, day);

  return (
    <div className="flex shrink-0 items-center gap-1 border border-border/60 bg-card/40 px-2 py-1">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Previous day"
        disabled={day <= 0}
        onClick={() => seek(Math.max(0, day - 1))}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Next day"
        disabled={day >= HORIZON_DAYS}
        onClick={() => seek(day + 1)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
      <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Previous event"
        disabled={previousEvent === null}
        onClick={() => {
          if (previousEvent !== null) seek(previousEvent);
        }}
      >
        <SkipBack aria-hidden="true" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Next event"
        disabled={nextEvent === null}
        onClick={() => {
          if (nextEvent !== null) seek(nextEvent);
        }}
      >
        <SkipForward aria-hidden="true" />
      </Button>
      <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={playing ? "Pause" : "Play"}
        onClick={playing ? pause : play}
      >
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </Button>
    </div>
  );
}
