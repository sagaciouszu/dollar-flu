import type { Tone } from "@/components/shd/kit";
import { type ConditionState, conditionOf } from "@/lib/condition";
import { kpis } from "@/lib/series";
import { cn } from "@/lib/utils";
import { activeKinds } from "@/sim/interventions";
import { type CashPressure, cashPressure, cashRelieved } from "@/sim/money";
import { resolveTrust } from "@/sim/resources";
import { useCapacityPer100k, useSandbox } from "@/store/sandbox";

/** Direction of the bed load between the last two recorded days. */
export type LoadTrend = "rising" | "falling" | "flat";

/** Everything the status rail grades, derived once from the run state. */
export interface SituationReadout {
  condition: ConditionState;
  hospitalLoad: number;
  loadTrend: LoadTrend;
  trustGovernment: number;
  trustPublicHealth: number;
  strain: number;
  cash: CashPressure;
}

/**
 * One store-derived read of the situation: the same world load, split trust,
 * strain and cash regime that feed the condition ladder. Pure projection of
 * the observed run - it never advances or clones the engine.
 */
export function useSituationReadout(): SituationReadout {
  const history = useSandbox((s) => s.history);
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const capacityPer100k = useCapacityPer100k();

  const snapshot = history.at(day) ?? history.at(history.days[history.days.length - 1] ?? 0);
  const previous = history.at(day - 1);
  // Surge measures raise effective capacity in the engine; the readout must agree.
  const params =
    capacityPer100k === config.params.capacityPer100k
      ? config.params
      : { ...config.params, capacityPer100k };
  const current = snapshot ? kpis(snapshot, "WORLD", params) : null;
  const before = previous ? kpis(previous, "WORLD", params) : null;

  const hospitalLoad =
    current && current.capacity > 0 ? current.hospitalized / current.capacity : 0;
  const loadYesterday =
    before && before.capacity > 0 ? before.hospitalized / before.capacity : null;
  const deaths = current?.deaths ?? 0;
  const deathsYesterday = before?.deaths ?? 0;
  const trustGovernment = resolveTrust(config, "contact");
  const trustPublicHealth = resolveTrust(config, "medical");
  const strain = config.strain ?? 0;
  const cash = cashPressure({
    usDeaths: snapshot?.aggregates.get("US")?.d ?? deaths,
    trust: trustGovernment,
    strain,
    relieved: cashRelieved(activeKinds(config, day)),
  });
  const condition = conditionOf({
    hospitalLoad,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    deaths,
    deathsYesterday,
    loadYesterday,
  });
  const loadTrend: LoadTrend =
    loadYesterday === null
      ? "flat"
      : hospitalLoad > loadYesterday + 1e-6
        ? "rising"
        : hospitalLoad < loadYesterday - 1e-6
          ? "falling"
          : "flat";

  return {
    condition,
    hospitalLoad,
    loadTrend,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
  };
}

const TONE_TEXT: Record<Tone, string> = {
  default: "text-foreground",
  danger: "text-destructive",
  success: "text-success",
  warning: "text-warning",
};

/**
 * The condition instrument: the ladder word in Borda with its glyph, the
 * causing dimension and the projected days to failure. Text is always
 * present; colour rides on the glyph only, so the state never reads by hue.
 */
function ConditionReadout({ condition }: { condition: ConditionState }) {
  return (
    <div className="flex flex-col gap-1" data-condition={condition.id}>
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 shrink-0 font-data text-base leading-none",
            TONE_TEXT[condition.tone],
          )}
        >
          {condition.glyph}
        </span>
        <span aria-live="polite" className="hud-title min-w-0 text-lg leading-none font-semibold">
          {condition.label}
        </span>
      </div>
      {condition.cause && (
        <span className="font-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
          {`CAUSE // ${condition.cause}`}
        </span>
      )}
      {condition.daysToFailure !== null && (
        <span className="font-data text-xs uppercase tracking-[0.14em] text-muted-foreground">
          DAYS TO FAILURE {String(condition.daysToFailure).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}

export function ConditionInstrument({ condition }: { condition?: ConditionState }) {
  if (condition) return <ConditionReadout condition={condition} />;
  return <LiveConditionInstrument />;
}

function LiveConditionInstrument() {
  const { condition } = useSituationReadout();
  return <ConditionReadout condition={condition} />;
}
