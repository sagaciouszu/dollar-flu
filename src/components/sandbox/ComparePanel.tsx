import { useEffect, useRef, useState } from "react";
import { Line, LineChart, XAxis } from "recharts";
import { GitCompareArrows } from "@/components/shd/icons";
import {
  BracketButton,
  ChoiceControl,
  GraphFrame,
  SettingRow,
  StatLine,
} from "@/components/shd/kit";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import type { CompareResult } from "@/lib/compare";
import { PRESET_LABELS } from "@/lib/labels";
import { formatCompact } from "@/lib/series";
import type { PresetId } from "@/sim/presets";

export const OPTIONS: Array<{ id: PresetId; label: string }> = (
  [
    "no-response",
    "extrapolated",
    "aggressive",
    "canon",
    "smallpox-realistic",
    "mild",
    "voluntary",
    "cordon",
    "border-only",
  ] as PresetId[]
).map((id) => ({ id, label: PRESET_LABELS[id] }));

const chartConfig = {
  a: { label: "Run A", color: "var(--chart-1)" },
  b: { label: "Run B", color: "var(--chart-2)" },
} satisfies ChartConfig;

function signed(value: number): string {
  return `${value >= 0 ? "−" : "+"}${formatCompact(Math.abs(value))}`;
}

export function ComparePanel() {
  const [aId, setAId] = useState<PresetId>("no-response");
  const [bId, setBId] = useState<PresetId>("aggressive");
  const [result, setResult] = useState<CompareResult | null>(null);
  // Ids posted for the request that produced `result`; headings render from
  // this snapshot so a later selector change cannot relabel shown numbers.
  const [resultIds, setResultIds] = useState<{ aId: PresetId; bId: PresetId } | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);
  const postedRef = useRef<{ requestId: number; aId: PresetId; bId: PresetId } | null>(null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  const run = () => {
    setError(null);
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("../../lib/compare.worker.ts", import.meta.url), {
        type: "module",
      });
      workerRef.current.addEventListener(
        "message",
        (event: MessageEvent<{ requestId: number; result: CompareResult }>) => {
          if (event.data.requestId !== requestRef.current) return;
          setResult(event.data.result);
          if (postedRef.current?.requestId === event.data.requestId) {
            setResultIds({ aId: postedRef.current.aId, bId: postedRef.current.bId });
          }
          setRunning(false);
        },
      );
      workerRef.current.addEventListener("error", (event) => {
        setError(event.message || "The comparison worker failed.");
        setRunning(false);
      });
    }
    requestRef.current += 1;
    const requestId = requestRef.current;
    postedRef.current = { requestId, aId, bId };
    setRunning(true);
    workerRef.current.postMessage({ requestId, aId, bId });
  };

  const data = result
    ? result.a.hospitalizedSeries.map((value, day) => ({
        day,
        a: value,
        b: result.b.hospitalizedSeries[day] ?? 0,
      }))
    : [];

  const labelFor = (id: PresetId) => OPTIONS.find((option) => option.id === id)?.label ?? id;

  return (
    <div className="flex flex-col gap-3">
      <span className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-muted-foreground">
        <GitCompareArrows className="size-3.5 text-primary" aria-hidden="true" />
        Compare scenario runs
      </span>
      <SettingRow label="Run A">
        <ChoiceControl
          aria-label="Run A"
          className="w-52"
          value={aId}
          options={OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          onChange={(value) => setAId(value as PresetId)}
        />
      </SettingRow>
      <SettingRow label="Run B">
        <ChoiceControl
          aria-label="Run B"
          className="w-52"
          value={bId}
          options={OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          onChange={(value) => setBId(value as PresetId)}
        />
      </SettingRow>
      <BracketButton variant="solid" size="sm" onClick={run} disabled={running}>
        {running ? "Running…" : "Run comparison"}
      </BracketButton>
      {running && <Skeleton className="h-32 w-full" />}
      {error && !running && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-xs text-destructive"
        >
          <span>{error}</span>
          <BracketButton variant="bracket" size="sm" onClick={run}>
            Retry
          </BracketButton>
        </div>
      )}
      {!result && !running && !error && (
        <p className="text-xs text-muted-foreground">
          Run a comparison to see how the two response strategies differ.
        </p>
      )}

      {result && (
        <>
          <p className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wide text-primary">
            <GitCompareArrows className="size-3.5" aria-hidden="true" />
            {"Scenario B // "}
            {(() => {
              const base = Math.max(1, result.a.deaths);
              const pct = Math.round((Math.abs(result.deltas.deathsAverted) / base) * 100);
              return `${pct}% ${result.deltas.deathsAverted >= 0 ? "fewer" : "more"} deaths`;
            })()}
          </p>
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
            <div className="flex min-w-0 flex-col gap-2">
              <span className="hud-meta truncate">A · {labelFor(resultIds?.aId ?? aId)}</span>
              <StatLine
                label="Peak hospitalized"
                value={formatCompact(result.a.peakHospitalized)}
              />
              <StatLine label="Deaths" value={formatCompact(result.a.deaths)} />
              <StatLine
                label="Attack rate"
                value={(result.a.attackRate * 100).toFixed(1)}
                unit="%"
              />
            </div>
            <div className="flex flex-col items-center gap-2 self-stretch border-x border-border/60 px-1.5">
              <span aria-hidden="true" className="hud-meta text-primary">
                →
              </span>
              <span className="flex h-5 items-center font-data text-xs tabular-nums">
                <span className="sr-only">Peak reduction </span>
                {signed(result.deltas.peakReduction)}
              </span>
              <span className="flex h-5 items-center font-data text-xs tabular-nums">
                <span className="sr-only">
                  {result.deltas.deathsAverted >= 0 ? "Deaths averted " : "Extra deaths "}
                </span>
                {signed(result.deltas.deathsAverted)}
              </span>
              <span className="flex h-5 items-center font-data text-xs tabular-nums">
                <span className="sr-only">Attack rate delta </span>
                {`${result.deltas.attackRateDelta >= 0 ? "+" : "−"}${Math.abs(result.deltas.attackRateDelta * 100).toFixed(1)} pts`}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <span className="hud-meta truncate text-right">
                B · {labelFor(resultIds?.bId ?? bId)}
              </span>
              <StatLine
                label="Peak hospitalized"
                value={formatCompact(result.b.peakHospitalized)}
              />
              <StatLine label="Deaths" value={formatCompact(result.b.deaths)} />
              <StatLine
                label="Attack rate"
                value={(result.b.attackRate * 100).toFixed(1)}
                unit="%"
              />
            </div>
          </div>
          <GraphFrame title="Hospitalized" meta="Run A vs Run B">
            <ChartContainer config={chartConfig} className="h-32 w-full">
              <LineChart
                accessibilityLayer
                data={data}
                margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
              >
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  minTickGap={40}
                  tickFormatter={(day: number) => `D${day}`}
                />
                <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                <Line
                  type="monotone"
                  dataKey="a"
                  stroke="var(--color-a)"
                  dot={false}
                  strokeWidth={1.5}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="b"
                  stroke="var(--color-b)"
                  strokeDasharray="4 3"
                  dot={false}
                  strokeWidth={1.5}
                  isAnimationActive={false}
                />
              </LineChart>
            </ChartContainer>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-px w-4 bg-[var(--chart-1)]" />A · SOLID
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-4 border-t border-dashed border-[var(--chart-2)]"
                />
                B · DASHED
              </span>
            </div>
          </GraphFrame>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Both runs share the same seed; only the response differs. 365-day horizon.
      </p>
    </div>
  );
}
