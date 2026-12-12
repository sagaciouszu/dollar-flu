import { StatLine, type Tone } from "@/components/shd/kit";
import { CONDITION_THRESHOLDS } from "@/lib/condition";
import { LOAD_STATUS, statusOfLoad } from "@/lib/status";
import type { CashPressure } from "@/sim/money";
import { ConditionInstrument, type LoadTrend, useSituationReadout } from "./ConditionInstrument";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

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

/**
 * The right-edge status instrument: condition first, then the graded readouts
 * that feed it - bed load, both trust reservoirs (the lower one is binding),
 * strain and the cash regime. Hairlines and type do the separating; there are
 * no card containers.
 */
export function StatusRail() {
  const { condition, hospitalLoad, loadTrend, trustGovernment, trustPublicHealth, strain, cash } =
    useSituationReadout();
  const loadStatus = statusOfLoad(hospitalLoad);
  const trend = TREND[loadTrend];
  // Ties keep the ladder's own rule: public health is the lower reservoir.
  const governmentBinding = trustGovernment < trustPublicHealth;
  const strainState = strainMeta(strain);
  const cashState = CASH_META[cash];

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-1">
      <ConditionInstrument condition={condition} />

      <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
        <StatLine
          label="Hospital load"
          value={`${percent(hospitalLoad)} ${trend.glyph}`}
          meter={hospitalLoad}
          tone={LOAD_STATUS[loadStatus].tone}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="hud-meta hud-meta-sub text-xs">{LOAD_STATUS[loadStatus].label}</span>
          <span className="font-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
            TREND {trend.word}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <span className="hud-meta hud-meta-sub">Trust reservoirs</span>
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

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <StatLine
          label="Social strain"
          value={`${Math.round(strain)} ${strainState.word}`}
          meter={strain / 100}
          tone={strainState.tone}
        />
        <StatLine
          label="Cash regime"
          value={`${cashState.glyph} ${cashState.word}`}
          tone={cashState.tone}
        />
      </div>
    </div>
  );
}
