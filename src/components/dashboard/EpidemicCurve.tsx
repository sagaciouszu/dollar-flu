import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "@/components/shd/icons";
import { Button } from "@/components/ui/button";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { eventKey } from "@/lib/event-key";
import { downloadCsv, seriesCsv } from "@/lib/export";
import { formatCompact, toSeries } from "@/lib/series";
import { STATUS, statusOfSeverity } from "@/lib/status";
import { PATCH_TREE, useCapacityPer100k, useSandbox } from "@/store/sandbox";

const chartConfig = {
  active: { label: "Active", color: "var(--chart-1)" },
  hospitalized: { label: "Hospitalized", color: "var(--chart-3)" },
  deaths: { label: "Deaths", color: "var(--chart-4)" },
} satisfies ChartConfig;

type SeriesKey = keyof typeof chartConfig;

const SERIES: { key: SeriesKey; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "hospitalized", label: "Hospitalized" },
  { key: "deaths", label: "Deaths" },
];

/**
 * The outbreak curve over the whole run so far: active cases as the filled
 * trace, hospital load and deaths as overlaid lines, the bed capacity and the
 * current day as reference rules, the peak marked, and every story event
 * pinned along the time axis. Legend chips toggle a series.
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

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {SERIES.map(({ key, label }) => {
            const off = hidden.has(key);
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
                  className="size-1.5"
                  style={{
                    backgroundColor: off ? "transparent" : chartConfig[key].color,
                    border: `1px solid ${chartConfig[key].color}`,
                  }}
                  aria-hidden="true"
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
            const id = level === 0 ? "WORLD" : level === 1 ? "US" : "US-NY-NYC";
            downloadCsv(`dollar-flu-${id}-day${day}.csv`, seriesCsv(toSeries(history, id)));
          }}
        >
          <Download aria-hidden="true" />
        </Button>
      </div>

      <ChartContainer config={chartConfig} className="h-36 w-full">
        <AreaChart accessibilityLayer data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="curve-active" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-active)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="var(--color-active)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={6}
            minTickGap={48}
            tickFormatter={(value: number) => `D${value}`}
          />
          <YAxis
            orientation="right"
            width={34}
            tickLine={false}
            axisLine={false}
            tickMargin={2}
            tickFormatter={(value: number) => formatCompact(value)}
            className="font-data"
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                indicator="dot"
                formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {chartConfig[name as SeriesKey]?.label ?? name}
                    </span>
                    <span className="font-data text-foreground tabular-nums">
                      {formatCompact(Number(value))}
                    </span>
                  </div>
                )}
              />
            }
          />
          {capacity > 0 && (
            <ReferenceLine
              y={capacity}
              stroke="var(--destructive)"
              strokeDasharray="2 4"
              strokeOpacity={0.55}
            />
          )}
          {day > 0 && <ReferenceLine x={day} stroke="var(--primary)" strokeOpacity={0.45} />}
          {peak && peak.active > 0 && (
            <ReferenceDot
              x={peak.day}
              y={peak.active}
              r={2.5}
              fill="var(--primary)"
              stroke="var(--background)"
              strokeWidth={1}
            />
          )}
          {!hidden.has("active") && (
            <Area
              dataKey="active"
              type="monotone"
              fill="url(#curve-active)"
              stroke="var(--color-active)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          )}
          {!hidden.has("hospitalized") && (
            <Area
              dataKey="hospitalized"
              type="monotone"
              fill="transparent"
              stroke="var(--color-hospitalized)"
              strokeWidth={1}
              dot={false}
              isAnimationActive={false}
            />
          )}
          {!hidden.has("deaths") && (
            <Area
              dataKey="deaths"
              type="monotone"
              fill="transparent"
              stroke="var(--color-deaths)"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          )}
        </AreaChart>
      </ChartContainer>

      {/* Event pins: one tick per story event, placed on the same time axis. */}
      {levelEvents.length > 0 && (
        <div className="relative h-1.5" aria-hidden="true">
          {levelEvents.map((event) => (
            <span
              key={eventKey(event)}
              title={`D${event.day} · ${event.title}`}
              className="absolute top-0 h-1.5 w-0.5"
              style={{
                left: `${Math.min(100, (event.day / maxDay) * 100)}%`,
                backgroundColor: STATUS[statusOfSeverity(event.severity)].color,
                opacity: 0.8,
              }}
            />
          ))}
        </div>
      )}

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
