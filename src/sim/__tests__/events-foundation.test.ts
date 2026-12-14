import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import {
  DEFAULT_EVENTS,
  type EventContext,
  type EventDef,
  type EventMemory,
  evaluateEvents,
} from "@/sim/events";
import { archiveById } from "@/sim/model/archive";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { EventRecord, Intervention, InterventionKind, PatchEpi, RunConfig } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const defsOf = (defs: readonly EventDef[]): EventDef[] => [...defs];
const defById = (id: string): EventDef => {
  const def = DEFAULT_EVENTS.find((d) => d.id === id);
  if (!def) throw new Error("missing event def " + id);
  return def;
};

interface ContextOptions {
  day?: number;
  trustGovernment?: number;
  trustPublicHealth?: number;
  strain?: number;
  activeKinds?: InterventionKind[];
  entries?: Intervention[];
  vaccineReleased?: boolean;
  worldActive?: number;
  worldActiveDelta?: number;
  worldActiveCasesFalling?: boolean;
  recentlyEndedEntries?: Intervention[];
}

function contextWith(opts: ContextOptions = {}): EventContext {
  const day = opts.day ?? 40;
  const entries: Intervention[] = [...(opts.entries ?? [])];
  for (const kind of opts.activeKinds ?? []) {
    if (!entries.some((entry) => entry.kind === kind)) {
      entries.push({ kind, startDay: 0, strength: 1 });
    }
  }
  if (opts.vaccineReleased && !entries.some((entry) => entry.kind === "massVax")) {
    entries.push({ kind: "massVax", startDay: 0, strength: 1 });
  }
  const infected = (active: number): PatchEpi => ({ ...emptyEpi(), i: [active, 0, 0] });
  return {
    day,
    tree,
    aggregate: (id) => (id === "WORLD" ? infected(opts.worldActive ?? 0) : infected(0)),
    capacity: () => 1e9,
    interventions: new Set(entries.map((entry) => entry.kind)),
    entries,
    strain: opts.strain ?? 0,
    trustGovernment: opts.trustGovernment,
    trustPublicHealth: opts.trustPublicHealth,
    vaccineReleased: opts.vaccineReleased ?? entries.some((e) => e.kind === "massVax"),
    worldActiveDelta: opts.worldActiveDelta,
    worldActiveCasesFalling: opts.worldActiveCasesFalling,
    recentlyEndedEntries: opts.recentlyEndedEntries ?? [],
  };
}

const firedIds = (ctx: EventContext, mem: EventMemory = memory()): string[] =>
  evaluateEvents(defsOf(DEFAULT_EVENTS), ctx, mem).map((e) => e.id);

const firedRecords = (ctx: EventContext, mem: EventMemory = memory()): EventRecord[] =>
  evaluateEvents(defsOf(DEFAULT_EVENTS), ctx, mem);

function runDays(config: RunConfig, days: number): EventRecord[] {
  const engine = new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), config);
  engine.runTo(days);
  return [...engine.events()];
}

