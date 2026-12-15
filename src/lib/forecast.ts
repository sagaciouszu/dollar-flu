import { INTERVENTION_LABELS } from "@/lib/labels";
import { formatCompact } from "@/lib/series";
import { emptyEpi } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import { activeKinds } from "@/sim/interventions";
import { cashPressure, cashRelieved } from "@/sim/money";
import { resolveTrust } from "@/sim/resources";
import type { EventSeverity, InterventionKind, PatchEpi, RunConfig, Snapshot } from "@/sim/types";

/**
 * The resolution strip's next-day forecast: what tomorrow looks like, read
 * from the last two engine snapshots and the run config. Pure and
 * deterministic - it never advances or clones the engine, so every number is
 * a projection of the observed trend, not a second epi model.
 */
export type ForecastKind = "capacity" | "deaths" | "cash" | "measure" | "thread" | "event";

export interface ForecastItem {
  id: string;
  kind: ForecastKind;
  order: number;
  label: string;
  detail: string;
  severity: EventSeverity;
  value?: string;
  range?: [number, number];
}

export interface ForecastInput {
  day: number;
  config: RunConfig;
  snapshot: Snapshot;
  previous: Snapshot | null;
  pending: PendingTransmission[];
}

/** The minimum a follow-up needs; ScheduledTransmission (Task 4) is assignable to it. */
export interface PendingTransmission {
  id: string;
  dueDay: number;
  title: string;
}

/**
 * Stable order of the strip: capacity leads because it is the failure that
 * ends a run, threads trail because they are follow-ups rather than state.
 */
export const FORECAST_ORDER: Record<ForecastKind, number> = {
  capacity: 0,
  cash: 1,
  deaths: 2,
  measure: 3,
  thread: 4,
  event: 5,
};

/** Load bands shared with the capacity readouts: full above 1, tight at 0.8. */
const LOAD_DANGER = 1;
const LOAD_WARNING = 0.8;

/** Measures whose expiry reopens movement between patches. */
const TRAVEL_KINDS: ReadonlySet<InterventionKind> = new Set([
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
]);

const percent = (load: number): string => `${Math.round(load * 100)}%`;

/** Direction of the bed load between the last two snapshots. */
export type ForecastTrend = "RISING" | "FLAT" | "FALLING";

/** Bed load for one aggregate: hospitalized over beds scaled by its population. */
function loadOf(state: PatchEpi, capacityPer100k: number): number {
  const capacity = (capacityPer100k * epiTotal(state)) / 1e5;
  return capacity > 0 ? state.h / capacity : 0;
}

/**
 * Beds: the same load formula as the KPI readout (hospitalized over beds for
 * the actual population). Emit as soon as care is tight, even with no trend
 * to project; when the load is rising, project one step along the slope and
 * band the range in percent of capacity.
 */
function capacityItem(
  world: PatchEpi,
  yesterday: PatchEpi | null,
  config: RunConfig,
): ForecastItem | null {
  const capacityPer100k = config.params.capacityPer100k;
  if (capacityPer100k <= 0) return null;
  const load = loadOf(world, capacityPer100k);
  const loadYesterday = yesterday ? loadOf(yesterday, capacityPer100k) : null;
  const rising = loadYesterday !== null && load > loadYesterday;
  if (!rising && load < LOAD_WARNING) return null;
  const delta = loadYesterday === null ? 0 : load - loadYesterday;
  const projected = load + delta;
  const graded = rising ? projected : load;
  const severity: EventSeverity =
    graded > LOAD_DANGER ? "danger" : graded >= LOAD_WARNING ? "warning" : "info";
  const trend: ForecastTrend =
    loadYesterday === null ? "FLAT" : rising ? "RISING" : load < loadYesterday ? "FALLING" : "FLAT";
  return {
    id: "capacity:world",
    kind: "capacity",
    order: FORECAST_ORDER.capacity,
    label: "HOSPITAL CAPACITY",
    detail: rising
      ? `Beds are ${trend}: projected ${percent(projected)} full tomorrow, up from ${percent(load)}; ${Math.round(world.h)} hospitalized now and over-capacity care raises fatality.`
      : `Beds are ${trend} at ${percent(load)} full; ${Math.round(world.h)} hospitalized now and over-capacity care raises fatality.`,
    severity,
    value: percent(graded),
    ...(rising ? { range: [(projected - delta) * 100, (projected + delta) * 100] } : {}),
  };
}

