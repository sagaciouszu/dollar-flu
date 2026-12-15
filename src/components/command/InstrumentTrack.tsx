import { cn } from "@/lib/utils";

/** One graded stretch of an instrument's scale. */
export type InstrumentBandTone = "ok" | "warn" | "bad";

export interface InstrumentBand {
  from: number;
  to: number;
  tone: InstrumentBandTone;
}

export interface InstrumentTick {
  at: number;
  label?: string;
}

const BAND_FILL: Record<InstrumentBandTone, string> = {
  ok: "bg-success/15",
  warn: "bg-warning/15",
  bad: "bg-destructive/15",
};

export interface InstrumentTrackProps {
  /** Stable id for tests and the ghost wiring. */
  id: string;
  label: string;
  /** The readout as written, units included. */
  value: string;
  /** The full scale the track spans, from zero. */
  scale: number;
  /** Where the live value sits on the scale. */
  reading: number;
  bands: InstrumentBand[];
  ticks: InstrumentTick[];
  /** A pending order's projected value: a dashed ghost on the same track. */
  ghost?: number | null;
  note: string;
  /** One live qualifier on the value, such as the lower trust reservoir. */
  hint?: string;
  className?: string;
}

/**
 * One instrument: the label and its written value, a scaled track carrying the
 * live needle over its bands and ticks, a dashed ghost needle for the selected
 * order's projection, and the scale note. The track is a picture of the
 * readout, never the only carrier of it: the value and note are text.
 */
export function InstrumentTrack({
  id,
  label,
  value,
  scale,
  reading,
  bands,
  ticks,
  ghost = null,
  note,
  hint,
  className,
}: InstrumentTrackProps) {
  const at = (n: number): string => `${Math.min(100, Math.max(0, (n / scale) * 100))}%`;
  return (
    <div data-inst={id} className={cn("flex flex-col border-b border-border/60 py-1", className)}>
      <div className="flex items-baseline justify-between gap-2 font-data">
        <span className="hud-meta min-w-0">{label}</span>
        <span className="flex shrink-0 items-baseline gap-1 text-sm whitespace-nowrap tabular-nums text-foreground">
          {value}
          {hint && <span className="hud-meta text-warning">{hint}</span>}
        </span>
      </div>
      <span className="sr-only">{`${label} scale: ${note}`}</span>
      <div aria-hidden="true" className="inst-track">
        {bands.map((band) => (
          <span
            key={`${band.tone}-${band.from}`}
            className={cn("absolute inset-y-0 opacity-55", BAND_FILL[band.tone])}
            style={{ left: at(band.from), width: at(band.to - band.from) }}
          />
        ))}
        {ticks.map((tick) => (
          <span
            key={tick.at}
            className="absolute inset-y-0 w-px bg-border"
            style={{ left: at(tick.at) }}
          />
        ))}
        <span className="inst-needle" style={{ left: at(reading) }} />
        {ghost !== null && (
          <span data-ghost={id} className="inst-ghost" style={{ left: at(ghost) }} />
        )}
      </div>
    </div>
  );
}
