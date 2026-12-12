import { create } from "zustand";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { branchFor } from "@/data/threads";
import { autoResponseStep, isDetected } from "@/lib/auto-response";
import { debugLog } from "@/lib/debug-log";
import { eventKey } from "@/lib/event-key";
import { applyIntervention, removeIntervention } from "@/lib/interventions";
import { levelForRegion } from "@/lib/regions";
import { cloneConfig, newSeed, withFreshSeed } from "@/lib/run-identity";
import { type BranchDef, EMPTY_THREADS, recordChoice, type ThreadState } from "@/lib/threads";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { directiveById, directiveCost } from "@/sim/directives";
import { OutbreakEngine } from "@/sim/engine";
import { History } from "@/sim/history";
import { HORIZON_DAYS } from "@/sim/interventions";
import { PRESETS, type PresetId } from "@/sim/presets";
import { resolveTrust, type TrustTarget } from "@/sim/resources";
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

export const PATCH_TREE = buildPatchTree(POPULATION_ROWS, PATCH_META);

export type Speed = 1 | 4 | 16 | 64;

/** Which dossier-rail panel is showing. UI-only, like the archive overlay. */
export type RailTab = "dossier" | "inbox" | "log";

export interface ScenarioLike {
  config: RunConfig;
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

interface RunState {
  config: RunConfig;
  /** The config the run started from; never mutated by the run. */
  initialConfig: RunConfig;
  engine: OutbreakEngine;
  history: History;
  day: number;
  events: EventRecord[];
  directives: DirectiveRecord[];
  /** Choice flags and their scheduled follow-ups; resets with the run. */
  threads: ThreadState;
}

export interface SandboxState extends RunState {
  playing: boolean;
  speed: Speed;
  level: Level;
  selectedPatch: PatchId | null;
  compare: { a: RunConfig; b: RunConfig } | null;
  detectedDay: number | null;
  presetId: PresetId | null;
  focusedEvent: string | null;
  focusEvent: (id: string | null) => void;
  /** Expanded intel dossier for an event; open pauses the run. */
  dossierEvent: string | null;
  openDossier: (id: string) => void;
  closeDossier: () => void;
  /** Archive overlay visibility/entry. UI-only: never part of a run config or share code. */
  archiveOpen: boolean;
  archiveEntry: string | null;
  openArchive: (id?: string) => void;
  closeArchive: () => void;
  /** Active dossier-rail panel; lets any surface send the rail to a panel. */
  railTab: RailTab;
  setRailTab: (tab: RailTab) => void;
  applyPreset: (id: PresetId) => void;
  start: (config: RunConfig) => void;
  play: () => void;
  pause: () => void;
  setSpeed: (speed: Speed) => void;
  stepOnce: () => void;
  seek: (day: number) => void;
  advanceDays: (days: number) => void;
  updateConfig: (partial: Partial<RunConfig>) => void;
  setInterventionStrength: (kind: InterventionKind, strength: number) => void;
  setLevel: (level: Level) => void;
  selectPatch: (id: PatchId | null) => void;
  setParam: <K extends keyof DiseaseParams>(key: K, value: DiseaseParams[K]) => void;
  toggleIntervention: (kind: InterventionKind, startDay?: number) => void;
  issueDirective: (
    directiveId: DirectiveId,
    source: { eventId: string; level: Level; patch?: PatchId },
  ) => boolean;
  /** Record a branch's flag and schedule its follow-ups for this run. */
  recordThread: (branch: BranchDef, day: number, sourceEventId: string) => void;
  setAutoResponse: (auto: AutoResponse) => void;
  loadScenario: (scenario: ScenarioLike) => void;
  setCompare: (a: RunConfig, b: RunConfig) => void;
  clearCompare: () => void;
}

function freshRun(config: RunConfig): RunState {
  const engine = new OutbreakEngine(PATCH_TREE, config);
  const history = new History(PATCH_TREE.leaves, HORIZON_DAYS + 1);
  history.record(0, engine.snapshot());
  return {
    config,
    initialConfig: cloneConfig(config),
    engine,
    history,
    day: 0,
    events: [...engine.events()],
    directives: [],
    threads: EMPTY_THREADS,
  };
}

const clampDay = (day: number): number => Math.max(0, Math.min(HORIZON_DAYS, Math.round(day)));

export const createSandboxStore = (options: { seed?: () => number } = {}) =>
  create<SandboxState>()((set, get) => {
    const drawSeed = options.seed ?? newSeed;
    // Last profile toggled off per kind, so toggling the measure back on
    // re-enacts it with the same severity. Only toggle removal is
    // remembered: court-invalidated or directive-fresh entries start neutral.
    const rememberedSeverity = new Map<InterventionKind, SeverityProfile>();
    const advanceOneDay = (): void => {
      const { engine, history } = get();
      const seenEvents = get().events.length;
      engine.step();
      // Strain (and any event-driven trust/invalidation) accrues in the
      // engine's run config; mirror just those live fields back so the store
      // config stays live without reverting store-only settings.
      const live = engine.configRef;
      set({
        config: {
          ...get().config,
          strain: live.strain,
          trust: live.trust,
          trustGovernment: live.trustGovernment,
          trustPublicHealth: live.trustPublicHealth,
          interventions: live.interventions,
        },
      });
      const snapshot = engine.snapshot();
      history.record(engine.day, snapshot);

      const arrived = engine.events().slice(seenEvents);
      for (const event of arrived) {
        debugLog.info("event", `${event.id}: ${event.title}`, {
          day: event.day,
          severity: event.severity,
        });
      }
      // An actionable event is the player's cue: stop the clock and put the
      // map where it happened, instead of letting it scroll past.
      const actionable = arrived.filter((event) => (event.actions?.length ?? 0) > 0);
      if (actionable.length > 0 && get().playing) {
        set({ playing: false });
        const newest = actionable[actionable.length - 1];
        if (newest.patch) {
          get().selectPatch(newest.patch);
          get().setLevel(levelForRegion(newest.patch));
        }
      }

      let detectedDay = get().detectedDay;
      if (detectedDay === null && isDetected(snapshot)) {
        detectedDay = engine.day;
        debugLog.warn("outbreak", "detected by agencies", { day: engine.day });
      }
      const step = autoResponseStep(get().config, engine.day, snapshot, detectedDay);
      if (step) {
        const config = applyIntervention(get().config, step.kind, step.startDay, step.strength);
        engine.setInterventions(config.interventions);
        debugLog.info("response", "auto-response enacted", {
          kind: step.kind,
          strength: step.strength,
          day: engine.day,
        });
        set({ config });
      }
      set({ day: engine.day, events: [...engine.events()], detectedDay });
    };

    const advance = (days: number): void => {
      const target = Math.min(get().engine.day + days, HORIZON_DAYS);
      while (get().engine.day < target) advanceOneDay();
    };

    return {
      ...freshRun(withFreshSeed(PRESETS.canon, drawSeed())),
      playing: false,
      speed: 4,
      level: 2,
      selectedPatch: "US-NY-NYC-MN",
      compare: null,
      detectedDay: null,
      presetId: "canon",
      focusedEvent: null,
      dossierEvent: null,
      archiveOpen: false,
      archiveEntry: null,
      railTab: "dossier",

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
        set({ dossierEvent, focusedEvent: dossierEvent });
      },
      closeDossier: () => set({ dossierEvent: null }),
      openArchive: (id) => {
        get().pause();
        set({ archiveOpen: true, ...(id === undefined ? {} : { archiveEntry: id }) });
      },
      closeArchive: () => set({ archiveOpen: false }),
      setRailTab: (railTab) => set({ railTab }),
      applyPreset: (id) => {
        debugLog.info("run", "preset applied", { preset: id });
        set({
          ...freshRun(withFreshSeed(PRESETS[id], drawSeed())),
          playing: false,
          detectedDay: null,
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
        set({ ...freshRun(config), playing: false, detectedDay: null });
      },
      play: () => {
        debugLog.debug("playback", "play");
        // Playing from a reviewed day means resuming live, not replaying from
        // the past: the engine only moves forward.
        const { day, engine } = get();
        set(day < engine.day ? { playing: true, day: engine.day } : { playing: true });
      },
      pause: () => {
        debugLog.debug("playback", "pause");
        set({ playing: false });
      },
      setSpeed: (speed) => {
        debugLog.debug("playback", "speed", { speed });
        set({ speed });
      },
      stepOnce: () => advance(1),
      seek: (raw) => {
        const target = clampDay(raw);
        // Scrubbing is a review action: hold the clock so the view stays put.
        set({ playing: false });
        if (target > get().engine.day) advance(target - get().engine.day);
        else set({ day: target });
        // The dossier must never show the future: stepping back past its
        // event closes it (the focused event may stay).
        const { dossierEvent, events } = get();
        const entry =
          dossierEvent === null ? undefined : events.find((e) => eventKey(e) === dossierEvent);
        if (entry && target < entry.day) set({ dossierEvent: null });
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
        set({ ...freshRun(config), playing: false, detectedDay: null, presetId: null });
      },
      setInterventionStrength: (kind, strength) => {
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
        get().engine.setInterventions(next.interventions);
        set({ config: next });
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
        set({ ...freshRun(next), playing: false, detectedDay: null, presetId: null });
      },
      toggleIntervention: (kind, startDay) => {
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
        get().engine.setInterventions(next.interventions);
        set({ config: next });
      },
      issueDirective: (directiveId, source) => {
        const { engine, config, directives } = get();
        // Reviewing a past day: the live run has moved on, so the order would
        // land in the wrong place. Refuse and let the caller explain why.
        if (get().day < engine.day) return false;
        // One decision per event: the choice is the game, so it cannot be redone.
        if (directives.some((entry) => entry.eventId === source.eventId)) return false;
        const day = engine.day;
        const directive = directiveById(directiveId);
        const { kind, strength, days } = directive.intervention;
        const next = applyIntervention(config, kind, day, strength, days ? day + days : undefined);
        // The order's cost is paid in trust, never shown as a number: medical
        // orders draw on public-health trust, the rest on government trust.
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
        engine.setInterventions(withCost.interventions);
        if (trust !== current) engine.setTrustReservoir(trustTarget, trust);
        debugLog.info("response", "directive issued", { directiveId, patch: source.patch });
        const record: DirectiveRecord = {
          key: `${directiveId}-${day}-${directives.length}`,
          directiveId,
          day,
          level: source.level,
          ...(source.patch === undefined ? {} : { patch: source.patch }),
          label: directive.label,
          eventId: source.eventId,
          trustTarget,
        };
        set({ config: withCost, directives: [...directives, record] });
        const branch = branchFor(directiveId);
        if (branch) get().recordThread(branch, day, source.eventId);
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
      setAutoResponse: (autoResponse) => {
        debugLog.info("response", "auto-response mode", { autoResponse });
        set({ config: { ...get().config, autoResponse } });
      },
      loadScenario: (scenario) => {
        debugLog.info("scenario", "loaded", { seed: scenario.config.seed });
        set({ ...freshRun(scenario.config), playing: false, detectedDay: null, presetId: null });
      },
      setCompare: (a, b) => {
        debugLog.info("compare", "runs set", { a: a.seed, b: b.seed });
        set({ compare: { a, b } });
      },
      clearCompare: () => set({ compare: null }),
    };
  });

export const useSandbox = createSandboxStore();

/**
 * Bed capacity per 100k after hospital-surge measures, straight from the store
 * so every readout uses the same number as the engine.
 */
export function useCapacityPer100k(): number {
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  return surgedCapacityPer100k(config.params, surgeOf(config, day));
}