describe("new event detectors", () => {
  it("fires each new detector under its condition (brief scenario)", () => {
    const ctx = contextWith({
      trustGovernment: 0.2,
      strain: 70,
      activeKinds: ["lockdown"],
      vaccineReleased: true,
    });
    const fired = evaluateEvents(defsOf(DEFAULT_EVENTS), ctx, memory()).map((e) => e.id);
    expect(fired).toContain("protest-unrest");
    expect(fired).toContain("misinformation-wave");
  });

  it("reuses the Task 3 protest and court defs without duplicating them", () => {
    expect(DEFAULT_EVENTS.filter((d) => d.id === "protest")).toHaveLength(1);
    expect(DEFAULT_EVENTS.filter((d) => d.id === "court-invalidation")).toHaveLength(1);
    expect(DEFAULT_EVENTS.filter((d) => d.id === "protest-unrest")).toHaveLength(1);
  });

  it("caps the trust-draining protest repeats", () => {
    expect(defById("protest").repeat?.max).toBe(4);
    expect(defById("protest-unrest").repeat?.max).toBe(2);
  });

  it("does not fire protest-unrest while strain is low", () => {
    const ctx = contextWith({
      trustGovernment: 0.2,
      strain: 10,
      activeKinds: ["lockdown"],
    });
    expect(firedIds(ctx)).not.toContain("protest-unrest");
  });

  it("fires court-invalidation for a legally vulnerable entry", () => {
    const ctx = contextWith({
      entries: [
        {
          kind: "workplace",
          startDay: 3,
          strength: 1,
          severity: { restriction: 3, enforcement: 1, legality: 3, coverage: 1 },
        },
      ],
    });
    const records = firedRecords(ctx);
    const court = records.filter((e) => e.id === "court-invalidation");
    expect(court).toHaveLength(1);
    expect(court[0]?.instanceKey).toBe("workplace:3");
    expect(court[0]?.invalidatesInstance).toBe(true);
  });

  it("gives a legality-3 measure a minimum run before the court strikes it", () => {
    const mandate: Intervention = {
      kind: "mandatoryVax",
      startDay: 100,
      strength: 1,
      severity: { restriction: 3, enforcement: 3, legality: 3, coverage: 0.9 },
    };
    const courtAt = (day: number) =>
      firedRecords(contextWith({ day, entries: [mandate] })).filter(
        (event) => event.id === "court-invalidation",
      );
    expect(courtAt(100 + 14 - 1)).toHaveLength(0);
    expect(courtAt(100 + 14)).toHaveLength(1);
    expect(courtAt(100 + 14)[0]?.instanceKey).toBe("mandatoryVax:100");
  });

  it("misinformation-wave cuts public-health trust and pauses mass-vax at strength 0 for 21 days", () => {
    const ctx = contextWith({
      trustGovernment: 0.9,
      trustPublicHealth: 0.3,
      vaccineReleased: true,
      activeKinds: ["massVax"],
    });
    const record = firedRecords(ctx).find((e) => e.id === "misinformation-wave");
    expect(record).toBeDefined();
    expect(record?.effects?.trustPublicHealth).toBeCloseTo(-0.04);
    expect(record?.effects?.measure).toEqual({ kind: "massVax", strength: 0, days: 21 });
    expect(record?.archiveId).toBeDefined();
    expect(archiveById(record!.archiveId!)).toBeDefined();
  });

  it("does not fire misinformation-wave with sound trust and no vaccine campaign", () => {
    const ctx = contextWith({ trustGovernment: 0.9, trustPublicHealth: 0.9 });
    expect(firedIds(ctx)).not.toContain("misinformation-wave");
  });

  it("vaccine-safety-shock pauses mass vaccination for 14 days at -0.05 public-health trust", () => {
    const ctx = contextWith({
      trustPublicHealth: 0.35,
      entries: [{ kind: "massVax", startDay: 0, strength: 1 }],
    });
    const record = firedRecords(ctx).find((e) => e.id === "vaccine-safety-shock");
    expect(record).toBeDefined();
    expect(record?.effects?.trustPublicHealth).toBeCloseTo(-0.05);
    expect(record?.effects?.measure).toEqual({ kind: "massVax", strength: 0, days: 14 });
    expect(record?.effects?.measure?.kind).toBe("massVax");
    expect(record?.effects?.measure?.strength).toBe(0);
    expect(record?.effects?.measure?.days).toBe(14);
    expect(record?.archiveId).toBeDefined();
    expect(archiveById(record!.archiveId!)).toBeDefined();
  });

  it("does not fire misinformation-wave or vaccine-safety-shock for an expired mass-vax entry", () => {
    const ctx = contextWith({
      day: 40,
      trustGovernment: 0.9,
      trustPublicHealth: 0.2,
      entries: [{ kind: "massVax", startDay: 0, endDay: 10, strength: 1 }],
    });
    const fired = firedIds(ctx);
    expect(fired).not.toContain("misinformation-wave");
    expect(fired).not.toContain("vaccine-safety-shock");
  });

  it("does not fire protest-unrest for an expired restrictive entry", () => {
    const ctx = contextWith({
      day: 40,
      trustGovernment: 0.2,
      strain: 80,
      entries: [{ kind: "lockdown", startDay: 0, endDay: 10, strength: 1 }],
    });
    expect(firedIds(ctx)).not.toContain("protest-unrest");
  });

  it("does not fire vaccine-safety-shock without an active mass-vax campaign", () => {
    const ctx = contextWith({ trustPublicHealth: 0.2 });
    expect(firedIds(ctx)).not.toContain("vaccine-safety-shock");
  });

  it("engine enacts the vaccine-shock pause, replacing the active mass-vax entry", () => {
    const engine = new OutbreakEngine(tree, {
      ...PRESETS.extrapolated,
      autoResponse: "off",
      trustGovernment: 0.9,
      trustPublicHealth: 0.35,
      interventions: [{ kind: "massVax", startDay: 0, strength: 1 }],
    });
    engine.runTo(10);
    const shock = engine.events().find((e) => e.id === "vaccine-safety-shock");
    expect(shock).toBeDefined();
    const active = engine.configRef.interventions.filter((e) => e.kind === "massVax");
    expect(active).toHaveLength(1);
    expect(active[0]?.strength).toBe(0);
    expect(active[0]?.startDay).toBe(shock!.day);
    expect(active[0]?.endDay).toBe(shock!.day + 14);
    expect(engine.configRef.trustPublicHealth).toBeLessThan(0.35);
  });

  it("engine-enacted measure inherits the replaced entry severity", () => {
    const engine = new OutbreakEngine(tree, {
      ...PRESETS.extrapolated,
      autoResponse: "off",
      trustGovernment: 0.9,
      trustPublicHealth: 0.35,
      interventions: [
        {
          kind: "massVax",
          startDay: 0,
          strength: 1,
          severity: { restriction: 3, enforcement: 1, legality: 0, coverage: 0.9 } as const,
        },
      ],
    });
    engine.runTo(10);
    expect(engine.events().some((e) => e.id === "vaccine-safety-shock")).toBe(true);
    const active = engine.configRef.interventions.filter((e) => e.kind === "massVax");
    expect(active).toHaveLength(1);
    expect(active[0]?.severity).toEqual({
      restriction: 3,
      enforcement: 1,
      legality: 0,
      coverage: 0.9,
    });
  });

  it("toggling a travel measure off in the store stamps endDay and re-enabling clears it", () => {
    const store = createSandboxStore();
    // This test pins the endDay stamp and the rebound detector, not the canon
    // balance: keep the original fast dynamics so the rebound condition arises.
    store.getState().start({
      ...PRESETS.canon,
      initialInfections: 500,
      params: { ...PRESETS.canon.params, r0: 6 },
      interventions: [
        ...PRESETS.canon.interventions,
        { kind: "travelIntl", startDay: 0, strength: 0.7 },
      ],
    });
    store.getState().advanceDays(61);
    store.getState().toggleIntervention("travelIntl");
    const stamped = store.getState().config.interventions.find((e) => e.kind === "travelIntl");
    expect(stamped).toBeDefined();
    expect(stamped?.endDay).toBe(61);
    store.getState().toggleIntervention("travelIntl");
    const reenabled = store.getState().config.interventions.find((e) => e.kind === "travelIntl");
    expect(reenabled?.endDay).toBeUndefined();
  });

  it("travel-rebound fires when a travel measure ended recently and world cases fall", () => {
    const ctx = contextWith({
      day: 50,
      worldActive: 10000,
      worldActiveDelta: -500,
      recentlyEndedEntries: [{ kind: "travelIntl", startDay: 10, endDay: 47, strength: 1 }],
    });
    const record = firedRecords(ctx).find((e) => e.id === "travel-rebound");
    expect(record).toBeDefined();
    expect(record?.archiveId).toBeDefined();
    expect(archiveById(record!.archiveId!)).toBeDefined();
  });

  it("travel-rebound stays quiet when cases rise or the travel measure ended long ago", () => {
    const rising = contextWith({
      day: 50,
      worldActiveDelta: 500,
      recentlyEndedEntries: [{ kind: "travelIntl", startDay: 10, endDay: 47, strength: 1 }],
    });
    expect(firedIds(rising)).not.toContain("travel-rebound");
    const stale = contextWith({
      day: 50,
      worldActiveDelta: -500,
      recentlyEndedEntries: [{ kind: "travelIntl", startDay: 10, endDay: 20, strength: 1 }],
    });
    expect(firedIds(stale)).not.toContain("travel-rebound");
  });

  it("gives every new event a distinct, resolvable archive link", () => {
    const ids = [
      "protest-unrest",
      "court-invalidation",
      "misinformation-wave",
      "vaccine-safety-shock",
      "travel-rebound",
    ];
    const archiveIds = ids.map((id) => defById(id).archiveId);
    for (const [index, archiveId] of archiveIds.entries()) {
      expect(archiveId, ids[index]).toBeDefined();
      expect(archiveById(archiveId!), ids[index]).toBeDefined();
    }
    expect(new Set(archiveIds).size).toBe(ids.length);
    expect(archiveIds).not.toContain(defById("protest").archiveId);
  });

  it("is deterministic with the new detectors", () => {
    const a = runDays(PRESETS.canon, 60);
    const b = runDays(PRESETS.canon, 60);
    expect(a.map((e) => e.id + e.day)).toEqual(b.map((e) => e.id + e.day));
  });
});

describe("event programme metadata", () => {
  it("carries act, voice and attribution from the def onto the record", () => {
    const def = defById("intro-briefing");
    const record = firedRecords(contextWith({ day: 0 })).find((e) => e.id === "intro-briefing");
    expect(record).toBeDefined();
    expect(record?.act).toBe(0);
    expect(record?.act).toBe(def.act);
    expect(record?.voice).toBe(def.voice);
    expect(record?.attribution).toBe(def.attribution);
  });

  it("carries the act onto instance and cash-transition records", () => {
    const courtCtx = contextWith({
      entries: [
        {
          kind: "workplace",
          startDay: 3,
          strength: 1,
          severity: { restriction: 3, enforcement: 1, legality: 3, coverage: 1 },
        },
      ],
    });
    const court = firedRecords(courtCtx).find((e) => e.id === "court-invalidation");
    expect(court?.act).toBe(defById("court-invalidation").act);

    const cashCtx = contextWith({ trustGovernment: 0, strain: 100 });
    const cash = firedRecords(cashCtx).find((e) => e.id === "cash-pressure-hoarding");
    expect(cash?.act).toBe(defById("cash-pressure-hoarding").act);
  });
});
