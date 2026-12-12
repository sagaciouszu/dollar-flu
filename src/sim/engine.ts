import { patchCentroids } from "@/data/geo";
import { AGGREGATE_IDS, emptyEpi, sumLeaves } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { stepPatch } from "@/sim/disease";
import { type EventContext, type EventDef, type EventMemory, evaluateEvents } from "@/sim/events";
import { activeInterventions, activeModifiers, combinedModifier } from "@/sim/interventions";
import { cashPressureFactor, cashRelieved } from "@/sim/money";
import { resolveTrust, type TrustTarget } from "@/sim/resources";
import { type Attribution, attribution } from "@/sim/rt";
import { STRAIN_DECAY_PER_DAY, strainPerDay, TRUST_DRIFT_PER_DAY } from "@/sim/severity";
import { eventDefsFor } from "@/sim/stories";
import {
  applyTravel,
  arrivalQuarantineScaleFor,
  buildTravelMatrix,
  HUB_BOOST,
  TRAVEL_CALIBRATION,
  type TravelMatrix,
  travelScaleFor,
  voluntaryTravelScale,
} from "@/sim/travel";
import type {
  DiseaseParams,
  EventRecord,
  Intervention,
  Level,
  PatchEpi,
  PatchId,
  PatchTree,
  RunConfig,
  Snapshot,
} from "@/sim/types";

/** Daily travellers modelled at each level: world air, US domestic, NYC metro. */
export const TRAVEL_SCALE: Record<Level, number> = {
  0: 9_000_000,
  1: 2_500_000,
  2: 3_000_000,
};

export class OutbreakEngine {
  readonly tree: PatchTree;
  private config: RunConfig;
  private readonly matrices: Record<Level, TravelMatrix>;
  private readonly patches = new Map<PatchId, PatchEpi>();
  private readonly eventMemory: EventMemory = {
    fired: new Set(),
    lastDay: new Map(),
    counts: new Map(),
  };
  private readonly records: EventRecord[] = [];
  private readonly eventDefs: EventDef[];
  private currentDay = 0;
  private interventions: Intervention[];
  private prevWorldActive: number | undefined;

  constructor(tree: PatchTree, config: RunConfig) {
    this.tree = tree;
    this.config = config;
    this.interventions = [...config.interventions];
    this.eventDefs = eventDefsFor(config);
    const centroids = patchCentroids(tree);
    this.matrices = {
      0: buildTravelMatrix(tree, 0, centroids, {
        totalDailyTravelers: TRAVEL_SCALE[0],
        hubBoost: HUB_BOOST[0],
        ...TRAVEL_CALIBRATION[0],
      }),
      1: buildTravelMatrix(tree, 1, centroids, {
        totalDailyTravelers: TRAVEL_SCALE[1],
        hubBoost: HUB_BOOST[1],
        ...TRAVEL_CALIBRATION[1],
      }),
      2: buildTravelMatrix(tree, 2, centroids, {
        totalDailyTravelers: TRAVEL_SCALE[2],
        hubBoost: HUB_BOOST[2],
        ...TRAVEL_CALIBRATION[2],
      }),
    };
    const immuneFraction = Math.max(0, Math.min(1, this.config.params.initialImmuneFraction ?? 0));
    for (const leaf of tree.leaves) {
      const population = tree.nodes.get(leaf)?.population ?? 0;
      const recovered = population * immuneFraction;
      this.patches.set(leaf, {
        ...emptyEpi(),
        s: Math.max(0, population - recovered),
        r: recovered,
      });
    }
    this.seed();
    this.collectEvents(0);
  }

