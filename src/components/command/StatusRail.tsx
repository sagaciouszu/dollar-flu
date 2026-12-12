import { Sparkline } from "@/components/dashboard/Sparkline";
import { SegmentedMeter, StatLine, type Tone } from "@/components/shd/kit";
import { InfoTip } from "@/components/ui-hints/InfoTip";
import { CONDITION_THRESHOLDS } from "@/lib/condition";
import { LOAD_STATUS, statusOfLoad } from "@/lib/status";
import { activeInterventions } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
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
    "What state the run is in: stable, strained, critical, failing soon or collapsed. It watches beds, trust, strain and cash, and counts the days until the next limit is crossed.",
  beds: "How full the hospitals are. Over 100% means care is overwhelmed and more people die. Under 80% leaves room to absorb a surge.",
  trust:
    "How much people trust the agency. Low trust means fewer people follow orders: closures work less, and vaccination and isolation are refused more. Government trust governs closures; public-health trust governs medical measures. The lower one limits you.",
  strain:
    "The social cost of restrictions. The longer and harsher they run, the higher it climbs: protests, court challenges and people ignoring orders follow.",
  cash: "Why cash is on the board: this disease spreads on money. Deaths, fear and bank runs move more cash, and more cash means more infection. A bank holiday or a deposit guarantee calms it.",
  trend: "Which way hospital use is moving since the last day.",
  directives:
    "Every measure in force right now, how long it has run and what it is doing. Temporary measures can be renewed or lifted in Controls; standing orders are permanent.",
} as const;

/** What one in-force measure is doing, in the measure registry's own numbers. */
function effectOf(entry: ReturnType<typeof activeInterventions>[number]): string {
  const def = MEASURES[entry.kind];
  const parts: string[] = [];
  const contact = def.contactAtFull * entry.strength;
  if (contact > 0) parts.push(`CONTACT -${Math.round(contact * 100)}%`);
  if (def.travelAtFull)
    parts.push(`TRAVEL -${Math.round(def.travelAtFull * entry.strength * 100)}%`);
  // Surge raises effective capacity by 1.5x at full strength (engine capacity.ts).
  if (entry.kind === "surge") parts.push(`CAPACITY +${Math.round(entry.strength * 150)}%`);
  if (entry.severity) {
    const { restriction, enforcement } = entry.severity;
    parts.push(enforcement > 0 ? `R${restriction} · E${enforcement}` : `R${restriction}`);
  }
  return parts.length > 0 ? parts.join(" // ") : "IN FORCE";
}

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
  const {
    condition,
    hospitalLoad,
    loadTrend,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    loadSeries,
  } = useSituationReadout();
  const loadStatus = statusOfLoad(hospitalLoad);
  const trend = TREND[loadTrend];
  // Ties keep the ladder's own rule: public health is the lower reservoir.
  const governmentBinding = trustGovernment < trustPublicHealth;
  const bindingTrust = Math.min(trustGovernment, trustPublicHealth);
  const strainState = strainMeta(strain);
  const cashState = CASH_META[cash];
  const config = useSandbox((s) => s.config);
  const active = activeInterventions(config, day);

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-1">
      <div className="flex items-center justify-between gap-2">
        <InfoTip hint={HINTS.condition} side="left">
          <span className="hud-meta hud-meta-sub">Status</span>
        </InfoTip>
        <span className="font-data text-xs tabular-nums text-muted-foreground">
          {day > 0 ? `DAY ${String(day).padStart(3, "0")}` : "DAY ZERO"}
        </span>
      </div>
      <ConditionInstrument condition={condition} />

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <span className="hud-meta hud-meta-sub">At a glance</span>
        <div className="grid grid-cols-1 gap-y-2">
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
            <span className="hud-meta hud-meta-sub">Hospital capacity</span>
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
        <div className="flex items-end gap-2">
          <Sparkline values={loadSeries} className="h-6 min-w-0 flex-1 text-primary" />
          <span className="hud-meta hud-meta-sub shrink-0">14D</span>
        </div>
      </div>

      <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
        <div className="flex items-center justify-between gap-2">
          <InfoTip hint={HINTS.directives} side="left">
            <span className="hud-meta hud-meta-sub">Active directives</span>
          </InfoTip>
          <span className="font-data text-xs tabular-nums text-muted-foreground">
            {String(active.length).padStart(2, "0")}
          </span>
        </div>
        {active.length === 0 ? (
          <span className="text-xs text-muted-foreground">None in force</span>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {active.map((entry) => {
              const duration =
                entry.endDay === undefined
                  ? `SINCE DAY ${entry.startDay} · OPEN`
                  : `${Math.max(0, entry.endDay - day)} DAYS LEFT`;
              return (
                <li
                  key={`${entry.kind}-${entry.startDay}`}
                  className="flex flex-col gap-0.5 border-b border-border/30 pb-1 last:border-b-0 last:pb-0"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="hud-title min-w-0 truncate text-xs">
                      {MEASURES[entry.kind].label}
                    </span>
                    <span className="shrink-0 font-data text-xs tabular-nums text-muted-foreground">
                      {duration}
                    </span>
                  </span>
                  <span className="font-data text-xs text-muted-foreground">{effectOf(entry)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
        <InfoTip hint={HINTS.trust} side="left">
          <span className="hud-meta hud-meta-sub">Public trust</span>
        </InfoTip>
        <StatLine
          label={governmentBinding ? "Government · lowest" : "Government"}
          value={percent(trustGovernment)}
          meter={trustGovernment}
          tone={governmentBinding ? "warning" : "default"}
        />
        <StatLine
          label={governmentBinding ? "Public health" : "Public health · lowest"}
          value={percent(trustPublicHealth)}
          meter={trustPublicHealth}
          tone={governmentBinding ? "default" : "warning"}
        />
      </div>
    </div>
  );
}
