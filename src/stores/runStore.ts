import { create } from "zustand";
import type {
  DispatchTokenPlacement,
  DispatchTokenKind,
  CivilianImpactReading,
} from "@/sim/civilian-impact";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { branchFor } from "@/data/threads";
import { firstIntro } from "@/lib/advisor";
import { autoResponseStep, isDetected } from "@/lib/auto-response";
import { resolveCastEvents, withCastDeaths } from "@/lib/cast";
import { type ConditionInput, conditionOf } from "@/lib/condition";
import type { DarkZoneReading } from "@/lib/dark-zone";
import { responseWindow } from "@/lib/deadline";
import { debugLog } from "@/lib/debug-log";
import { eventKey } from "@/lib/event-key";
import { applyIntervention, removeIntervention } from "@/lib/interventions";
import { inActZero } from "@/lib/pacing";
import { levelForRegion } from "@/lib/regions";
import {
  RUMOUR_VERIFY_DAYS,
  type RumourRecord,
  rumourFor,
  rumourId,
  rumourOutcome,
  rumourUnresolved,
} from "@/lib/rumours";
import { loadRunHistory, type RunHistoryEntry, recordRun, runHistoryId } from "@/lib/run-history";
import { cloneConfig, newSeed, withFreshSeed } from "@/lib/run-identity";
import { kpis } from "@/lib/series";
import { loadAutoAdvance, loadInterruptBudget, saveAutoAdvance } from "@/lib/settings";
import {
  type BranchDef,
  deliverDue,
  deliveredEvent,
  EMPTY_THREADS,
  recordChoice,
  renegotiatePromise as renegotiateThreadPromise,
  settlePromise as settleThreadPromise,
  type ThreadState,
} from "@/lib/threads";
import { tierOf } from "@/lib/triage";
import {
  endReasonFor,
  immuneShareOf,
  PROTECTED_THRESHOLD,
  type RunEndReason,
  runRanking,
  runStats,
} from "@/lib/verdict";
import { activeOf, emptyEpi } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { OutbreakEngine } from "@/sim/engine";
import { recalledGuardEntries } from "@/sim/guard";
import { History } from "@/sim/history";
import { combinedModifier, HORIZON_DAYS, vaccineProtection } from "@/sim/interventions";
import { type Cast, createCast } from "@/sim/model/cast";
import { PRESETS, type PresetId } from "@/sim/presets";
import { resolveTrust, type TrustTarget } from "@/sim/resources";
import { HOLD_STRAIN_COST, HOLD_TRUST_COST } from "@/sim/severity";
import { hourOf } from "@/sim/time";
import { buildPatchTree } from "@/sim/tree";
import type {
  AutoResponse,
  DirectiveId,
  DiseaseParams,
  EventRecord,
  InterventionKind,
  Level,
  PatchId,
  RunConfig,
  SeverityProfile,
} from "@/sim/types";
import type { UtilitiesReading } from "@/sim/utilities";
import type { RailTab, Speed } from "./uiStore";

export type { RailTab, Speed };

export const PATCH_TREE = buildPatchTree(POPULATION_ROWS, PATCH_META);

/** What an unanswered event costs: government trust and social strain. */
export { HOLD_STRAIN_COST, HOLD_TRUST_COST };

/** Measures that can never be lifted once enacted: the run keeps their scars. */
export const PERMANENT_KINDS: ReadonlySet<InterventionKind> = new Set([
  "guardDeployment",
  "mandatoryVax",
  "darkZone",
]);

export interface ScenarioLike {
  config: RunConfig;
}

/** One ISAC line when the condition ladder changes rung. */
export interface SystemCallout {
  day: number;
  text: string;
  tone: "info" | "warning" | "danger";
}

const CALLOUT: Record<string, string> = {
  stable: "Condition stable.",
  strained: "Condition strained.",
  critical: "Condition critical.",
  imminent: "Collapse imminent.",
  collapsed: "System collapse.",
};

/** Why a day advanced, when a decision (an order or a hold) resolved it. */
export interface StepCause {
  kind: "order" | "hold";
  label: string;
}

/** What one resolved day changed, read from the WORLD aggregate either side of the step. */
export interface StepDelta {
  day: number;
  hour: number;
  active: number;
  activeDelta: number;
  hospitalized: number;
  hospitalizedDelta: number;
  deaths: number;
  deathsDelta: number;
  newEvents: number;
  cause?: StepCause;
}

/** One issued directive, kept as a run log entry. */
export interface DirectiveRecord {
  key: string;
  directiveId: DirectiveId;
  day: number;
  level: Level;
  patch?: PatchId;
  label: string;
  eventId: string;
  /** Reservoir the order's trust cost was paid from; defaults to government. */
  trustTarget?: TrustTarget;
}

/** An order the player issued for an event. */
export type OrderResolution = DirectiveRecord & { kind: "order" };

/** A deliberate hold: no order, no measure, the event stops queueing. */
export interface HoldResolution {
  kind: "hold";
  key: string;
  eventId: string;
  day: number;
  label: string;
}

/** One event the player resolved, by an order or by a hold. */
export type Resolution = OrderResolution | HoldResolution;

/** Every event the player has resolved: the one handled set. */
export function handledEventIds(resolutions: readonly Resolution[]): Set<string> {
  return new Set(resolutions.map((entry) => entry.eventId));
}

/** Just the issued orders, in the shape the feed and the ledger read. */
export function ordersOf(resolutions: readonly Resolution[]): OrderResolution[] {
  return resolutions.filter((entry): entry is OrderResolution => entry.kind === "order");
}

/** The resolution recorded for an event, order or hold, if any. */
export function resolutionOf(
  resolutions: readonly Resolution[],
  eventId: string,
): Resolution | undefined {
  return resolutions.find((entry) => entry.eventId === eventId);
}