  private collectEvents(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const entries = activeInterventions(runConfig, day);
    const world = this.aggregate("WORLD");
    const worldActive =
      world.e.reduce((acc, value) => acc + value, 0) +
      world.i.reduce((acc, value) => acc + value, 0) +
      world.h;
    const worldActiveDelta =
      this.prevWorldActive === undefined ? 0 : worldActive - this.prevWorldActive;
    this.prevWorldActive = worldActive;
    const ctx: EventContext = {
      day,
      tree: this.tree,
      aggregate: (id) => this.aggregate(id),
      capacity: (id) =>
        (this.config.params.capacityPer100k * (this.tree.nodes.get(id)?.population ?? 0)) / 1e5,
      // Active entries only: an expired campaign must not count as present
      // for detectors (misinformation, vaccine shock, protest-unrest).
      interventions: new Set(entries.map((entry) => entry.kind)),
      strain: this.config.strain ?? 0,
      trustGovernment: resolveTrust(this.config, "contact"),
      trustPublicHealth: resolveTrust(this.config, "medical"),
      entries,
      vaccineReleased: entries.some((entry) => entry.kind === "massVax"),
      vaccineEfficacy: this.config.params.vaccineEfficacy ?? 1,
      worldActiveDelta,
      worldActiveCasesFalling: worldActiveDelta < 0,
      recentlyEndedEntries: this.interventions.filter(
        (entry) =>
          (entry.kind === "travelDomestic" ||
            entry.kind === "travelIntl" ||
            entry.kind === "travelQuarantine") &&
          entry.endDay !== undefined &&
          day - entry.endDay >= 0 &&
          day - entry.endDay <= 7,
      ),
    };
    const records = evaluateEvents(this.eventDefs, ctx, this.eventMemory);
    for (const record of records) {
      const delta = record.effects?.trustGovernment;
      if (delta) {
        this.setTrustReservoir("government", resolveTrust(this.config, "contact") + delta);
      }
      const publicHealthDelta = record.effects?.trustPublicHealth;
      if (publicHealthDelta) {
        this.setTrustReservoir(
          "publicHealth",
          resolveTrust(this.config, "medical") + publicHealthDelta,
        );
      }
      const measure = record.effects?.measure;
      if (measure) {
        // Enact the measure for its duration, replacing any active entry of
        // the same kind (e.g. a vaccine-safety-shock pause replaces the
        // running massVax campaign with a strength-0 entry for 14 days).
        // Severity is inherited from the replaced entry, as applyIntervention does.
        const inherited = this.interventions.find(
          (entry) => entry.kind === measure.kind && entry.severity,
        )?.severity;
        this.interventions = [
          ...this.interventions.filter((entry) => entry.kind !== measure.kind),
          {
            kind: measure.kind,
            startDay: record.day,
            endDay: record.day + measure.days,
            strength: measure.strength,
            ...(inherited ? { severity: inherited } : {}),
          },
        ];
        this.config = { ...this.config, interventions: [...this.interventions] };
      }
      if (record.invalidatesInstance && record.instanceKey) {
        const sep = record.instanceKey.lastIndexOf(":");
        const kind = record.instanceKey.slice(0, sep);
        const startDay = Number(record.instanceKey.slice(sep + 1));
        // A lifted travel-kind measure ends today (stamped endDay) rather
        // than vanishing, so travel-rebound can observe it recently ended.
        this.interventions = this.interventions.flatMap((entry) => {
          if (!(entry.kind === kind && entry.startDay === startDay)) return [entry];
          return kind === "travelDomestic" || kind === "travelIntl" || kind === "travelQuarantine"
            ? [{ ...entry, endDay: record.day }]
            : [];
        });
        this.config = { ...this.config, interventions: [...this.interventions] };
      }
    }
    this.records.push(...records);
  }

  /** Sets accumulated social strain (never negative), like setTrust. */
  setStrain(value: number): void {
    this.config = { ...this.config, strain: Math.max(0, value) };
  }

  /** Accrues one day of strain from the interventions active that day. */
  /**
   * Legitimacy drifts down from the pressure the run is under: social strain
   * for the government reservoir, sustained hospital overload for public
   * health. Small per day, decisive over a bad month, and independent of any
   * order the player did or did not give.
   */
  private driftTrust(day: number): void {
    const strain = Math.min(1, (this.config.strain ?? 0) / 100);
    const government = resolveTrust(this.config, "contact");
    const nextGovernment = Math.max(0, government - TRUST_DRIFT_PER_DAY * strain);
    if (nextGovernment !== government) this.setTrustReservoir("government", nextGovernment);
    const overload = Math.max(0, Math.min(1, this.hospitalLoad(day) - 1));
    const publicHealth = resolveTrust(this.config, "medical");
    const nextPublicHealth = Math.max(0, publicHealth - TRUST_DRIFT_PER_DAY * 0.5 * overload);
    if (nextPublicHealth !== publicHealth) this.setTrustReservoir("publicHealth", nextPublicHealth);
  }