/**
 * Deaths: only a positive yesterday-to-today delta is projected forward. The
 * range is the same daily delta either side of the projected total.
 */
function deathsItem(world: PatchEpi, yesterday: PatchEpi | null): ForecastItem | null {
  if (!yesterday) return null;
  const delta = world.d - yesterday.d;
  if (delta <= 0) return null;
  const projected = world.d + delta;
  return {
    id: "deaths:world",
    kind: "deaths",
    order: FORECAST_ORDER.deaths,
    label: "MORTALITY",
    detail: `Deaths rose by ${formatCompact(delta)} yesterday; the toll is projected at ${formatCompact(projected)} tomorrow and keeps climbing while care is short.`,
    severity: "warning",
    value: formatCompact(projected),
    range: [projected - delta, projected + delta],
  };
}

/**
 * Cash: the current regime, re-derived from the same inputs the engine's
 * events use (US deaths, government trust, strain, relief). Relief counts
 * only for finance measures active on the day - a guarantee scheduled for
 * later or already expired must not mask a run. Only pressure worth acting
 * on is listed; `normal` stays off the strip.
 */
function cashItem(input: ForecastInput, world: PatchEpi): ForecastItem | null {
  const us = input.snapshot.aggregates.get("US") ?? world;
  const regime = cashPressure({
    usDeaths: us.d,
    trust: resolveTrust(input.config, "contact"),
    strain: input.config.strain ?? 0,
    relieved: cashRelieved(activeKinds(input.config, input.day)),
  });
  if (regime === "normal") return null;
  const run = regime === "run";
  return {
    id: `cash:${regime}`,
    kind: "cash",
    order: FORECAST_ORDER.cash,
    label: run ? "BANK RUN" : "HOARDING",
    detail: run
      ? "A bank run is under way; cash pressure is high and the fomite route is amplifying. A bank holiday or deposit guarantee relieves it."
      : "Deposit withdrawals are building; cash pressure is rising and the fomite route amplifies with it. A bank holiday or deposit guarantee relieves it.",
    severity: run ? "danger" : "warning",
    value: run ? "BANK RUN" : "HOARDING",
  };
}

/** Measures whose end day is tomorrow: list each so the board can plan for the lapse. */
function measureItems(input: ForecastInput): ForecastItem[] {
  return input.config.interventions
    .filter((entry) => entry.endDay === input.day + 1)
    .map((entry, index) => {
      const name = INTERVENTION_LABELS[entry.kind];
      const consequence = TRAVEL_KINDS.has(entry.kind)
        ? "travel resumes and new patches can be seeded again"
        : "its protection lapses";
      return {
        id: `measure:${entry.kind}:${entry.startDay}:${index}`,
        kind: "measure",
        order: FORECAST_ORDER.measure,
        label: name.toUpperCase(),
        detail: `${name} ends tomorrow; ${consequence}.`,
        severity: "info",
      };
    });
}

/** Pending follow-ups due tomorrow, in the order the thread system scheduled them. */
function threadItems(input: ForecastInput): ForecastItem[] {
  return input.pending
    .filter((pending) => pending.dueDay === input.day + 1)
    .map((pending) => ({
      id: `thread:${pending.id}`,
      kind: "thread",
      order: FORECAST_ORDER.thread,
      label: pending.title,
      detail: `${pending.title} is due tomorrow; follow it up to keep the response ahead of it.`,
      severity: "info",
    }));
}

/** Everything the resolution strip should warn about for the next day, ordered. */
export function forecastNextDay(input: ForecastInput): ForecastItem[] {
  const world = input.snapshot.aggregates.get("WORLD") ?? emptyEpi();
  const yesterday = input.previous?.aggregates.get("WORLD") ?? null;
  const items: (ForecastItem | null)[] = [
    capacityItem(world, yesterday, input.config),
    cashItem(input, world),
    deathsItem(world, yesterday),
    ...measureItems(input),
    ...threadItems(input),
  ];
  return items
    .filter((item): item is ForecastItem => item !== null)
    .sort((a, b) => a.order - b.order);
}
