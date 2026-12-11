import { GitCompareArrows } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis } from "recharts";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export function ComparePanel() {
  const [aId, setAId] = useState<PresetId>("no-response");
  const [bId, setBId] = useState<PresetId>("aggressive");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);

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
          setRunning(false);
        },
      );
      workerRef.current.addEventListener("error", (event) => {
        setError(event.message || "The comparison worker failed.");
        setRunning(false);
      });
    }
    requestRef.current += 1;
    setRunning(true);
    workerRef.current.postMessage({ requestId: requestRef.current, aId, bId });
  };

  const data = result
    ? result.a.hospitalizedSeries.map((value, day) => ({
        day,
        a: value,
        b: result.b.hospitalizedSeries[day] ?? 0,
      }))
    : [];

  return (
    <div className="flex flex-col gap-3">
      <span className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-muted-foreground">
        <GitCompareArrows className="size-3.5 text-primary" aria-hidden="true" />
        Compare runs
      </span>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Run A</span>
          <Select
            items={OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
            value={aId}
            onValueChange={(value) => setAId(value as PresetId)}
          >
            <SelectTrigger size="sm" aria-label="Run A">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPTIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Run B</span>
          <Select
            items={OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
            value={bId}
            onValueChange={(value) => setBId(value as PresetId)}
          >
            <SelectTrigger size="sm" aria-label="Run B">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPTIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button size="sm" onClick={run} disabled={running}>
        {running ? "Running…" : "Run comparison"}
      </Button>
      {running && <Skeleton className="h-32 w-full" />}
      {error && !running && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-xs text-destructive"
        >
          <span>{error}</span>
          <Button size="xs" variant="outline" onClick={run}>
            Retry
          </Button>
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
          <div className="flex flex-wrap gap-1">
            <Badge
              variant={result.deltas.deathsAverted >= 0 ? "success-light" : "destructive-light"}
            >
              {result.deltas.deathsAverted >= 0 ? "Deaths averted" : "Extra deaths"}{" "}
              {formatCompact(Math.abs(result.deltas.deathsAverted))}
            </Badge>
            <Badge variant="info-light">
              Peak {result.deltas.peakReduction >= 0 ? "−" : "+"}
              {formatCompact(Math.abs(result.deltas.peakReduction))}
            </Badge>
            <Badge variant="warning-light">
              Attack {(result.deltas.attackRateDelta * 100).toFixed(1)} pts
            </Badge>
          </div>
          <ChartContainer config={chartConfig} className="h-32 w-full">
            <LineChart
              accessibilityLayer
              data={data}
              margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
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
                dot={false}
                strokeWidth={1.5}
                isAnimationActive={false}
              />
            </LineChart>
          </ChartContainer>
          <div className="grid grid-cols-2 gap-2 font-data text-xs text-muted-foreground">
            <span>
              A · peak {formatCompact(result.a.peakHospitalized)} · deaths{" "}
              {formatCompact(result.a.deaths)}
            </span>
            <span>
              B · peak {formatCompact(result.b.peakHospitalized)} · deaths{" "}
              {formatCompact(result.b.deaths)}
            </span>
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Both runs share the same seed; only the response differs. 365-day horizon.
      </p>
    </div>
  );
}