  private accrueStrain(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const added = activeInterventions(runConfig, day).reduce(
      (sum, entry) => sum + strainPerDay(entry),
      0,
    );
    // Restrictions add strain; a quiet day lets it ease, so lifting measures
    // is a real concession and the social-licence loop has a brake.
    const next = Math.max(0, (this.config.strain ?? 0) + added - STRAIN_DECAY_PER_DAY);
    if (next !== (this.config.strain ?? 0)) this.setStrain(next);
  }

  private seed(): void {
    const target = this.config.seedLocation ? this.patches.get(this.config.seedLocation) : null;
    if (target) {
      const amount = Math.min(this.config.initialInfections, Math.max(0, target.s));
      target.i[0] += amount;
      target.s -= amount;
      return;
    }
    const nycLeaves = this.tree.leaves.filter((id) => id.startsWith("US-NY-NYC-"));
    const total = nycLeaves.reduce(
      (acc, id) => acc + (this.tree.nodes.get(id)?.population ?? 0),
      0,
    );
    let remaining = this.config.initialInfections;
    for (const id of nycLeaves) {
      const share = total > 0 ? (this.tree.nodes.get(id)?.population ?? 0) / total : 0;
      const count = Math.round(this.config.initialInfections * share);
      const state = this.patches.get(id);
      if (!state) continue;
      const placed = Math.min(count, Math.max(0, state.s));
      state.i[0] += placed;
      state.s -= placed;
      remaining -= placed;
    }
    // rounding leftovers go to the largest NYC patch
    if (remaining > 0 && nycLeaves.length > 0) {
      const largest = nycLeaves.reduce((best, id) =>
        (this.tree.nodes.get(id)?.population ?? 0) > (this.tree.nodes.get(best)?.population ?? 0)
          ? id
          : best,
      );
      const state = this.patches.get(largest);
      if (state) {
        const placed = Math.min(remaining, Math.max(0, state.s));
        state.i[0] += placed;
        state.s -= placed;
      }
    }
  }

  get day(): number {
    return this.currentDay;
  }

  get configRef(): RunConfig {
    return { ...this.config, interventions: this.interventions };
  }

  setInterventions(interventions: Intervention[]): void {
    this.interventions = [...interventions];
    this.config = { ...this.config, interventions: [...interventions] };
  }

  /** Applies a trust change (an order's cost) to the running model. */
  setTrust(trust: number): void {
    this.config = { ...this.config, trust: Math.max(0, Math.min(1, trust)) };
  }

  /** Sets one trust reservoir (government or public health), clamped to 0-1. */
  setTrustReservoir(target: TrustTarget, value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.config =
      target === "government"
        ? { ...this.config, trustGovernment: clamped }
        : { ...this.config, trustPublicHealth: clamped };
  }

  /** Multiplier on transmission from scheduled interventions. */
  private interventionModifier(): number {
    return combinedModifier({ ...this.config, interventions: this.interventions }, this.currentDay);
  }

  /** Behaviour change as deaths become visible, when the run has panic enabled. */
  private panicModifier(): number {
    if (!this.config.panicBehavior) return 1;
    const deaths = this.aggregate("US").d;
    const population = this.tree.nodes.get("US")?.population ?? 1;
    return 1 - Math.min(0.3, (deaths / population) * 300);
  }

  /**
   * Continuous cash-pressure factor for today's fomite term, from US deaths,
   * government trust and accrued strain. Zero while the cash route is off,
   * in which case stepPatch skips the fomite draw entirely.
   */
  private cashPressureFactorFor(day: number): number {
    if ((this.config.cashRouteMultiplier ?? 0) <= 0) return 0;
    const runConfig = { ...this.config, interventions: this.interventions };
    return cashPressureFactor({
      usDeaths: this.aggregate("US").d,
      trust: resolveTrust(this.config, "contact"),
      strain: this.config.strain ?? 0,
      relieved: cashRelieved(activeInterventions(runConfig, day).map((entry) => entry.kind)),
    });
  }