interface RunState {
  config: RunConfig;
  /** Dispatch tokens standing today: checkpoint, supply depot, awareness, financial relief. */
  dispatchTokens: ReadonlyArray<DispatchTokenPlacement>;
  /** The config the run started from; never mutated by the run. */
  initialConfig: RunConfig;
  /** The run's cast, seeded once, with every death it has taken. */
  cast: Cast;
  engine: OutbreakEngine;
  history: History;
  day: number;
  events: EventRecord[];
  /** Events the player resolved, by an order or a hold; the inbox treats them as handled. */
  resolutions: Resolution[];
  /** Choice flags, scheduled follow-ups and open promises; resets with the run. */
  threads: ThreadState;
  /** Unverified talk raised around hot regions, seeded from the run. */
  rumours: RumourRecord[];
  /** The last resolved day's deltas for the post-step report; cleared by dismiss. */
  lastStep: StepDelta | null;
  /** New arrivals not yet read in the dossier, oldest first; the log keeps all. */
  arrivalQueue: EventRecord[];
  /** Key of the newest arrival, announced once by the transmission beat and then cleared. */
  lastArrivalKey: string | null;
  /** The size of the batch that landed lastArrivalKey: an arrival count, not the backlog. */
  lastArrivalCount: number;
  /** The last rung change, announced once in ISAC voice. */
  lastCallout: SystemCallout | null;
  /** Systems the desk voice has already introduced this run. */
  introduced: Set<string>;
  /** How the run ended, or null while it is still running. */
  runEnd: RunEndReason | null;
  /** The verdict dialog is showing. */
  verdictOpen: boolean;
  /** The run continues after a collapse; the verdict stays re-openable. */
  aftermath: boolean;
  /**
   * An early end (contained/protected) offered but not yet accepted, or
   * "dismissed" once the player declined it; null when no offer applies.
   */
  pendingEnd: RunEndReason | "dismissed" | null;
  /** First day WORLD active hit zero, or null while cases remain. */
  zeroActiveSince: number | null;
  /** Event keys opened this run: the aging tray tells unread from read by it. */
  openedEvents: Set<string>;
}

export interface SandboxState extends RunState {
  playing: boolean;
  speed: Speed;
  /** Autoplay stops on an interrupt-tier arrival or a collapsing condition. */
  autoPause: boolean;
  /** One day resolves after an order or a hold, unless the clock is held. */
  autoAdvance: boolean;
  /** The player held the clock: no autoplay and no post-decision step until released. */
  held: boolean;
  level: Level;
  selectedPatch: PatchId | null;
  compare: { a: RunConfig; b: RunConfig } | null;
  detectedDay: number | null;
  presetId: PresetId | null;
  /** Ended runs, newest first, read from the cross-run ledger. */
  runHistory: RunHistoryEntry[];
  focusedEvent: string | null;
  focusEvent: (id: string | null) => void;
  /** Expanded intel dossier for an event; open pauses the run. */
  dossierEvent: string | null;
  /** The order the ladder has selected: 1-3 select, Enter commits. */
  selectedOrder: DirectiveId | null;
  openDossier: (id: string) => void;
  closeDossier: () => void;
  selectOrder: (id: DirectiveId | null) => void;
  /** Archive overlay visibility/entry. UI-only: never part of a run config or share code. */
  archiveOpen: boolean;
  archiveEntry: string | null;
  openArchive: (id?: string) => void;
  closeArchive: () => void;
  /** Active dossier-rail panel; lets any surface send the rail to a panel. */
  railTab: RailTab;
  setRailTab: (tab: RailTab) => void;
  /** Bumped when the interruption budget changes, so mounted rails re-read it. */
  budgetRevision: number;
  bumpBudget: () => void;
  /** Field briefing dialog visibility. UI-only, never in a share code. */
  briefingOpen: boolean;
  /** Keycap sheet visibility below sm, where the footer is hidden. */
  keycapSheetOpen: boolean;
  setKeycapSheetOpen: (open: boolean) => void;
  openBriefing: () => void;
  closeBriefing: () => void;
  applyPreset: (id: PresetId, seed?: number) => void;
  start: (config: RunConfig) => void;
  play: () => void;
  pause: () => void;
  setSpeed: (speed: Speed) => void;
  setAutoPause: (value: boolean) => void;
  setAutoAdvance: (value: boolean) => void;
  /** Hold the clock: stop autoplay and the post-decision step until released. */
  hold: () => void;
  /** Resolve exactly one day after a decision, when auto-advance is on and not held. */
  resolveAfterDecision: (cause: StepCause) => void;
  /** Step toward the horizon, stopping on the first interrupting arrival. */
  advanceToHorizon: (days: number) => void;
  stepOnce: () => void;
  /** The primary clock action: hold autoplay and advance exactly one day. */
  stepPrimary: () => void;
  /** Clear the post-step report. */
  dismissStep: () => void;
  /** Open the oldest queued arrival and drop it from the queue. */
  revealNext: () => void;
  /** Open one queued arrival by key and drop it from the queue. */
  revealArrival: (key: string) => void;
  /** Drop the arrival queue; the log still holds every event. */
  dismissArrivals: () => void;
  /** Clear the transmission beat once it has been read or has timed out. */
  clearArrival: () => void;
  /** Close the run with a reason, pause the clock and open the verdict. */
  endRun: (reason: RunEndReason) => void;
  /** Close the run as abandoned and open the verdict. */
  abandonRun: () => void;
  /** Reset the run to its start config in place, without a reload. */
  rewind: () => void;
  /** Re-open the verdict after the run ended. */
  openVerdict: () => void;
  closeVerdict: () => void;
  /** Leave the collapse verdict and keep playing in aftermath. */
  continueAftermath: () => void;
  /** Decline the contained/protected offer until the condition clears. */
  dismissPendingEnd: () => void;
  seek: (day: number) => void;
  advanceDays: (days: number) => void;
  updateConfig: (partial: Partial<RunConfig>) => void;
  setInterventionStrength: (kind: InterventionKind, strength: number) => void;
  /** Place a dispatch token on a borough: persists into the run config and feeds the civilian books. */
  placeDispatchToken: (kind: DispatchTokenKind, boro: string, x?: number, y?: number) => void;
  /** Remove one dispatch token by id. */
  removeDispatchToken: (id: string) => void;
  setLevel: (level: Level) => void;
  selectPatch: (id: PatchId | null) => void;
  setParam: <K extends keyof DiseaseParams>(key: K, value: DiseaseParams[K]) => void;
  toggleIntervention: (kind: InterventionKind, startDay?: number) => void;
  issueDirective: (
    directiveId: DirectiveId,
    source: {
      eventId: string;
      level: Level;
      patch?: PatchId;
      day?: number;
      deadlineDays?: number;
    },
  ) => boolean;
  /** Record a deliberate hold: no order, no state change, the event stops queueing. */
  holdEvent: (eventId: string) => void;
  /** Raise the day's rumour for a patch from unverified talk, if none exists. */
  raiseRumour: (patch: PatchId, activeShare: number, pressure: number) => void;
  /** Act on a rumour: mark it and pay or bank its outcome. */
  actOnRumour: (id: string) => void;
  /** Ask for confirmation: the truth clears after RUMOUR_VERIFY_DAYS. */
  verifyRumour: (id: string) => void;
  /** Let a rumour go: the hot spot carries the risk. */
  ignoreRumour: (id: string) => void;
  /** Record a branch's flag and schedule its follow-ups for this run. */
  recordThread: (branch: BranchDef, day: number, sourceEventId: string) => void;
  /** Buy an open promise more time: its deadline moves, the count does not. */
  renegotiatePromise: (id: string) => void;
  /** Close an open promise and free its slot. */
  settlePromise: (id: string) => void;
  setAutoResponse: (auto: AutoResponse) => void;
  loadScenario: (scenario: ScenarioLike) => void;
  setCompare: (a: RunConfig, b: RunConfig) => void;
  clearCompare: () => void;
}

