import { type MarkName, SHDMark } from "@/components/shd/marks";
import { dayTally, type WireKind } from "@/lib/day-tally";
import { formatCompact } from "@/lib/series";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";

/** The mark each row's kind wears: the word beside it stays the meaning. */
const ROW_MARK: Record<WireKind, MarkName> = {
  incoming: "file",
  order: "order",
  promise: "promise",
  return: "return",
};

/** A signed count of whole people: the sign is a character, never colour alone. */
function signed(delta: number): string {
  const whole = Math.round(delta);
  if (whole === 0) return "0";
  return `${whole > 0 ? "+" : "-"}${Math.abs(whole)}`;
}

/**
 * The wire strip: the day's tally and its wire rows, always under the map.
 * One line of counts, the last step's deltas when a day just resolved, and a
 * row per beat, order or return. The strip scrolls sideways rather than
 * wrapping, so a long day never changes the board's height.
 */
export function WireStrip() {
  const day = useSandbox((s) => s.day);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const lastStep = useSandbox((s) => s.lastStep);
  const level = useSandbox((s) => s.level);
  const tally = dayTally(day, { events, resolutions, threads, lastStep, level });

  const counts = [
    ["BEATS", tally.beats],
    ["ORDERS", tally.orders],
    ["RETURNS", tally.returns],
    ["PROMISES", tally.promises],
    ["OPEN", tally.open],
  ] as const;

  return (
    <section
      aria-label="Day wire"
      className="q-wire flex min-w-0 flex-col gap-1 overflow-x-auto whitespace-nowrap"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the wire scrolls sideways, so keyboard users must be able to reach it (axe scrollable-region-focusable)
      tabIndex={0}
    >
      <p className="q-wire-tally hud-meta flex items-baseline gap-2">
        {counts.map(([label, value]) => (
          <span key={label}>
            {label} {value} ·
          </span>
        ))}
      </p>
      {lastStep ? (
        <p className="q-wire-step hud-meta flex items-baseline gap-2 tabular-nums">
          <span>
            ACTIVE (NET) {signed(lastStep.activeDelta)} → {formatCompact(lastStep.active)}
          </span>
          <span>HOSPITALIZED {signed(lastStep.hospitalizedDelta)}</span>
          <span>DEATHS {signed(lastStep.deathsDelta)}</span>
        </p>
      ) : null}
      <ol className="q-wire-rows flex list-none flex-col">
        {tally.wire.length === 0 ? (
          <li className="hud-meta">NO TRAFFIC ON THE WIRE</li>
        ) : (
          tally.wire.map((row, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id; the index only tells apart two rows that share a stamp and text
            <li key={`${index}-${row.stamp}-${row.text}`} className="flex items-baseline gap-2">
              <span className="hud-meta">{row.stamp}</span>
              <SHDMark name={ROW_MARK[row.kind]} className="self-center text-muted-foreground" />
              <span className={cn("q-wire-row-text", row.tone)}>{row.text}</span>
            </li>
          ))
        )}
      </ol>
    </section>
  );
}
