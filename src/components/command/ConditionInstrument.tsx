import type { Tone } from "@/components/shd/kit";
import { type ConditionState, conditionOf } from "@/lib/condition";
import { type CommandIntegrity, commandIntegrityOf } from "@/lib/integrity";
import { kpis } from "@/lib/series";
import { cn } from "@/lib/utils";
import {
  activeKinds,
  activeModifiers,
  combinedModifier,
  vaccineProtection,
} from "@/sim/interventions";
import { type CashPressure, cashPressure, cashRelieved } from "@/sim/money";
import { resolveTrust } from "@/sim/resources";
import { useCapacityPer100k, useSandbox } from "@/store/sandbox";

/** Direction of the bed load between the last two recorded days. */
export type LoadTrend = "rising" | "falling" | "flat";

/** Everything the status rail grades, derived once from the run state. */
export interface SituationReadout {
  condition: ConditionState;
  hospitalLoad: number;
  /** The same load counted against staffed beds only: the top of its range. */
  hospitalLoadStaffed: number;
  loadTrend: LoadTrend;
  trustGovernment: number;
  trustPublicHealth: number;
  strain: number;
  cash: CashPressure;
  /** Hospital load for the last two weeks, oldest first. */
  loadSeries: number[];
  /** Active cases as a share of the world population. */
  activeShare: number;
  /** Guard deployment strength, 0 when none: the stage prices the street. */
  guardStrength: number;
  /** The desk's hold on the Guard, printed by the command strip and read by the autonomy events. */
  commandIntegrity: CommandIntegrity;
  /** Effective reproduction number for the world aggregate. */
  rt: number;
  /** World deaths now, and yesterday's for the condition's death dimension. */
  deaths: number;
  deathsYesterday: number;
  /** Hospital load yesterday, null on the first day. */
  loadYesterday: number | null;
  /** US deaths, the cash pressure's own input. */
  usDeaths: number;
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
  // Rt is the effective number: measures and vaccine protection are in it,
  // the same two the telegraph prices. The raw R0 x S/N would make the
  // "Rt at or below 0.7" objective unreadable.
  const contactModifier = combinedModifier(config, day);
  const protection = vaccineProtection(config, day);
  const current = snapshot ? kpis(snapshot, "WORLD", params, contactModifier, protection) : null;
  const before = previous
    ? kpis(previous, "WORLD", params, combinedModifier(config, day - 1), protection)
    : null;

  const hospitalLoad =
    current && current.capacity > 0 ? current.hospitalized / current.capacity : 0;
  // Surge beds are part of the denominator above; without them the load is
  // higher. The two readings are the honest range of "how full are the wards".
  const hospitalLoadStaffed =
    current && current.capacity > 0 && config.params.capacityPer100k > 0
      ? (current.hospitalized / current.capacity) *
        (capacityPer100k / config.params.capacityPer100k)
      : hospitalLoad;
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
  const loadSeries: number[] = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const frame = history.at(day - offset);
    if (!frame) continue;
    const frameKpis = kpis(frame, "WORLD", params);
    loadSeries.push(frameKpis.capacity > 0 ? frameKpis.hospitalized / frameKpis.capacity : 0);
  }
  const activeShare = current ? current.active / Math.max(1, current.population) : 0;
  const usDeaths = snapshot?.aggregates.get("US")?.d ?? deaths;
  const guardStrength = activeModifiers(config, day).guardDeployment ?? 0;
  const commandIntegrity = commandIntegrityOf({ strain, trustGovernment, guardStrength });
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
    hospitalLoadStaffed,
    loadTrend,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    loadSeries,
    activeShare,
    guardStrength,
    commandIntegrity,
    rt: current?.rt ?? 0,
    deaths,
    deathsYesterday,
    loadYesterday,
    usDeaths,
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
          key={condition.id}
          aria-hidden="true"
          className={cn(
            "kit-anim-flicker mt-0.5 shrink-0 font-data text-base leading-none",
            TONE_TEXT[condition.tone],
          )}
        >
          {condition.glyph}
        </span>
        {/* Static text: the day beat owns the announcement and the collapse
            banner owns imminent/collapsed, so the rail never re-announces. */}
        <span className="condition-word hud-primary min-w-0 leading-none font-semibold">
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

/**
 * The compact condition readout for the command bar, shown below lg where
 * the status rail is hidden: a chip from sm up and a plain condition line on
 * the narrowest widths. Word and glyph always travel with the tone.
 */
export function ConditionChip({
  condition,
  focused = false,
}: {
  condition?: ConditionState;
  /** Map focus unmounts the status rail, so the chip must stay readable at lg. */
  focused?: boolean;
}) {
  if (condition) return <ConditionChipReadout condition={condition} focused={focused} />;
  return <LiveConditionChip focused={focused} />;
}

function LiveConditionChip({ focused }: { focused: boolean }) {
  const { condition } = useSituationReadout();
  return <ConditionChipReadout condition={condition} focused={focused} />;
}

function ConditionChipReadout({
  condition,
  focused,
}: {
  condition: ConditionState;
  focused: boolean;
}) {
  return (
    <span
      role="note"
      aria-label={`Condition: ${condition.label}`}
      data-testid="condition-chip"
      data-condition={condition.id}
      data-tone={condition.tone}
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-1 overflow-hidden font-data text-xs uppercase tracking-widest",
        // The status rail owns the readout from board up; while the map is
        // focused that rail is unmounted, so the chip is the only readout left.
        // Below 600 the bar chip is the only readout; from 600 the chip row
        // (600-1007) or the status rail (board+) carries it instead.
        !focused && "min-[600px]:hidden",
        "sm:border sm:border-current sm:px-1.5 sm:py-0.5",
        TONE_TEXT[condition.tone],
      )}
    >
      <span aria-hidden="true" className="shrink-0">
        {condition.glyph}
      </span>
      <span className="condition-word truncate">{condition.label}</span>
    </span>
  );
}