function freshRun(config: RunConfig): RunState {
  const engine = new OutbreakEngine(PATCH_TREE, config);
  const history = new History(PATCH_TREE.leaves, HORIZON_DAYS + 1);
  history.record(0, engine.snapshot());
  const events = [...engine.events()];
  return {
    config,
    initialConfig: cloneConfig(config),
    cast: createCast(config.seed),
    engine,
    history,
    day: 0,
    events,
    dispatchTokens: [],
    resolutions: [],
    threads: EMPTY_THREADS,
    rumours: [],
    arrivalQueue: [],
    lastArrivalKey: null,
    lastArrivalCount: 0,
    lastCallout: null,
    introduced: new Set(),
    openedEvents: new Set(),
    lastStep: null,
    runEnd: null,
    verdictOpen: false,
    aftermath: false,
    pendingEnd: null,
    zeroActiveSince: null,
  };
}

const clampDay = (day: number): number => Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));

const archiveSets = new WeakMap<readonly EventRecord[], ReadonlySet<string>>();

/** The newest arrival, read back from the event log by key. */
export function selectLastArrival(state: {
  events: readonly EventRecord[];
  lastArrivalKey: string | null;
}): EventRecord | null {
  if (state.lastArrivalKey === null) return null;
  return state.events.find((event) => eventKey(event) === state.lastArrivalKey) ?? null;
}

/** Archive entries the event log has activated, memoised per log snapshot. */
export function selectArchiveActivated(events: readonly EventRecord[]): ReadonlySet<string> {
  const cached = archiveSets.get(events);
  if (cached !== undefined) return cached;
  const activated = new Set(events.flatMap((event) => (event.archiveId ? [event.archiveId] : [])));
  archiveSets.set(events, activated);
  return activated;
}

