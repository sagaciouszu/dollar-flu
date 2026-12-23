import { useMemo, useState } from "react";
import { Download } from "@/components/shd/icons";
import { Button } from "@/components/ui/button";
import { eventKey } from "@/lib/event-key";
import { downloadCsv, seriesCsv } from "@/lib/export";
import { formatCompact, toSeries } from "@/lib/series";
import { STATUS, statusOfSeverity } from "@/lib/status";
import { PATCH_TREE, useCapacityPer100k, useSandbox } from "@/store/sandbox";

type SeriesKey = "active" | "hospitalized" | "deaths";

/** The traces: one accent (active), the rest warm white told apart by dash. */
const SERIES: { key: SeriesKey; label: string; dash?: string; opacity: number }[] = [
  { key: "active", label: "Active", opacity: 1 },
  { key: "hospitalized", label: "Hospitalized", dash: "5 3", opacity: 0.6 },
  { key: "deaths", label: "Deaths", dash: "1 3", opacity: 0.85 },
];

const W = 600;
const H = 150;
const PAD = 6;

/**
 * The outbreak curve over the whole run so far, drawn as an SHD instrument:
 * a hard hand-ruled frame, mono ticks, one accent trace for active cases, the
 * other series in warm white, the bed capacity as a reference rule, the peak
 * marked and every story event pinned along the time axis. Legend chips
 * toggle a series; the footer is the numeric readout and the CSV path.
 */
export function EpidemicCurve() {
  const history = useSandbox((s) => s.history);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const events = useSandbox((s) => s.events);
  const capacityPer100k = useCapacityPer100k();
  const id = level === 0 ? "WORLD" : level === 1 ? "US" : "US-NY-NYC";
  const [hidden, setHidden] = useState<Set<SeriesKey>>(() => new Set());

  const data = useMemo(
    () => toSeries(history, id).filter((point) => point.day <= day),
    [history, id, day],
  );
  const latest = data[data.length - 1];
  const maxDay = Math.max(1, latest?.day ?? 1);
  const peak = useMemo(
    () => data.reduce((best, point) => (point.active > best.active ? point : best), data[0]),
    [data],
  );
  const population = Math.max(1, PATCH_TREE.nodes.get(id)?.population ?? 1);
  const capacity = (capacityPer100k * population) / 1e5;
  const levelEvents = events.filter((event) => event.level <= level && event.day <= day);

  const toggle = (key: SeriesKey) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const maxY = Math.max(
    1,
    capacity,
    ...data.map((point) => Math.max(point.active, point.hospitalized, point.deaths)),
  );
  const px = (value: number) => PAD + (value / maxDay) * (W - PAD * 2);
  const py = (value: number) => H - PAD - (value / maxY) * (H - PAD * 2);
  const pathOf = (key: SeriesKey) =>
    data
      .map(
        (point, index) =>
          `${index === 0 ? "M" : "L"}${px(point.day).toFixed(1)} ${py(point[key]).toFixed(1)}`,
      )
      .join(" ");

  return (
    <div className="flex flex-col gap-1" data-testid="shd-chart">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {SERIES.map(({ key, label, dash, opacity }) => {
            const off = hidden.has(key);
            const color = key === "active" ? "var(--primary)" : "var(--foreground)";
            return (
              <button
                key={key}
                type="button"
                aria-pressed={!off}
                onClick={() => toggle(key)}
                className={`flex items-center gap-1 border px-1.5 py-0.5 font-data text-xs uppercase tracking-widest transition-colors ${
                  off
                    ? "border-border/40 text-muted-foreground/50"
                    : "border-border/70 text-foreground hover:border-primary/60"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3"
                  style={{
                    borderTop: `${off ? 1 : 2}px ${dash ? "dashed" : "solid"} ${off ? "transparent" : color}`,
                    opacity: off ? 1 : opacity,
                  }}
                />
                {label}
              </button>
            );
          })}
        </div>
        <span className="font-data text-xs tabular-nums text-muted-foreground">
          PEAK D{peak?.day ?? 0} · {formatCompact(peak?.active ?? 0)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="hud-meta">Epidemic curve</span>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Export curve as CSV"
          onClick={() => {
            downloadCsv(`dollar-flu-${id}-day${day}.csv`, seriesCsv(toSeries(history, id)));
          }}
        >
          <Download aria-hidden="true" />
        </Button>
      </div>

      <div className="flex min-w-0 gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-auto w-full"
            role="img"
            aria-label={`Epidemic curve to day ${latest?.day ?? 0}. Active ${formatCompact(latest?.active ?? 0)}, hospitalized ${formatCompact(latest?.hospitalized ?? 0)}, deaths ${formatCompact(latest?.deaths ?? 0)}, bed capacity ${formatCompact(capacity)}.`}
          >
            {[0.25, 0.5, 0.75].map((step) => (
              <line
                key={step}
                className="shd-chart-grid"
                x1={PAD}
                x2={W - PAD}
                y1={py(maxY * step)}
                y2={py(maxY * step)}
              />
            ))}
            <rect className="shd-chart-frame" x={0.5} y={0.5} width={W - 1} height={H - 1} />
            {[
              [0, 0, 1, 1],
              [W, 0, -1, 1],
              [0, H, 1, -1],
              [W, H, -1, -1],
            ].map(([x, y, dx, dy]) => (
              <path
                key={`${x}-${y}`}
                className="shd-chart-corner"
                d={`M${x + dx * 14} ${y} L${x} ${y} L${x} ${y + dy * 14}`}
              />
            ))}
            {capacity > 0 && (
              <line
                data-chart-capacity
                className="shd-chart-capacity"
                x1={PAD}
                x2={W - PAD}
                y1={py(capacity)}
                y2={py(capacity)}
              />
            )}
            {SERIES.filter(({ key }) => !hidden.has(key)).map(({ key, dash, opacity }) => (
              <path
                key={key}
                data-series={key}
                className="shd-chart-series"
                d={pathOf(key)}
                style={{
                  stroke: key === "active" ? "var(--primary)" : "var(--foreground)",
                  strokeDasharray: dash,
                  opacity,
                }}
              />
            ))}
            {peak && peak.active > 0 && !hidden.has("active") && (
              <circle
                data-chart-peak
                className="shd-chart-peak"
                cx={px(peak.day)}
                cy={py(peak.active)}
                r={3}
              />
            )}
            {levelEvents.map((event) => (
              <g key={eventKey(event)}>
                <title>{`D${event.day} · ${event.title}`}</title>
                <line
                  data-chart-event
                  className="shd-chart-event"
                  x1={px(event.day)}
                  x2={px(event.day)}
                  y1={PAD}
                  y2={PAD + 8}
                  style={{ stroke: STATUS[statusOfSeverity(event.severity)].color }}
                />
              </g>
            ))}
          </svg>
          <div className="flex justify-between font-data text-xs tabular-nums text-muted-foreground">
            <span>D0</span>
            <span>D{maxDay}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col justify-between pb-4 font-data text-xs tabular-nums text-muted-foreground">
          <span>{formatCompact(maxY)}</span>
          <span>{formatCompact(maxY / 2)}</span>
          <span>0</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 font-data text-xs tabular-nums text-muted-foreground">
        <span>
          NOW D{latest?.day ?? 0} · {formatCompact(latest?.active ?? 0)} ACTIVE
        </span>
        <span>
          BEDS {formatCompact(capacity)} · {formatCompact(latest?.hospitalized ?? 0)} HOSPITALIZED
        </span>
        <span>DEATHS {formatCompact(latest?.deaths ?? 0)}</span>
      </div>
    </div>
  );
}