  /** Disease parameters after hospital-surge measures raise effective capacity. */
  private effectiveParams(day: number): DiseaseParams {
    const surge = surgeOf({ ...this.config, interventions: this.interventions }, day);
    if (surge <= 0) return this.config.params;
    return {
      ...this.config.params,
      capacityPer100k: surgedCapacityPer100k(this.config.params, surge),
    };
  }

  /** US hospital load (hospitalized / effective capacity) driving voluntary travel. */
  private hospitalLoad(day: number): number {
    const population = this.tree.nodes.get("US")?.population ?? 0;
    if (population <= 0) return 0;
    const capacity = (this.effectiveParams(day).capacityPer100k * population) / 1e5;
    const hospitalized = this.aggregate("US").h;
    return capacity > 0 ? hospitalized / capacity : hospitalized > 0 ? Number.POSITIVE_INFINITY : 0;
  }

  /**
   * Fraction of travel still running at a level: the mandated scale (border
   * restrictions or a lockdown, which fatigues) with the voluntary scale and
   * any active arrival quarantine stacked multiplicatively on top.
   *
   * Arrival quarantine applies at levels 0 and 1 only (international and
   * interstate arrivals), never at level 2 (local commuting): local
   * movement is covered by contact measures, so cutting it here would
   * double-count. The travel exchange is two-way, so holding arrivals
   * also slows the return leg at levels 0/1.
   */
  private travelScale(level: Level, voluntaryScale: number): number {
    const runConfig = { ...this.config, interventions: this.interventions };
    const modifiers = activeModifiers(runConfig, this.currentDay);
    const strength = level === 0 ? (modifiers.travelIntl ?? 0) : (modifiers.travelDomestic ?? 0);
    const quarantineScale = activeInterventions(runConfig, this.currentDay)
      .filter((entry) => entry.kind === "travelQuarantine")
      .reduce((scale, entry) => scale * arrivalQuarantineScaleFor(level, entry.strength), 1);
    return travelScaleFor(level, strength) * voluntaryScale * quarantineScale;
  }

  step(): void {
    const day = this.currentDay;
    const contactModifier = this.interventionModifier() * this.panicModifier();
    const cashFactor = this.cashPressureFactorFor(day);
    for (const leaf of this.tree.leaves) {
      const population = this.tree.nodes.get(leaf)?.population ?? 0;
      if (population <= 0) continue;
      const state = this.patches.get(leaf) ?? emptyEpi();
      this.patches.set(
        leaf,
        stepPatch(state, population, this.effectiveParams(day), {
          seed: this.config.seed,
          patch: leaf,
          day,
          contactModifier,
          cashRouteMultiplier: this.config.cashRouteMultiplier ?? 0,
          cashPressureFactor: cashFactor,
        }),
      );
    }
    const voluntaryScale = this.config.panicBehavior
      ? voluntaryTravelScale(this.hospitalLoad(day))
      : 1;
    for (let level = 2 as Level; level >= 0; level--) {
      applyTravel(
        this.patches,
        this.matrices[level],
        this.tree,
        this.travelScale(level, voluntaryScale),
      );
    }
    this.accrueStrain(day);
    this.driftTrust(day);
    this.collectEvents(day);
    this.currentDay++;
  }

  runTo(day: number): void {
    while (this.currentDay < day) this.step();
  }

  patchState(id: PatchId): PatchEpi {
    const leaf = this.patches.get(id);
    if (leaf) return leaf;
    return sumLeaves(this.tree, this.patches, id);
  }

  aggregate(id: PatchId): PatchEpi {
    return sumLeaves(this.tree, this.patches, id);
  }

  snapshot(): Snapshot {
    const aggregates = new Map<PatchId, PatchEpi>();
    for (const id of AGGREGATE_IDS) aggregates.set(id, this.aggregate(id));
    return { day: this.currentDay, patches: new Map(this.patches), aggregates };
  }

  events(): readonly EventRecord[] {
    return this.records;
  }

  attribution(): Attribution[] {
    return attribution(this);
  }
}
