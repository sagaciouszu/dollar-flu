import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatCompact, toSeries } from "@/lib/series";
import { useSandbox } from "@/store/sandbox";

const chartConfig = {
  active: { label: "Active cases", color: "var(--chart-1)" },
  hospitalized: { label: "Hospitalized", color: "var(--chart-3)" },
  deaths: { label: "Deaths", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function EpidemicCurve() {
  const history = useSandbox((s) => s.history);
  const level = useSandbox((s) => s.level);
  const id = level === 0 ? "WORLD" : level === 1 ? "US" : "US-NY-NYC";
  const data = toSeries(history, id);

  return (
    <ChartContainer config={chartConfig} className="h-36 w-full">
      <AreaChart accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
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
          tickMargin={8}
          minTickGap={48}
          tickFormatter={(day: number) => `D${day}`}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="dot"
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {chartConfig[name as keyof typeof chartConfig]?.label ?? name}
                  </span>
                  <span className="font-data text-foreground tabular-nums">
                    {formatCompact(Number(value))}
                  </span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="active"
          type="monotone"
          fill="url(#curve-active)"
          stroke="var(--color-active)"
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
        <Area
          dataKey="hospitalized"
          type="monotone"
          fill="transparent"
          stroke="var(--color-hospitalized)"
          strokeWidth={1}
          dot={false}
          isAnimationActive={false}
        />
        <Area
          dataKey="deaths"
          type="monotone"
          fill="transparent"
          stroke="var(--color-deaths)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