export const createSandboxStore = (options: { seed?: () => number } = {}) =>
  create<SandboxState>()((set, get) => {
    const drawSeed = options.seed ?? newSeed;
    // Last profile toggled off per kind, so toggling the measure back on
    // re-enacts it with the same severity. Only toggle removal is
    // remembered: court-invalidated or directive-fresh entries start neutral.
    const rememberedSeverity = new Map<InterventionKind, SeverityProfile>();
    // The same world read the status rail grades, projected from store state
    // for the auto-pause check (the store cannot call a React hook).
    const conditionInput = (): ConditionInput => {
      const { history, day, config } = get();
      const snapshot = history.at(day) ?? history.at(history.days[history.days.length - 1] ?? 0);
      const previous = history.at(day - 1);
      // Surge measures raise effective capacity in the engine; the readout must agree.
      const capacityPer100k = surgedCapacityPer100k(config.params, surgeOf(config, day));
      const params =
        capacityPer100k === config.params.capacityPer100k
          ? config.params
          : { ...config.params, capacityPer100k };
      const contactModifier = combinedModifier(
        { ...config, interventions: get().config.interventions },
        day,
      );
      const protection = vaccineProtection(config, day);
      const current = snapshot
        ? kpis(snapshot, "WORLD", params, contactModifier, protection)
        : null;
      const before = previous ? kpis(previous, "WORLD", params, contactModifier, protection) : null;
      const trustGovernment = resolveTrust(config, "contact");
      const strain = config.strain ?? 0;
      const deaths = current?.deaths ?? 0;
      return {
        hospitalLoad: current && current.capacity > 0 ? current.hospitalized / current.capacity : 0,
        trustGovernment,
        trustPublicHealth: resolveTrust(config, "medical"),
        strain,
        deaths,
        deathsYesterday: before?.deaths ?? 0,
        loadYesterday: before && before.capacity > 0 ? before.hospitalized / before.capacity : null,
      };
    };
    const interruptingArrivals = (
      arrived: EventRecord[],
      condition: ReturnType<typeof conditionOf>,
    ): EventRecord[] => {
      const budget = loadInterruptBudget();
      return arrived.filter((event) => tierOf(event, condition, budget) === "interrupt");
    };
    const openInterrupt = (event: EventRecord): void => {
      // Never yank an open dossier away from the player.
      if (get().dossierEvent !== null) return;
      set({
        dossierEvent: eventKey(event),
        focusedEvent: eventKey(event),
        selectedOrder: event.actions?.[0] ?? null,
      });
      if (event.patch) {
        get().selectPatch(event.patch);
        get().setLevel(levelForRegion(event.patch));
      }
    };
    // The store config is the React bridge; the engine owns the live copy of
    // the simulation fields. Every write goes through here, so the two cannot
    // drift: only what changed is pushed, and engine-owned drift is kept.
    const commitConfig = (next: RunConfig): void => {
      const previous = get().config;
      const { engine } = get();
      if (next.interventions !== previous.interventions) {
        engine.setInterventions(next.interventions);
      }
      if (next.params !== previous.params) engine.setParams(next.params);
      if ((next.strain ?? 0) !== (previous.strain ?? 0)) engine.setStrain(next.strain ?? 0);
      const government = resolveTrust(next, "contact");
      if (government !== resolveTrust(previous, "contact")) {
        engine.setTrustReservoir("government", government);
      }
      const medical = resolveTrust(next, "medical");
      if (medical !== resolveTrust(previous, "medical")) {
        engine.setTrustReservoir("publicHealth", medical);
      }
      set({ config: next });
    };
    // The one read back from the engine after a step: live fields the player
    // never set, such as accrued strain and drifted trust.
    const syncConfigFromEngine = (): void => {
      const live = get().engine.configRef;
      set({
        config: {
          ...get().config,
          strain: live.strain,
          trust: live.trust,
          trustGovernment: live.trustGovernment,
          trustPublicHealth: live.trustPublicHealth,
          params: live.params,
          interventions: live.interventions,
        },
      });
    };
    // The ledger records a run the moment it ends, whichever path ends it
    // (the player's verdict, the horizon, or a collapse).
    const recordedEnd = (reason: RunEndReason, day = get().day): RunHistoryEntry[] => {
      const state = get();
      if (state.runEnd !== null) return state.runHistory;
      const stats = runStats({
        history: state.history,
        tree: PATCH_TREE,
        directives: ordersOf(state.resolutions),
        events: state.events,
        config: state.config,
      });
      const population = PATCH_TREE.nodes.get("WORLD")?.population ?? 1;
      const ranking = runRanking({ stats, config: state.config, population });
      return recordRun({
        id: runHistoryId(state.config.seed, day, reason),
        day,
        reason,
        rank: ranking.rank,
        score: ranking.score,
        dimensions: ranking.dimensions.map(({ id, score }) => ({ id, score })),
        presetId: state.presetId,
        seed: state.config.seed,
        at: new Date().toISOString(),
      });
    };
    // A rumour's price lands on one trust reservoir and on strain, the same
    // fields an order moves, so the instruments see it without a new channel.
    const applyRumourOutcome = (outcome: ReturnType<typeof rumourOutcome>): void => {
      const config = get().config;
      const target = outcome.trustTarget === "government" ? "contact" : "medical";
      const current = resolveTrust(config, target);
      const trust = Math.max(0, Math.min(1, current + outcome.trust));
      const strain = Math.max(0, (config.strain ?? 0) + outcome.strain);
      commitConfig({
        ...config,
        ...(outcome.trustTarget === "government"
          ? { trustGovernment: trust }
          : { trustPublicHealth: trust }),
        strain,
      });
    };
    const advanceOneDay = (cause?: StepCause): void => {
      const { engine, history } = get();
      const conditionBefore = conditionOf(conditionInput());
      const knownEvents = new Set(get().events.map(eventKey));
      // The report reads the world either side of the step; history already
      // holds the live day's snapshot, so no second snapshot is taken.
      const worldBefore =
        (history.at(engine.day) ?? engine.snapshot()).aggregates.get("WORLD") ?? emptyEpi();
      engine.step();
      // Strain (and any event-driven trust/invalidation) accrues in the
      // engine's run config; mirror just those live fields back so the store
      // config stays live without reverting store-only settings.
      syncConfigFromEngine();
      const snapshot = engine.snapshot();
      history.record(engine.day, snapshot);
      const worldAfter = snapshot.aggregates.get("WORLD") ?? emptyEpi();

      const arrived = engine.events().filter((event) => !knownEvents.has(eventKey(event)));
      // Branch follow-ups come due on the engine day: deliver each id once,
      // drop it from the pending list, and queue it beside the day's arrivals.
      const delivery = deliverDue(get().threads, engine.day);
      const followUps = delivery.delivered.map((entry) => deliveredEvent(entry, engine.day));
      for (const event of arrived) {
        debugLog.info("event", `${event.id}: ${event.title}`, {
          day: event.day,
          severity: event.severity,
        });
      }
      let detectedDay = get().detectedDay;
      if (detectedDay === null && isDetected(snapshot)) {
        detectedDay = engine.day;
        debugLog.warn("outbreak", "detected by agencies", { day: engine.day });
      }
      const step = autoResponseStep(get().config, engine.day, snapshot, detectedDay);
      if (step) {
        const config = applyIntervention(get().config, step.kind, step.startDay, step.strength);
        debugLog.info("response", "auto-response enacted", {
          kind: step.kind,
          strength: step.strength,
          day: engine.day,
        });
        commitConfig(config);
      }
      const input = conditionInput();
      const condition = conditionOf(input);
      // A rung change always speaks; otherwise the first appearance of a
      // system gets one line, ever. Staged, so a new player meets each
      // pressure when it is real rather than all at once.
      const rungChanged =
        condition.id !== conditionBefore.id &&
        condition.id !== "imminent" &&
        condition.id !== "collapsed";
      const intro = rungChanged ? null : firstIntro({ strain: input.strain }, get().introduced);
      const active = activeOf(worldAfter);
      const freshArrivals = [...arrived, ...followUps].sort(
        (a, b) => a.day - b.day || hourOf(a) - hourOf(b),
      );
      const cast = withCastDeaths(get().cast, freshArrivals);
      const arrivals = resolveCastEvents(cast, freshArrivals);
      const announced = arrivals[arrivals.length - 1] ?? null;
      set({
        day: engine.day,
        cast,
        events: [...get().events, ...arrivals],
        threads: delivery.state,
        detectedDay,
        arrivalQueue: [...get().arrivalQueue, ...arrivals],
        lastArrivalKey: announced ? eventKey(announced) : get().lastArrivalKey,
        lastArrivalCount: announced ? arrivals.length : get().lastArrivalCount,
        ...(announced?.patch && get().dossierEvent === null
          ? { selectedPatch: announced.patch }
          : {}),
        // A rung change is the one thing that always speaks, once.
        lastCallout: rungChanged
          ? {
              day: engine.day,
              text: CALLOUT[condition.id] + (condition.cause ? ` ${condition.cause}.` : ""),
              tone:
                condition.tone === "danger"
                  ? "danger"
                  : condition.tone === "warning"
                    ? "warning"
                    : "info",
            }
          : intro
            ? { day: engine.day, text: intro.text, tone: intro.tone }
            : get().lastCallout,
        introduced: intro ? new Set([...get().introduced, intro.id]) : get().introduced,
        lastStep: {
          day: engine.day,
          hour: arrivals.length === 0 ? 0 : hourOf(arrivals[arrivals.length - 1]),
          active,
          activeDelta: active - activeOf(worldBefore),
          hospitalized: worldAfter.h,
          hospitalizedDelta: worldAfter.h - worldBefore.h,
          deaths: worldAfter.d,
          deathsDelta: worldAfter.d - worldBefore.d,
          newEvents: arrived.length + followUps.length,
          ...(cause === undefined ? {} : { cause }),
        },
      });

      // End states: zero-active runs are tracked from the day the world first
      // cleared, and the condition ladder decides collapse. The horizon opens
      // the verdict on its own; an early end is only offered as a banner.
      const zeroActiveSince = active === 0 ? (get().zeroActiveSince ?? engine.day) : null;
      const reason = endReasonFor({
        day: engine.day,
        horizon: HORIZON_DAYS,
        active,
        zeroActiveSince,
        immuneFraction: immuneShareOf(worldAfter),
        protectedThreshold: PROTECTED_THRESHOLD,
        collapsed: condition.id === "collapsed",
      });
      const end: Partial<SandboxState> = { zeroActiveSince };
      if (get().runEnd === null) {
        if (reason === "collapsed") {
          end.runEnd = "collapsed";
          end.verdictOpen = true;
          end.pendingEnd = null;
          end.runHistory = recordedEnd("collapsed", engine.day);
          // A collapse always holds the clock: autoPause governs routine
          // automatic pauses (decisions, the imminent warning), never the
          // failure itself.
          end.playing = false;
        } else if (reason === "horizon" || engine.day >= HORIZON_DAYS) {
          // The horizon ends the run whatever early-end condition is also true:
          // an offer must never hold the clock past the horizon.
          end.runEnd = "horizon";
          end.verdictOpen = true;
          end.pendingEnd = null;
          end.runHistory = recordedEnd("horizon", engine.day);
          end.playing = false;
        } else if (reason !== null) {
          if (get().pendingEnd !== "dismissed") end.pendingEnd = reason;
        } else {
          end.pendingEnd = null;
        }
      }
      set(end);

      // Auto-pause: an interrupt-tier arrival is the player's cue, and a
      // collapsing condition means the clock must not run ahead of the
      // answer. The map follows the newest actionable event, and an interrupt
      // opens the newest interrupting one in the dossier - unless the player
      // already has a dossier open, which is never yanked away.
      if (get().playing && get().autoPause) {
        const collapsing = condition.id === "imminent" || condition.id === "collapsed";
        const interrupting = interruptingArrivals(arrived, condition);
        if (collapsing || interrupting.length > 0) {
          // One arrival at a time: the oldest interrupting event opens, and
          // the rest wait in the queue so a day never dumps several cards at once.
          set({ playing: false });
          const firstInterrupt = interrupting[0];
          if (firstInterrupt) openInterrupt(firstInterrupt);
        }
      }
    };

    const advance = (days: number, cause?: StepCause): void => {
      const target = Math.min(get().engine.day + days, HORIZON_DAYS);
      const wasPlaying = get().playing;
      let remaining = cause;
      while (get().engine.day < target) {
        advanceOneDay(remaining);
        remaining = undefined;
        // Auto-pause stops the clock on the interrupting day, not at the end
        // of a multi-day autoplay chunk.
        if (wasPlaying && !get().playing) break;
      }
    };

    return {
      ...freshRun(withFreshSeed(PRESETS.canon, drawSeed())),
      playing: false,
      speed: 4,
      autoPause: true,
      autoAdvance: loadAutoAdvance(),
      held: false,
      level: 2,
      selectedPatch: "US-NY-NYC-MN",
      compare: null,
      detectedDay: null,
      presetId: "canon",
      runHistory: loadRunHistory(),
      focusedEvent: null,
      dossierEvent: null,
      selectedOrder: null,
      archiveOpen: false,
      archiveEntry: null,
      railTab: "inbox",
      budgetRevision: 0,
      bumpBudget: () => set((state) => ({ budgetRevision: state.budgetRevision + 1 })),
      briefingOpen: false,
      keycapSheetOpen: false,

      focusEvent: (focusedEvent) => set({ focusedEvent }),
      openDossier: (dossierEvent) => {
        get().pause();
        // One place decides where an event takes the map: its own patch, on
        // the level that actually draws it.
        const event = get().events.find((entry) => eventKey(entry) === dossierEvent);
        if (event?.patch) {
          get().selectPatch(event.patch);
          get().setLevel(levelForRegion(event.patch));
        }
        // An arrival that has been opened stops queueing. The rail keeps
        // browsing: opening a file never switches its tab.
        set({
          dossierEvent,
          focusedEvent: dossierEvent,
          selectedOrder: event?.actions?.[0] ?? null,
          openedEvents: new Set([...get().openedEvents, dossierEvent]),
          arrivalQueue: get().arrivalQueue.filter((entry) => eventKey(entry) !== dossierEvent),
        });
      },
      closeDossier: () => set({ dossierEvent: null, selectedOrder: null }),
      selectOrder: (selectedOrder) => set({ selectedOrder }),
      openArchive: (id) => {
        get().pause();
        set({ archiveOpen: true, ...(id === undefined ? {} : { archiveEntry: id }) });
      },
      closeArchive: () => set({ archiveOpen: false }),
      setRailTab: (railTab) => set({ railTab }),
      openBriefing: () => set({ briefingOpen: true }),
      setKeycapSheetOpen: (keycapSheetOpen) => set({ keycapSheetOpen }),
      closeBriefing: () => set({ briefingOpen: false }),
      applyPreset: (id, seed) => {
        debugLog.info("run", "preset applied", { preset: id });
        set({
          ...freshRun(withFreshSeed(PRESETS[id], seed ?? drawSeed())),
          playing: false,
          held: false,
          detectedDay: null,
          selectedOrder: null,
          presetId: id,
        });
      },
      start: (config) => {
        debugLog.info("run", "started", {
          seed: config.seed,
          autoResponse: config.autoResponse,
          interventions: config.interventions.length,
          initialInfections: config.initialInfections,
        });
        set({
          ...freshRun(config),
          playing: false,
          held: false,
          detectedDay: null,
          selectedOrder: null,
          // The config may not be one of the presets; only applyPreset names one.
          presetId: null,
        });
      },
      play: () => {
        debugLog.debug("playback", "play");
        // Playing from a reviewed day means resuming live, not replaying from
        // the past: the engine only moves forward.
        const { day, engine } = get();
        // Act 0 is read one beat at a time: the continuous clock stays off,
        // and the key says so instead of doing nothing.
        if (inActZero(engine.day)) {
          set({
            playing: false,
            held: false,
            lastCallout: {
              day: engine.day,
              text: "Continuous autoplay is held through the opening.",
              tone: "info",
            },
          });
          return;
        }
        set(
          day < engine.day
            ? { playing: true, held: false, day: engine.day }
            : { playing: true, held: false },
        );
      },
      pause: () => {
        debugLog.debug("playback", "pause");
        set({ playing: false });
      },
      setSpeed: (speed) => {
        debugLog.debug("playback", "speed", { speed });
        set({ speed });
      },
      setAutoPause: (autoPause) => {
        debugLog.debug("playback", "auto-pause", { autoPause });
        set({ autoPause });
      },
      setAutoAdvance: (autoAdvance) => {
        debugLog.debug("playback", "auto-advance", { autoAdvance });
        saveAutoAdvance(autoAdvance);
        set({ autoAdvance });
      },
      hold: () => {
        debugLog.debug("playback", "hold");
        set({ playing: false, held: true });
      },
      resolveAfterDecision: (cause) => {
        const { autoAdvance, held, runEnd, day, engine } = get();
        if (!autoAdvance || held || runEnd !== null || day < engine.day) return;
        // Act 0 never leaves the continuous clock on, even as the decision
        // resolves its one day.
        if (inActZero(day)) set({ playing: false });
        // Exactly one day: the decision resolves its beat, then the clock
        // waits for the next arrival instead of running on.
        advance(1, cause);
      },
      advanceToHorizon: (days) => {
        const target = Math.min(get().engine.day + Math.max(0, Math.round(days)), HORIZON_DAYS);
        get().pause();
        while (get().engine.day < target) {
          const seen = new Set(get().events.map(eventKey));
          advanceOneDay();
          // A delivered follow-up never opens itself; only engine arrivals interrupt.
          const arrived = get()
            .events.filter((event) => !seen.has(eventKey(event)))
            .filter((event) => event.nature !== "responsive");
          const condition = conditionOf(conditionInput());
          const interrupting = interruptingArrivals(arrived, condition);
          if (interrupting.length > 0 || get().runEnd !== null) {
            const first = interrupting[0];
            if (first) openInterrupt(first);
            break;
          }
        }
      },
      stepOnce: () => advance(1),
      stepPrimary: () => {
        get().pause();
        advance(1);
      },
      dismissStep: () => set({ lastStep: null }),
      revealNext: () => {
        const next = get().arrivalQueue[0];
        if (!next) return;
        get().revealArrival(eventKey(next));
      },
      revealArrival: (key) => {
        const next = get().arrivalQueue.find((entry) => eventKey(entry) === key);
        if (!next) return;
        set({ arrivalQueue: get().arrivalQueue.filter((entry) => eventKey(entry) !== key) });
        get().openDossier(key);
      },
      dismissArrivals: () => set({ arrivalQueue: [], lastArrivalKey: null, lastArrivalCount: 0 }),
      clearArrival: () => set({ lastArrivalKey: null, lastArrivalCount: 0 }),
      endRun: (reason) => {
        debugLog.info("run", "ended", { reason });
        set({
          runEnd: reason,
          verdictOpen: true,
          pendingEnd: null,
          playing: false,
          runHistory: recordedEnd(reason),
        });
      },
      abandonRun: () => get().endRun("abandoned"),
      rewind: () => {
        debugLog.info("run", "rewound in place");
        set({
          ...freshRun(get().initialConfig),
          playing: false,
          held: false,
          detectedDay: null,
          verdictOpen: false,
          aftermath: false,
          pendingEnd: null,
          dossierEvent: null,
          selectedOrder: null,
          lastStep: null,
          lastCallout: null,
          lastArrivalKey: null,
          arrivalQueue: [],
        });
      },
      openVerdict: () => {
        // Only an ended run has a verdict to show; the menu hides the item
        // before then, and this guard keeps a stray call harmless.
        if (get().runEnd === null) return;
        get().pause();
        set({ verdictOpen: true });
      },
      closeVerdict: () => set({ verdictOpen: false }),
      continueAftermath: () => {
        debugLog.info("run", "aftermath", { day: get().day });
        set({ verdictOpen: false, aftermath: true });
      },
      dismissPendingEnd: () => {
        set({ pendingEnd: "dismissed" });
        // An offer can be up on the last day (the clock cannot advance), so
        // declining it must land the horizon verdict rather than silence.
        if (get().runEnd === null && get().day >= HORIZON_DAYS) get().endRun("horizon");
      },
      seek: (raw) => {
        const target = clampDay(raw);
        const changed = target !== get().day;
        // Scrubbing is a review action: hold the clock so the view stays put.
        set({ playing: false });
        if (target > get().engine.day) advance(target - get().engine.day);
        else set({ day: target });
        // A scrub is not a step: the report belongs to the live day, so a
        // move to another day drops it rather than showing a stale delta.
        if (changed) set({ lastStep: null });
        // The dossier must never show the future: stepping back past its
        // event closes it (the focused event may stay).
        const { dossierEvent, events } = get();
        const entry =
          dossierEvent === null ? undefined : events.find((e) => eventKey(e) === dossierEvent);
        if (entry && target < entry.day) set({ dossierEvent: null, selectedOrder: null });
      },
      advanceDays: (days) => advance(days),
      updateConfig: (partial) => {
        // Interim single-slider semantics (Plan 3 builds split-trust UI): a
        // legacy-only trust write drives both reservoirs so the slider can
        // never write a field resolveTrust ignores.
        const withTrust =
          partial.trust !== undefined &&
          partial.trustGovernment === undefined &&
          partial.trustPublicHealth === undefined
            ? { ...partial, trustGovernment: partial.trust, trustPublicHealth: partial.trust }
            : partial;
        const config = { ...get().config, ...withTrust };
        set({
          ...freshRun(config),
          playing: false,
          held: false,
          detectedDay: null,
          selectedOrder: null,
          presetId: null,
        });
      },
      setInterventionStrength: (kind, strength) => {
        if (PERMANENT_KINDS.has(kind)) return;
        const config = get().config;
        const entry = config.interventions.find((item) => item.kind === kind);
        if (!entry) return;
        const next = applyIntervention(
          config,
          kind,
          entry.startDay,
          strength,
          entry.endDay,
          entry.severity,
        );
        commitConfig(next);
      },
      placeDispatchToken: (kind: DispatchTokenKind, boro: string, x?: number, y?: number) => {
        const config = get().config;
        const newToken: DispatchTokenPlacement = {
          id: crypto.randomUUID(),
          kind,
          boro,
          placedDay: get().day,
          x: x ?? 0,
          y: y ?? 0,
        };
        const tokens = [...(config.dispatchTokens ?? []), newToken];
        commitConfig({ ...config, dispatchTokens: tokens });
      },
      removeDispatchToken: (id: string) => {
        const config = get().config;
        const tokens = (config.dispatchTokens ?? []).filter((t) => t.id !== id);
        commitConfig({ ...config, dispatchTokens: tokens });
      },
      setLevel: (level) => {
        debugLog.debug("view", "level", { level });
        set({ level });
      },
      selectPatch: (selectedPatch) => {
        debugLog.debug("view", "patch selected", { selectedPatch });
        set({ selectedPatch });
      },
      setParam: (key, value) => {
        const config = get().config;
        const next: RunConfig = {
          ...config,
          params: { ...config.params, [key]: value },
        };
        set({
          ...freshRun(next),
          playing: false,
          held: false,
          detectedDay: null,
          selectedOrder: null,
          presetId: null,
        });
      },
      toggleIntervention: (kind, startDay) => {
        // A permanent measure is a one-way door: no toggle can undo it.
        if (PERMANENT_KINDS.has(kind)) {
          debugLog.warn("response", "permanent measure cannot be changed", { kind });
          return;
        }
        const config = get().config;
        const existing = config.interventions.find((entry) => entry.kind === kind);
        const from = startDay ?? get().day;
        // A bank holiday is temporary by nature (1933: 9 days; Greece 2015: ~21).
        const endDay = kind === "bankHoliday" ? from + 14 : undefined;
        // An entry already ended (e.g. a travel measure toggled off, whose
        // endDay is stamped so travel-rebound can see the lift) toggles back on.
        const live =
          existing !== undefined && (existing.endDay === undefined || from < existing.endDay);
        if (live && existing) {
          if (existing.severity) rememberedSeverity.set(kind, existing.severity);
          else rememberedSeverity.delete(kind);
        }
        const next = live
          ? removeIntervention(config, kind, from)
          : applyIntervention(config, kind, from, 0.7, endDay, rememberedSeverity.get(kind));
        commitConfig(next);
      },
      issueDirective: (directiveId, source) => {
        const { engine, config, resolutions } = get();
        // The world level is intelligence only: a world-level event carries no
        // order, and no order can be issued for it.
        if (source.level === 0) return false;
        // Reviewing a past day: the live run has moved on, so the order would
        // land in the wrong place. Refuse and let the caller explain why.
        if (get().day < engine.day) return false;
        // A past response window refuses the order the same way a past day does.
        if (
          source.day !== undefined &&
          responseWindow(source.day, source.deadlineDays, engine.day)?.closed
        )
          return false;
        // One decision per event: the choice is the game, so it cannot be redone.
        if (resolutions.some((entry) => entry.eventId === source.eventId)) return false;
        const day = engine.day;
        const directive = directiveById(directiveId);
        const { kind, strength, days } = directive.intervention;
        // A recall is the one order that changes a permanent measure: it hands
        // the line down one rung over a transition instead of adding a measure.
        let base = config;
        if (directive.recallGuard) {
          const recalled = recalledGuardEntries(config.interventions, day);
          if (recalled === null) return false;
          base = { ...config, interventions: recalled };
        }
        const next = applyIntervention(
          base,
          kind,
          day,
          strength,
          days ? day + days : undefined,
          severityForDirective(directive),
        );
        // The order's cost is paid in trust, never shown as a number: medical
        // orders draw on public-health trust, the rest on government trust.
        // The books pay for the zone's orders: extraction at zero supplies
        // would silently skip its effect while trust and strain are charged.
        if (directive.darkZone?.extract && (engine.darkZone()?.supplies ?? 0) < 1) return false;
        const cost = directiveCost(directive);
        const trustTarget: TrustTarget = cost.trustTarget ?? directive.trustTarget ?? "government";
        const current = resolveTrust(next, trustTarget === "government" ? "contact" : "medical");
        const trust =
          cost.trust === undefined ? current : Math.min(1, Math.max(0, current - cost.trust));
        const withCost =
          trust === current
            ? next
            : trustTarget === "government"
              ? { ...next, trustGovernment: trust }
              : { ...next, trustPublicHealth: trust };
        // Some orders also move strain: reassurance eases it, enforcement adds it.
        const strainBefore = withCost.strain ?? 0;
        const strainAfter = Math.max(0, strainBefore + (cost.strain ?? 0));
        const priced =
          strainAfter === strainBefore ? withCost : { ...withCost, strain: strainAfter };
        debugLog.info("response", "directive issued", { directiveId, patch: source.patch });
        const record: OrderResolution = {
          kind: "order",
          key: `${directiveId}-${day}-${resolutions.length}`,
          directiveId,
          day,
          level: source.level,
          ...(source.patch === undefined ? {} : { patch: source.patch }),
          label: directive.label,
          eventId: source.eventId,
          trustTarget,
        };
        commitConfig(priced);
        if (directive.darkZone) engine.orderDarkZone(directive.darkZone);
        set({ resolutions: [...resolutions, record], selectedOrder: null });
        const branch = branchFor(directiveId);
        if (branch) get().recordThread(branch, day, source.eventId);
        get().resolveAfterDecision({ kind: "order", label: directive.label });
        return true;
      },
      recordThread: (branch, day, sourceEventId) => {
        // Optional follow-up families key on the run seed, so the same order
        // does not produce the same challenge sequence in every run.
        const seeded = branchFor(branch.directiveId, get().config.seed) ?? branch;
        debugLog.info("response", "thread recorded", { flagId: seeded.flagId, day });
        set({
          threads: recordChoice(get().threads, {
            flagId: seeded.flagId,
            label: seeded.label,
            day,
            duration: seeded.duration,
            sourceEventId,
            followUps: seeded.followUps,
          }),
        });
      },
      renegotiatePromise: (id) => {
        debugLog.info("response", "promise renegotiated", { id });
        set({ threads: renegotiateThreadPromise(get().threads, id) });
      },
      settlePromise: (id) => {
        debugLog.info("response", "promise settled", { id });
        set({ threads: settleThreadPromise(get().threads, id) });
      },
      setAutoResponse: (autoResponse) => {
        debugLog.info("response", "auto-response mode", { autoResponse });
        commitConfig({ ...get().config, autoResponse });
      },
      loadScenario: (scenario) => {
        debugLog.info("scenario", "loaded", { seed: scenario.config.seed });
        set({
          ...freshRun(scenario.config),
          playing: false,
          held: false,
          detectedDay: null,
          selectedOrder: null,
          presetId: null,
        });
      },
      holdEvent: (eventId) => {
        // One decision per event: a hold is recorded once and cannot follow an order.
        if (resolutionOf(get().resolutions, eventId) !== undefined) return;
        const { engine, config, resolutions } = get();
        // Holding is a decision with a price: doing nothing erodes the
        // government's standing and adds social strain, which is what later
        // turns into unrest. It is not a free skip.
        const current = resolveTrust(config, "contact");
        const trust = Math.max(0, current - HOLD_TRUST_COST);
        const strain = (config.strain ?? 0) + HOLD_STRAIN_COST;
        debugLog.info("response", "event held", { eventId, trust, strain });
        set({
          resolutions: [
            ...resolutions,
            {
              kind: "hold",
              key: `hold-${eventId}-${resolutions.length}`,
              eventId,
              day: engine.day,
              label: "HELD",
            },
          ],
          selectedOrder: null,
        });
        commitConfig({ ...config, trustGovernment: trust, strain });
        get().resolveAfterDecision({ kind: "hold", label: "HELD" });
      },
      raiseRumour: (patch, activeShare, pressure) => {
        const { rumours, day, config } = get();
        const id = rumourId(patch, day);
        if (rumours.some((entry) => entry.id === id)) return;
        const raised = rumourFor({ seed: config.seed, patch, day, activeShare, pressure });
        if (!raised) return;
        debugLog.info("response", "rumour raised", { patch, day });
        set({ rumours: [...rumours, raised] });
      },
      actOnRumour: (id) => {
        const record = get().rumours.find((entry) => entry.id === id);
        if (!record || !rumourUnresolved(record)) return;
        const outcome = rumourOutcome(record.truth, "act");
        debugLog.info("response", "rumour acted on", { id, outcome: outcome.id });
        applyRumourOutcome(outcome);
        set({
          rumours: get().rumours.map((entry) =>
            entry.id === id ? { ...entry, status: "acted", outcome: outcome.id } : entry,
          ),
        });
      },
      verifyRumour: (id) => {
        const record = get().rumours.find((entry) => entry.id === id);
        if (record?.status !== "open") return;
        const verifyDay = get().day + RUMOUR_VERIFY_DAYS;
        debugLog.info("response", "rumour verification requested", { id, verifyDay });
        set({
          rumours: get().rumours.map((entry) =>
            entry.id === id ? { ...entry, status: "verifying", verifyDay } : entry,
          ),
        });
      },
      ignoreRumour: (id) => {
        const record = get().rumours.find((entry) => entry.id === id);
        if (!record || !rumourUnresolved(record)) return;
        const outcome = rumourOutcome(record.truth, "ignore");
        debugLog.info("response", "rumour ignored", { id, outcome: outcome.id });
        applyRumourOutcome(outcome);
        set({
          rumours: get().rumours.map((entry) =>
            entry.id === id ? { ...entry, status: "ignored", outcome: outcome.id } : entry,
          ),
        });
      },
      setCompare: (a, b) => {
        debugLog.info("compare", "runs set", { a: a.seed, b: b.seed });
        set({ compare: { a, b } });
      },
      clearCompare: () => set({ compare: null }),
    };
  });

