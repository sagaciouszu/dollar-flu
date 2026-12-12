import { SegmentedMeter, StatLine, type Tone } from "@/components/shd/kit";
import { InfoTip } from "@/components/ui-hints/InfoTip";
import { CONDITION_THRESHOLDS } from "@/lib/condition";
import { LOAD_STATUS, statusOfLoad } from "@/lib/status";
import type { CashPressure } from "@/sim/money";
import { useSandbox } from "@/store/sandbox";
import { ConditionInstrument, type LoadTrend, useSituationReadout } from "./ConditionInstrument";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const TONE_TEXT: Record<Tone, string> = {
  default: "text-foreground",
  danger: "text-destructive",
  success: "text-success",
  warning: "text-warning",
};

const TREND: Record<LoadTrend, { glyph: string; word: string }> = {
  rising: { glyph: "▲", word: "RISING" },
  falling: { glyph: "▼", word: "FALLING" },
  flat: { glyph: "·", word: "FLAT" },
};

/** Strain bands reuse the condition ladder's thresholds so words cannot drift. */
function strainMeta(strain: number): { word: string; tone: Tone } {
  const { strained, critical, collapsed } = CONDITION_THRESHOLDS.strain;
  if (strain >= collapsed) return { word: "UNRAVELLING", tone: "danger" };
  if (strain >= critical) return { word: "CRITICAL", tone: "danger" };
  if (strain >= strained) return { word: "STRAINED", tone: "warning" };
  return { word: "NOMINAL", tone: "default" };
}

const CASH_META: Record<CashPressure, { glyph: string; word: string; tone: Tone }> = {
  normal: { glyph: "●", word: "NORMAL", tone: "default" },
  hoarding: { glyph: "▲", word: "HOARDING", tone: "warning" },
  run: { glyph: "■", word: "BANK RUN", tone: "danger" },
};

const HINTS = {
  condition:
    "The run's overall condition: stable, strained, critical, imminent or collapsed. It reads the worst of beds, trust, strain and cash, and projects days to the next failure threshold.",
  beds: "Hospital beds in use against surge-adjusted capacity. Above 100% care is overwhelmed and the death rate climbs; under 80% is headroom.",
  trust:
    "Confidence in the agency. Government trust drives adherence to contact measures; public-health trust drives vaccination and isolation. The lower reservoir binds.",
  strain:
    "Social cost of sustained restriction and enforcement. Rising strain feeds protest, court challenges and lost compliance.",
  cash: "Cash pressure from deaths, distrust and strain. Hoarding and bank runs speed the money route of the outbreak.",
  trend: "Direction of the bed load since the previous recorded day.",
} as const;

/** One summary cell: a labelled, explained value with an optional meter. */
function ResourceCell({
  label,
  hint,
  value,
  meter,
  tone = "default",
  glyph,
}: {
  label: string;
  hint: string;
  value: string;
  meter?: number;
  tone?: Tone;
  glyph?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1" data-resource={label.toLowerCase()}>
      <InfoTip hint={hint} side="left">
        <span className="hud-meta text-xs">{label}</span>
      </InfoTip>
      <span className="flex min-w-0 items-baseline gap-1 font-data text-sm tabular-nums text-foreground">
        {glyph && (
          <span aria-hidden="true" className={TONE_TEXT[tone]}>
            {glyph}
          </span>
        )}
        <span className="truncate">{value}</span>
      </span>
      {meter !== undefined && <SegmentedMeter value={meter} segments={8} tone={tone} />}
    </div>
  );
}

/**
 * The right-edge status instrument: condition first, then a compact resource
 * summary - beds, trust, strain, cash - where every readout explains itself on
 * hover or focus. Details follow beneath. Hairlines and type separate; there
 * are no card containers.
 */
export function StatusRail() {
  const day = useSandbox((s) => s.day);
  const { condition, hospitalLoad, loadTrend, trustGovernment, trustPublicHealth, strain, cash } =
    useSituationReadout();
  const loadStatus = statusOfLoad(hospitalLoad);
  const trend = TREND[loadTrend];
  // Ties keep the ladder's own rule: public health is the lower reservoir.
  const governmentBinding = trustGovernment < trustPublicHealth;
  const bindingTrust = Math.min(trustGovernment, trustPublicHealth);
  const strainState = strainMeta(strain);
  const cashState = CASH_META[cash];

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-1">
      <div className="flex items-center justify-between gap-2">
        <InfoTip hint={HINTS.condition} side="left">
          <span className="hud-meta hud-meta-sub">Situation</span>
        </InfoTip>
        <span className="font-data text-xs tabular-nums text-muted-foreground">
          {day > 0 ? `DAY ${String(day).padStart(3, "0")}` : "DAY ZERO"}
        </span>
      </div>
      <ConditionInstrument condition={condition} />

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <span className="hud-meta hud-meta-sub">Resources</span>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <ResourceCell
            label="Beds"
            hint={HINTS.beds}
            value={`${percent(hospitalLoad)} ${trend.glyph}`}
            meter={hospitalLoad}
            tone={LOAD_STATUS[loadStatus].tone}
          />
          <ResourceCell
            label="Trust"
            hint={HINTS.trust}
            value={percent(bindingTrust)}
            meter={bindingTrust}
            tone={bindingTrust <= 0.25 ? "danger" : bindingTrust <= 0.4 ? "warning" : "default"}
          />
          <ResourceCell
            label="Strain"
            hint={HINTS.strain}
            value={`${Math.round(strain)} ${strainState.word}`}
            meter={strain / 100}
            tone={strainState.tone}
          />
          <ResourceCell
            label="Cash"
            hint={HINTS.cash}
            value={cashState.word}
            glyph={cashState.glyph}
            tone={cashState.tone}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
        <div className="flex items-center justify-between gap-2">
          <InfoTip hint={HINTS.beds} side="left">
            <span className="hud-meta hud-meta-sub">Hospital load</span>
          </InfoTip>
          <InfoTip hint={HINTS.trend} side="left">
            <span className="font-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
              TREND {trend.word}
            </span>
          </InfoTip>
        </div>
        <StatLine
          label={LOAD_STATUS[loadStatus].label}
          value={`${percent(hospitalLoad)} ${trend.glyph}`}
          meter={hospitalLoad}
          tone={LOAD_STATUS[loadStatus].tone}
        />
      </div>

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <InfoTip hint={HINTS.trust} side="left">
          <span className="hud-meta hud-meta-sub">Trust reservoirs</span>
        </InfoTip>
        <StatLine
          label={governmentBinding ? "Government · binding" : "Government"}
          value={percent(trustGovernment)}
          meter={trustGovernment}
          tone={governmentBinding ? "warning" : "default"}
        />
        <StatLine
          label={governmentBinding ? "Public health" : "Public health · binding"}
          value={percent(trustPublicHealth)}
          meter={trustPublicHealth}
          tone={governmentBinding ? "default" : "warning"}
        />
      </div>
    </div>
  );
}
