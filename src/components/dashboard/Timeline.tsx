import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { eventKey } from "@/lib/event-key";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";

export function Timeline() {
  const day = useSandbox((s) => s.day);
  const liveDay = useSandbox((s) => s.engine.day);
  const seek = useSandbox((s) => s.seek);
  const events = useSandbox((s) => s.events);
  const reviewing = day < liveDay;

  return (
    <div className="flex flex-col gap-1.5">
      {reviewing && (
        <div className="flex items-center justify-between gap-2 border border-primary/40 bg-primary/5 px-2 py-1">
          <span className="font-data text-xs uppercase tracking-widest text-primary">
            Viewing D{day} · Live D{liveDay}
          </span>
          <Button size="xs" variant="outline" onClick={() => seek(liveDay)}>
            Return to live
          </Button>
        </div>
      )}
      <div className="flex items-center gap-3">
        <span className="w-14 shrink-0 font-data text-xs text-muted-foreground">T+{day}</span>
        <div className="relative flex-1">
          <Slider
            value={[day]}
            max={HORIZON_DAYS}
            step={1}
            aria-label="Timeline"
            onValueChange={(value) => seek(Array.isArray(value) ? value[0] : value)}
          />
          <div className="pointer-events-none absolute inset-x-1 top-1/2 h-3 -translate-y-1/2">
            {events
              .filter((event) => event.day <= day)
              .map((event) => (
                <span
                  key={eventKey(event)}
                  className="absolute h-3 w-px bg-primary/70"
                  style={{ left: `${(event.day / HORIZON_DAYS) * 100}%` }}
                />
              ))}
          </div>
        </div>
        <span className="w-10 shrink-0 text-right font-data text-xs text-muted-foreground">
          {HORIZON_DAYS}
        </span>
      </div>
    </div>
  );
}
