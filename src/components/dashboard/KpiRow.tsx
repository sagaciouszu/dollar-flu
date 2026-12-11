import { Activity } from "lucide-react";
import { EpidemicCurve } from "@/components/dashboard/EpidemicCurve";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { StatLine, StatusTag, type Tone } from "@/components/shd/kit";
import { appConfig } from "@/config/app";
import { formatCompact, kpis, toSeries } from "@/lib/series";
import { statusOfLoad } from "@/lib/status";
import { cfrAtLoad } from "@/sim/disease";
import { combinedModifier } from "@/sim/interventions";
import { PATCH_TREE, useCapacityPer100k, useSandbox } from "@/store/sandbox";

const LOAD_TONE: Record<string, Tone> = {
  nominal: "default",
  alert: "warning",
  critical: "danger",
  standby: "default",
};

const LOAD_LABEL: Record<string, string> = {
  nominal: "Within capacity",
  alert: "Near capacity",
  critical: "Over capacity",
  standby: "Within capacity",
};

export function KpiRow() {
  const history = useSandbox((s) => s.history);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const config = useSandbox((s) => s.config);
  const capacityPer100k = useCapacityPer100k();

  const snapshot = history.at(day) ?? history.at(history.days[history.days.length - 1]);
  if (!snapshot) return null;
  const id = level === 0 ? "WORLD" : level === 1 ? "US" : "US-NY-NYC";
  // Surge measures raise effective capacity in the engine; the readout must agree.
  const effectiveParams =
    capacityPer100k === config.params.capacityPer100k
      ? config.params
      : { ...config.params, capacityPer100k };
  const k = kpis(snapshot, id, effectiveParams, combinedModifier(config, day));

  // One bounded bar for the four states - the whole population, in order of
  // permanence: never infected, infected now, cured, dead.
  const shareOf = (count: number, population: number) => {
    const pct = (count / Math.max(1, population)) * 100;
    return pct >= 0.1 ? pct.toFixed(1) : pct.toFixed(2);
  };
  const composition = [
    {
      key: "uninfected",
      label: "Uninfected",
      count: k.susceptible,
      className: "bg-muted-foreground/40",
    },
    { key: "infected", label: "Infected", count: k.active, className: "bg-primary" },
    { key: "cured", label: "Cured", count: k.recovered, className: "bg-success" },
    { key: "dead", label: "Dead", count: k.deaths, className: "bg-destructive" },
  ];
  const population = Math.max(1, PATCH_TREE.nodes.get(id)?.population ?? 1);
  const activePer100k = (k.active / population) * 1e5;
  const hospitalLoad = k.capacity > 0 ? k.hospitalized / k.capacity : 0;
  const loadStatus = statusOfLoad(hospitalLoad);
  // Fatality is a ramp, not a cliff: cfrAtLoad eases from the baseline CFR at
  // 50% load to the overwhelmed CFR at 150% load (see src/sim/disease.ts).
  const cfrNow = cfrAtLoad(config.params.cfr, config.params.cfrOverwhelmed, hospitalLoad);
  const herdTarget = config.params.r0 > 1 ? (1 - 1 / config.params.r0) * 100 : 0;

  const series = toSeries(history, id).filter((point) => point.day <= day);
  const activeSeries = series.map((point) => point.active).slice(-90);
  const latest = series[series.length - 1];
  const previous = series[series.length - 2];
  const delta = latest && previous ? latest.active - previous.active : 0;

  return (
    <section aria-label="Situation readout" className="shrink-0">
      <Frame stacked dense>
        <FrameHeader>
          <SectionHeading
            icon={Activity}
            title="Situation"
            right={<span>{appConfig.levels[level]}</span>}
          />
        </FrameHeader>
        <FramePanel className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="hud-meta">Active cases</span>
              <span
                className={`min-w-14 text-right font-data text-xs tabular-nums ${
                  delta > 0
                    ? "text-destructive"
                    : delta < 0
                      ? "text-success"
                      : "text-muted-foreground"
                }`}
              >
                {delta > 0 ? "▲" : delta < 0 ? "▼" : "·"} {formatCompact(Math.abs(delta))}
              </span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <span className="hud-glow hud-value min-w-24 truncate text-3xl leading-none text-primary">
                [ {formatCompact(k.active)} ]
              </span>
              <span className="font-data text-xs tabular-nums text-muted-foreground">
                {Math.round(activePer100k)} / 100k
              </span>
            </div>
            <Sparkline values={activeSeries} className="h-6 w-full text-primary/70" />
          </div>

          <div className="flex flex-col gap-1">
            <span className="hud-meta">Population state</span>
            <div
              className="hud-segments flex h-1 w-full overflow-hidden bg-muted"
              aria-hidden="true"
            >
              {composition.map((part) => (
                <span
                  key={part.key}
                  // Proportional, but a non-zero state never disappears: a
                  // 0.05% outbreak still shows a 2px sliver.
                  className={`h-full ${part.className}`}
                  style={{
                    flexGrow: part.count,
                    flexBasis: 0,
                    minWidth: part.count > 0 ? 2 : 0,
                  }}
                />
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {composition.map((part) => (
                <span key={part.key} className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex min-w-0 items-center gap-1 text-xs uppercase tracking-widest text-muted-foreground">
                    <span className={`size-1.5 shrink-0 ${part.className}`} aria-hidden="true" />
                    <span className="truncate">{part.label}</span>
                  </span>
                  <span className="truncate font-data text-xs leading-none tabular-nums">
                    {formatCompact(part.count)}
                  </span>
                  <span className="truncate font-data text-xs leading-none tabular-nums text-muted-foreground">
                    {shareOf(part.count, k.population)}%
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/60 pt-2">
            <StatLine
              label="Rt"
              value={k.rt.toFixed(2)}
              meter={k.rt / 4}
              tone={k.rt > 1 ? "danger" : "success"}
            />
            <StatLine
              label="Immune"
              value={k.immunePct.toFixed(1)}
              unit="%"
              meter={k.immunePct / 100}
              tone="success"
            />
            <StatLine label="Deaths" value={formatCompact(k.deaths)} tone="danger" />
            <StatLine
              label="Beds"
              value={`${formatCompact(k.hospitalized)} / ${formatCompact(k.capacity)}`}
              meter={hospitalLoad}
              tone={LOAD_TONE[loadStatus]}
            />
          </div>

          <p className="font-data text-xs leading-relaxed text-muted-foreground">
            CFR ramps between 50% and 150% of bed load: {(cfrNow * 100).toFixed(2)}% at{" "}
            {Math.round(hospitalLoad * 100)}% load.
          </p>

          <div className="flex min-h-5 flex-wrap items-center gap-1 border-t border-border/60 pt-2">
            <StatusTag status={k.rt > 1 ? "critical" : "nominal"}>
              {k.rt > 1 ? "Growing" : "Contained"}
            </StatusTag>
            <StatusTag status={loadStatus}>{LOAD_LABEL[loadStatus]}</StatusTag>
            <span className="ml-auto font-data text-xs tabular-nums text-muted-foreground">
              herd ~{Math.round(herdTarget)}%
            </span>
          </div>

          <div className="border-t border-border/60 pt-2">
            <EpidemicCurve />
          </div>
        </FramePanel>
      </Frame>
    </section>
  );
}
