import { useEffect, useRef, useState } from "react";
import { Line, LineChart, XAxis } from "recharts";
import { GitCompareArrows } from "@/components/shd/icons";
import { BracketButton, ChoiceControl, GraphFrame, SettingRow } from "@/components/shd/kit";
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
import { cn } from "@/lib/utils";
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

function signedNumber(value: number, digits?: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  const abs = Math.abs(value);
  return `${sign}${digits === undefined ? formatCompact(abs) : abs.toFixed(digits)}`;
}

const toneOfDelta = (value: number): string =>
  value < 0 ? "text-success" : value > 0 ? "text-destructive" : "text-muted-foreground";

/** One metric table for both runs: the metric once, then A, the change to B, and B. */
export function CompareTable({
  result,
  aLabel,
  bLabel,
}: {
  result: CompareResult;
  aLabel: string;
  bLabel: string;
}) {
  const rows = [
    {
      key: "peak",
      label: "Peak hospitalized",
      a: formatCompact(result.a.peakHospitalized),
      delta: -result.deltas.peakReduction,
      b: formatCompact(result.b.peakHospitalized),
      digits: undefined,
      unit: "",
    },
    {
      key: "deaths",
      label: "Deaths",
      a: formatCompact(result.a.deaths),
      delta: -result.deltas.deathsAverted,
      b: formatCompact(result.b.deaths),
      digits: undefined,
      unit: "",
    },
    {
      key: "attack",
      label: "Attack rate",
      a: `${(result.a.attackRate * 100).toFixed(1)}%`,
      delta: -result.deltas.attackRateDelta * 100,
      b: `${(result.b.attackRate * 100).toFixed(1)}%`,
      digits: 1,
      unit: " pts",
    },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-data text-xs">
          <caption className="sr-only">Scenario comparison: A, the change to B, and B</caption>
          <thead>
            <tr className="border-b border-border/60">
              <th scope="col" className="hud-meta hud-meta-sub py-1 pr-2 text-left font-normal">
                Metric
              </th>
              <th scope="col" className="hud-meta hud-meta-sub px-2 py-1 text-right font-normal">
                A
              </th>
              <th scope="col" className="hud-meta hud-meta-sub px-2 py-1 text-right font-normal">
                <abbr title="B minus A">Δ</abbr>
              </th>
              <th scope="col" className="hud-meta hud-meta-sub py-1 pl-2 text-right font-normal">
                B
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-border/30 last:border-b-0">
                <th scope="row" className="py-1 pr-2 text-left font-normal text-muted-foreground">
                  {row.label}
                </th>
                <td className="px-2 py-1 text-right tabular-nums">{row.a}</td>
                <td className={cn("px-2 py-1 text-right tabular-nums", toneOfDelta(row.delta))}>
                  {signedNumber(row.delta, row.digits)}
                  {row.unit}
                </td>
                <td className="py-1 pl-2 text-right tabular-nums">{row.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-px w-4 bg-[var(--chart-1)]" />A · {aLabel} · SOLID
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-4 border-t border-dashed border-[var(--chart-2)]" />
          B · {bLabel} · DASHED
        </span>
      </div>
    </div>
  );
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
        console.error("Compare worker failed", event.message);
        setError("The comparison failed. Run it again.");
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
          <CompareTable
            result={result}
            aLabel={labelFor(resultIds?.aId ?? aId)}
            bLabel={labelFor(resultIds?.bId ?? bId)}
          />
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
          </GraphFrame>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Both runs share the same seed. Only the response differs. The horizon is 365 days.
      </p>
    </div>
  );
}