export const useSandbox = createSandboxStore();

/** The run's activated archive entries, derived from the one event log. */
export function useArchiveActivated(): ReadonlySet<string> {
  return useSandbox((state) => selectArchiveActivated(state.events));
}

/** The newest arrival, derived from the one event log. */
export function useLastArrival(): EventRecord | null {
  return useSandbox(selectLastArrival);
}

/**
 * The utilities ladder at the run's current day: integrity, pressure, the
 * named cause and the failure multipliers, read from the engine.
 */
export function useUtilities(): UtilitiesReading {
  const engine = useSandbox((s) => s.engine);
  useSandbox((s) => s.day);
  return engine.utilities();
}

/** The civilian impact books at the run's current day, read from the engine. */
export function useCivilianImpact(): CivilianImpactReading {
  const engine = useSandbox((s) => s.engine);
  useSandbox((s) => s.day);
  return engine.civilianImpact();
}

/** The Dark Zone's books at the run's current day, or null before the cordon. */
export function useDarkZone(): DarkZoneReading | null {
  const engine = useSandbox((s) => s.engine);
  useSandbox((s) => s.day);
  return engine.darkZone();
}

/**
 * Bed capacity per 100k after hospital-surge measures and utility failures,
 * straight from the store so every readout uses the same number as the engine.
 */
export function useCapacityPer100k(): number {
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const utilities = useUtilities();
  return surgedCapacityPer100k(config.params, surgeOf(config, day)) * utilities.capacityMultiplier;
}
