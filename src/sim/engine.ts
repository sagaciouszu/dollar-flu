import { patchCentroids } from "@/data/geo";
import {
  advanceDarkZone,
  DARK_ZONE,
  DARK_ZONE_LOST_DAYS,
  type DarkZoneInput,
  type DarkZoneReading,
  type DarkZoneState,
  darkZoneReading,
  initialDarkZone,
  lostZoneSpill,
} from "@/lib/dark-zone";
import { commandIntegrityOf } from "@/lib/integrity";
import { cadenceFor } from "@/lib/pacing";
import { AGGREGATE_IDS, activeOf, emptyEpi, sumLeaves } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { stepPatch } from "@/sim/disease";
import { type EventContext, type EventDef, type EventMemory, evaluateEvents } from "@/sim/events";
import { type GuardStage, guardChainEventsToRearm, guardStageOf } from "@/sim/guard";
import {
  activeInterventions,
  activeModifiers,
  clampVaccineEfficacy,
  combinedModifier,
  vaccineProtection,
} from "@/sim/interventions";
import { resolveTrust, type TrustTarget } from "@/sim/resources";
import { type Attribution, attribution, patchRt } from "@/sim/rt";
import {
  STRAIN_DECAY_PER_DAY,
  strainPerDay,
  TRUST_DRIFT_PER_DAY,
  TRUST_RECOVERY_PER_DAY,
  TRUST_RECOVERY_STRAIN,
} from "@/sim/severity";
import { eventDefsFor } from "@/sim/stories";
import {
  applyTravel,
  arrivalQuarantineScaleFor,
  buildTravelMatrix,
  cordonTravelScaleFor,
  HUB_BOOST,
  TRAVEL_CALIBRATION,
  TRAVEL_SCALE,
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
import {
  advanceUtilities,
  initialUtilities,
  type UtilitiesReading,
  type UtilitiesState,
  utilitiesReading,
  utilityCapacityMultiplier,
  utilityContactMultiplier,
  utilityStress,
} from "@/sim/utilities";
import {
  advanceCivilianImpact,
  initialCivilianImpact,
  type CivilianImpactReading,
  type CivilianImpactState,
  civilianImpactReading,
  civilianTransportScale,
  civilianComplianceMultiplier,
  type DispatchTokenPlacement,
} from "@/sim/civilian-impact";

export const PANIC_CONTACT_CAP = 0.3;
export const PANIC_DEATH_SCALE = 300;

/** The Dark Zone's line encloses Manhattan; its books read the cases there. */
export const DARK_ZONE_PATCH: PatchId = "US-NY-NYC-MN";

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
  private utilitiesState: UtilitiesState = initialUtilities();
  private civilianImpactState: CivilianImpactState = initialCivilianImpact();
  private darkZoneState: DarkZoneState = initialDarkZone();
  private darkZonePending: Omit<DarkZoneInput, "activeInside"> = {};
  /** Days since the zone was lost; the contact penalty runs for DARK_ZONE_LOST_DAYS. */
  private darkZoneLostDays = 0;
  /**
   * The Guard stage at the last step, to notice a fall down the ladder. A fall
   * re-opens the escalation chain: the events above the new rung were consumed
   * on the way up and would otherwise leave a recalled line unable to climb.
   */
  private prevGuardStage: GuardStage | null | undefined = undefined;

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
    const guardStage = guardStageOf(activeModifiers(runConfig, day).guardDeployment ?? 0);
    // A stage that fell (a recall landing, or the line ending) re-opens the
    // chain above it. The rank orders "no Guard" below the JTF rung.
    const rank = (stage: GuardStage | null): number => (stage === null ? -1 : stage);
    if (this.prevGuardStage !== undefined && rank(guardStage) < rank(this.prevGuardStage)) {
      for (const id of guardChainEventsToRearm(guardStage)) {
        this.eventMemory.fired.delete(id);
        this.eventMemory.lastDay.delete(id);
      }
    }
    this.prevGuardStage = guardStage;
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
      capacity: (id) => this.eventCapacity(id, day),
      rt: (id) =>
        patchRt(
          this.aggregate(id),
          this.tree.nodes.get(id)?.population ?? 1,
          this.config.params,
          combinedModifier(runConfig, day),
          vaccineProtection(runConfig, day),
        ),
      // Active entries only: an expired campaign must not count as present
      // for detectors (misinformation, vaccine shock, protest-unrest).
      interventions: new Set(entries.map((entry) => entry.kind)),
      strain: this.config.strain ?? 0,
      commandIntegrity: commandIntegrityOf({
        strain: this.config.strain ?? 0,
        trustGovernment: resolveTrust(this.config, "contact"),
        guardStrength: activeModifiers(runConfig, day).guardDeployment ?? 0,
      }).value,
      utilities: utilitiesReading(this.utilitiesState),
      darkZone: this.darkZone() ?? undefined,
      trustGovernment: resolveTrust(this.config, "contact"),
      trustPublicHealth: resolveTrust(this.config, "medical"),
      entries,
      vaccineReleased: entries.some((entry) => entry.kind === "massVax"),
      vaccineEfficacy: clampVaccineEfficacy(this.config.params.vaccineEfficacy),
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
    const records = evaluateEvents(
      this.eventDefs,
      ctx,
      this.eventMemory,
      cadenceFor(worldActive, day),
    );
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
      const params = record.effects?.params;
      if (params) this.setParams(params);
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

  setStrain(value: number): void {
    // One ceiling, enforced where the value is written: every consumer already
    // saturates at 100 (condition bands end at 90, trust drift and unrest clamp),
    // so the number shown is the number used, never a four-month running total.
    this.config = { ...this.config, strain: Math.min(100, Math.max(0, value)) };
  }

  setParams(params: Partial<DiseaseParams>): void {
    this.config = { ...this.config, params: { ...this.config.params, ...params } };
  }

  private driftTrust(day: number): void {
    const strainValue = this.config.strain ?? 0;
    const strain = Math.min(1, strainValue / 100);
    // Passive recovery: below the strain line the reservoirs recover a little
    // each day, so a run that keeps the street calm can climb back. Above it,
    // only the drift applies.
    const recovery = strainValue < TRUST_RECOVERY_STRAIN ? TRUST_RECOVERY_PER_DAY : 0;
    const clampTrust = (value: number) => Math.max(0, Math.min(1, value));
    const government = resolveTrust(this.config, "contact");
    const nextGovernment = clampTrust(government - TRUST_DRIFT_PER_DAY * strain + recovery);
    if (nextGovernment !== government) this.setTrustReservoir("government", nextGovernment);
    const overload = Math.max(0, Math.min(1, this.hospitalLoad(day) - 1));
    const publicHealth = resolveTrust(this.config, "medical");
    const nextPublicHealth = clampTrust(
      publicHealth - TRUST_DRIFT_PER_DAY * 0.5 * overload + recovery,
    );
    if (nextPublicHealth !== publicHealth) this.setTrustReservoir("publicHealth", nextPublicHealth);
  }

  private accrueStrain(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const added = activeInterventions(runConfig, day).reduce((sum, entry) => {
      const strain = strainPerDay(entry);
      // A stabilised zone is fed and quiet: holding it costs half.
      const share = entry.kind === "darkZone" && this.darkZoneState.stabilised ? 0.5 : 1;
      return sum + strain * share;
    }, 0);
    const next = Math.max(0, (this.config.strain ?? 0) + added - STRAIN_DECAY_PER_DAY);
    if (next !== (this.config.strain ?? 0)) this.setStrain(next);
  }

  private stepUtilities(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const nyc = "US-NY-NYC";
    const activePatch = (this.tree.nodes.get(nyc)?.population ?? 0) > 0 ? nyc : "WORLD";
    const active = this.aggregate(activePatch);
    const activeCases =
      active.e.reduce((acc, value) => acc + value, 0) +
      active.i.reduce((acc, value) => acc + value, 0) +
      active.h;
    const population = this.tree.nodes.get(activePatch)?.population ?? 1;
    this.utilitiesState = advanceUtilities(this.utilitiesState, {
      day,
      hospitalLoad: this.rawHospitalLoad(day),
      activeShare: activeCases / Math.max(1, population),
      usDeaths: this.aggregate("US").d,
      trust: resolveTrust(this.config, "contact"),
      strain: this.config.strain ?? 0,
      kinds: activeInterventions(runConfig, day).map((entry) => entry.kind),
    });
  }

  /**
   * The Dark Zone's own books, advanced while the cordon stands. The rise
   * comes from the cases inside the line today and the rest from the orders
   * queued since the last step, so the books are a deterministic function of
   * the run, like strain and trust.
   */
  private stepDarkZone(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const cordon = activeInterventions(runConfig, day).some((entry) => entry.kind === "darkZone");
    if (!cordon) {
      this.darkZonePending = {};
      return;
    }
    const activeInside = activeOf(this.aggregate(DARK_ZONE_PATCH));
    this.darkZoneState = advanceDarkZone(this.darkZoneState, {
      ...this.darkZonePending,
      activeInside,
    });
    this.darkZonePending = {};
    if (this.darkZoneState.lost) {
      this.darkZoneLostDays = Math.min(DARK_ZONE_LOST_DAYS + 1, this.darkZoneLostDays + 1);
    }
  }

  /** Queue an order for the Dark Zone books; it lands on the next step. */
  orderDarkZone(order: Omit<DarkZoneInput, "activeInside">): void {
    const pending = this.darkZonePending;
    const keep = <T>(a: T | undefined, b: T | undefined): T | undefined => a || b;
    this.darkZonePending = {
      sendSupplies: keep(pending.sendSupplies, order.sendSupplies),
      extract: keep(pending.extract, order.extract),
      neglect: keep(pending.neglect, order.neglect),
      hold: keep(pending.hold, order.hold),
      gate: order.gate ?? pending.gate,
    };
  }

  /** The zone's books as the desk reads them, or null before the cordon stands. */
  darkZone(): DarkZoneReading | null {
    const runConfig = { ...this.config, interventions: this.interventions };
    const active = activeInterventions(runConfig, this.currentDay).some(
      (entry) => entry.kind === "darkZone",
    );
    return active ? darkZoneReading(this.darkZoneState) : null;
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
    const seedTotal = this.config.initialInfections;
    const quotas = nycLeaves.map((id) => {
      const share = total > 0 ? (this.tree.nodes.get(id)?.population ?? 0) / total : 0;
      return { id, exact: seedTotal * share };
    });
    const counts = new Map(quotas.map((quota) => [quota.id, Math.floor(quota.exact)]));
    let remaining = seedTotal - [...counts.values()].reduce((acc, count) => acc + count, 0);
    const byRemainder = quotas
      .slice()
      .sort((a, b) => (b.exact % 1) - (a.exact % 1) || a.id.localeCompare(b.id));
    for (const quota of byRemainder) {
      if (remaining <= 0) break;
      counts.set(quota.id, (counts.get(quota.id) ?? 0) + 1);
      remaining -= 1;
    }
    for (const id of nycLeaves) {
      const state = this.patches.get(id);
      if (!state) continue;
      const count = counts.get(id) ?? 0;
      const placed = Math.min(count, Math.max(0, state.s));
      state.i[0] += placed;
      state.s -= placed;
      remaining += count - placed;
    }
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

  setTrustReservoir(target: TrustTarget, value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.config =
      target === "government"
        ? { ...this.config, trustGovernment: clamped }
        : { ...this.config, trustPublicHealth: clamped };
  }

  private interventionModifier(): number {
    return combinedModifier({ ...this.config, interventions: this.interventions }, this.currentDay);
  }

  private panicModifier(): number {
    if (!this.config.panicBehavior) return 1;
    const deaths = this.aggregate("US").d;
    const population = this.tree.nodes.get("US")?.population ?? 1;
    return 1 - Math.min(PANIC_CONTACT_CAP, (deaths / population) * PANIC_DEATH_SCALE);
  }

  eventCapacity(id: string, day: number): number {
    const population = this.tree.nodes.get(id)?.population ?? 0;
    return (this.effectiveParams(day).capacityPer100k * population) / 1e5;
  }

  private surgeParams(day: number): DiseaseParams {
    const surge = surgeOf({ ...this.config, interventions: this.interventions }, day);
    if (surge <= 0) return this.config.params;
    return {
      ...this.config.params,
      capacityPer100k: surgedCapacityPer100k(this.config.params, surge),
    };
  }

  private effectiveParams(day: number): DiseaseParams {
    const params = this.surgeParams(day);
    const scale = utilityCapacityMultiplier(this.utilitiesState);
    if (scale === 1) return params;
    return { ...params, capacityPer100k: params.capacityPer100k * scale };
  }

  private loadFor(params: DiseaseParams): number {
    const population = this.tree.nodes.get("US")?.population ?? 0;
    if (population <= 0) return 0;
    const capacity = (params.capacityPer100k * population) / 1e5;
    const hospitalized = this.aggregate("US").h;
    return capacity > 0 ? hospitalized / capacity : hospitalized > 0 ? Number.POSITIVE_INFINITY : 0;
  }

  private rawHospitalLoad(day: number): number {
    return this.loadFor(this.surgeParams(day));
  }

  private hospitalLoad(day: number): number {
    return this.loadFor(this.effectiveParams(day));
  }

  /**
   * Fraction of travel still running at a level: the mandated scale (border
   * restrictions or a lockdown, which fatigues) with the voluntary scale and
   * any active arrival quarantine stacked multiplicatively on top.
   *
   * Arrival quarantine and the Dark Zone cordon apply at levels 0 and 1
   * only (international and interstate arrivals), never at level 2 (local
   * commuting): local movement is covered by contact measures, so cutting
   * it here would double-count. The travel exchange is two-way, so holding
   * arrivals also slows the return leg at levels 0/1.
   */
  private travelScale(level: Level, voluntaryScale: number): number {
    const runConfig = { ...this.config, interventions: this.interventions };
    const modifiers = activeModifiers(runConfig, this.currentDay);
    const strength = level === 0 ? (modifiers.travelIntl ?? 0) : (modifiers.travelDomestic ?? 0);
    const quarantineScale = activeInterventions(runConfig, this.currentDay)
      .filter((entry) => entry.kind === "travelQuarantine")
      .reduce((scale, entry) => scale * arrivalQuarantineScaleFor(level, entry.strength), 1);
    const cordonScale = activeInterventions(runConfig, this.currentDay)
      .filter((entry) => entry.kind === "darkZone")
      .reduce(
        (scale, entry) =>
          scale *
          cordonTravelScaleFor(level, entry.strength, DARK_ZONE.leak[this.darkZoneState.gate]),
        1,
      );
    return travelScaleFor(level, strength) * voluntaryScale * quarantineScale * cordonScale;
  }

  /**
   * The civilian books, advanced on the same inputs as the utilities books:
   * trust, strain, case load, deaths, the day's active measures, the power
   * grid's stress and the dispatch tokens standing. Deterministic like them,
   * so the run's fingerprint does not move.
   */
  private stepCivilianImpact(day: number): void {
    const runConfig = { ...this.config, interventions: this.interventions };
    const nyc = "US-NY-NYC";
    const activePatch = (this.tree.nodes.get(nyc)?.population ?? 0) > 0 ? nyc : "WORLD";
    const active = this.aggregate(activePatch);
    const activeCases =
      active.e.reduce((acc, value) => acc + value, 0) +
      active.i.reduce((acc, value) => acc + value, 0) +
      active.h;
    const population = this.tree.nodes.get(activePatch)?.population ?? 1;
    this.civilianImpactState = advanceCivilianImpact(this.civilianImpactState, {
      day,
      hospitalLoad: this.rawHospitalLoad(day),
      activeShare: activeCases / Math.max(1, population),
      usDeaths: this.aggregate("US").d,
      trust: resolveTrust(this.config, "contact"),
      strain: this.config.strain ?? 0,
      kinds: activeInterventions(runConfig, day).map((entry) => entry.kind),
      powerStress: utilityStress(this.utilitiesState.systems.power.integrity),
      tokens: this.config.dispatchTokens ?? [],
    });
  }

  step(): void {
    const day = this.currentDay;
    this.stepUtilities(day);
    this.stepDarkZone(day);
    this.stepCivilianImpact(day);
    // A lost zone spills into the boroughs around it for a month.
    const lostContact = lostZoneSpill(this.darkZoneLostDays);
    const contactModifier =
      this.interventionModifier() *
      this.panicModifier() *
      utilityContactMultiplier(this.utilitiesState) *
      civilianComplianceMultiplier(this.civilianImpactState) *
      lostContact;
    // The susceptibility channel: a protected share of susceptibles never
    // takes the infection draw. Zero on the default contact channel.
    const protection = vaccineProtection(
      { ...this.config, interventions: this.interventions },
      day,
    );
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
          vaccineProtection: protection,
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
        this.travelScale(level, voluntaryScale) * civilianTransportScale(this.civilianImpactState),
      );
    }
    this.accrueStrain(day);
    this.driftTrust(day);
    this.collectEvents(day);
    this.currentDay++;
  }

  setDispatchTokens(tokens: readonly DispatchTokenPlacement[]): void {
    this.config = { ...this.config, dispatchTokens: tokens };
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

  utilities(): UtilitiesReading {
    return utilitiesReading(this.utilitiesState);
  }

  civilianImpact(): CivilianImpactReading {
    return civilianImpactReading(this.civilianImpactState);
  }

  attribution(): Attribution[] {
    return attribution(this);
  }
}
