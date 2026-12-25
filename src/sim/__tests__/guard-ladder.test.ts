import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { DIRECTIVES, directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { type EventContext, type EventDef, type EventMemory, evaluateEvents } from "@/sim/events";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { GUARD_RECALL_DAYS, guardChainEventsToRearm, recalledGuardEntries } from "@/sim/guard";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { DirectiveId, Intervention, SeverityProfile } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

const eventOf = (id: string): EventDef => {
  const def = DECISION_EVENTS.find((entry) => entry.id === id);
  if (!def) throw new Error(`missing Guard event ${id}`);
  return def;
};

const guard = (strength: number): Intervention => ({
  kind: "guardDeployment",
  startDay: 1,
  strength,
});

const context = (entries: Intervention[], day = 100): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(entries.map((entry) => entry.kind)),
  entries,
  strain: 20,
  trustGovernment: 0.3,
  commandIntegrity: 10,
});

const memory = (fired: string[]): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});

const fires = (id: string, entries: Intervention[], fired: string[]): string[] =>
  evaluateEvents([eventOf(id)], context(entries), memory(fired)).map((record) => record.id);

// The ladder as offered in a run: each event climbs from the rung below it.
const RUNGS: Array<{
  id: string;
  action: DirectiveId;
  requires: string[];
  from: number[];
  not: number[];
}> = [
  {
    id: "guard-mandate",
    action: "federalize-the-guard",
    requires: ["guard-deployed"],
    from: [0.45, 0.5],
    not: [0.7, 0.85, 1],
  },
  {
    id: "guard-contract",
    action: "contract-the-line",
    requires: ["guard-deployed"],
    from: [0.7],
    not: [0.45, 0.85, 1],
  },
  {
    id: "guard-lmb",
    action: "lmb-runs-the-block",
    requires: ["guard-deployed", "guard-own-court"],
    from: [0.85],
    not: [0.45, 0.7, 1],
  },
];

describe("the Guard ladder in a run", () => {
  for (const rung of RUNGS) {
    it(`${rung.id} offers ${rung.action} only at its stage`, () => {
      expect(eventOf(rung.id).actions).toContain(rung.action);
      expect(eventOf(rung.id).actions?.length ?? 0).toBeGreaterThanOrEqual(2);
      for (const strength of rung.from) {
        expect(fires(rung.id, [guard(strength)], [...rung.requires]), String(strength)).toEqual([
          rung.id,
        ]);
      }
      for (const strength of rung.not) {
        expect(fires(rung.id, [guard(strength)], [...rung.requires]), String(strength)).toEqual([]);
      }
      expect(fires(rung.id, [], [...rung.requires]), "no Guard").toEqual([]);
    });
  }

  it("continues from a 0.7 Guard that never saw the mandate", () => {
    // guard-the-cordon and guard-the-market install the same measure at the
    // federal weight; the chain reads the stage, not the event that set it.
    expect(fires("guard-contract", [guard(0.7)], ["guard-deployed"])).toEqual(["guard-contract"]);
    expect(fires("guard-lmb", [guard(0.85)], ["guard-deployed", "guard-own-court"])).toEqual([
      "guard-lmb",
    ]);
  });

  it("offers one rung at a time as the line climbs", () => {
    const defs = RUNGS.map((rung) => eventOf(rung.id));
    const offered = (strength: number, fired: string[]): string[] =>
      evaluateEvents(defs, context([guard(strength)]), memory(fired)).map((record) => record.id);
    expect(offered(0.45, ["guard-deployed"])).toEqual(["guard-mandate"]);
    expect(offered(0.7, ["guard-deployed"])).toEqual(["guard-contract"]);
    expect(offered(0.85, ["guard-deployed", "guard-own-court"])).toEqual(["guard-lmb"]);
    expect(offered(1, ["guard-deployed"])).toEqual([]);
  });

  it("orders the catalogue stages from the JTF to the Last Man Battalion", () => {
    const stages: DirectiveId[] = [
      "deploy-guard",
      "federalize-the-guard",
      "contract-the-line",
      "lmb-runs-the-block",
    ];
    const strengths = stages.map((id) => DIRECTIVES[id].intervention.strength);
    expect(strengths).toEqual([...strengths].sort((a, b) => a - b));
    expect(new Set(strengths).size).toBe(strengths.length);
  });

  it("prices each stage exactly as its directive prices it", () => {
    const stages: Array<{
      id: DirectiveId;
      trust: number;
      strain: number;
      severity: SeverityProfile;
    }> = [
      {
        id: "federalize-the-guard",
        trust: 0.12,
        strain: 10,
        severity: { restriction: 3, enforcement: 2, legality: 2, coverage: 0.5 },
      },
      {
        id: "contract-the-line",
        trust: 0.18,
        strain: 16,
        severity: { restriction: 4, enforcement: 2, legality: 2, coverage: 0.7 },
      },
      {
        id: "lmb-runs-the-block",
        trust: 0.25,
        strain: 24,
        severity: { restriction: 5, enforcement: 3, legality: 3, coverage: 0.9 },
      },
    ];
    for (const stage of stages) {
      const directive = directiveById(stage.id);
      expect(directiveCost(directive).trust, stage.id).toBeCloseTo(stage.trust);
      expect(directiveCost(directive).strain, stage.id).toBe(stage.strain);
      expect(severityForDirective(directive), stage.id).toEqual(stage.severity);
    }
  });

  it("replaces the Guard measure at every stage instead of stacking", () => {
    const store = createSandboxStore({ seed: () => 7 });
    const stages: Array<[DirectiveId, number]> = [
      ["deploy-guard", 0.45],
      ["federalize-the-guard", 0.7],
      ["contract-the-line", 0.85],
      ["lmb-runs-the-block", 1],
    ];
    let trust = store.getState().config.trustGovernment ?? 0.35;
    let strain = store.getState().config.strain ?? 0;
    for (const [id, strength] of stages) {
      expect(store.getState().issueDirective(id, { eventId: `guard-${id}`, level: 2 })).toBe(true);
      const config = store.getState().config;
      const guards = config.interventions.filter((entry) => entry.kind === "guardDeployment");
      expect(guards, id).toHaveLength(1);
      expect(guards[0]?.strength, id).toBeCloseTo(strength);
      const nextTrust = config.trustGovernment ?? 0.35;
      const nextStrain = config.strain ?? 0;
      expect(nextTrust, id).toBeLessThanOrEqual(trust);
      expect(nextStrain, id).toBeGreaterThan(strain);
      trust = nextTrust;
      strain = nextStrain;
    }
  });
});

describe("the Guard's own command", () => {
  const defs = ["guard-own-checkpoint", "guard-own-court"].map((id) => eventOf(id));
  const at = (commandIntegrity: number, entries: Intervention[] = [guard(0.7)]) => ({
    ...context(entries),
    commandIntegrity,
  });

  it("fires the autonomy beats only at their bands and only with a Guard", () => {
    expect(evaluateEvents(defs, at(80), memory([])).map((record) => record.id)).toEqual([]);
    expect(evaluateEvents(defs, at(40), memory([])).map((record) => record.id)).toEqual([
      "guard-own-checkpoint",
    ]);
    expect(evaluateEvents(defs, at(10), memory([])).map((record) => record.id)).toEqual([
      "guard-own-checkpoint",
      "guard-own-court",
    ]);
    expect(evaluateEvents(defs, at(10, []), memory([])).map((record) => record.id)).toEqual([]);
  });
});

describe("the Guard recall", () => {
  it("hands the line down one rung after the transition", () => {
    const recalled = recalledGuardEntries([guard(0.85)], 40);
    expect(recalled).not.toBeNull();
    const standing = recalled?.find((entry) => entry.strength === 0.85);
    expect(standing?.endDay).toBe(40 + GUARD_RECALL_DAYS);
    const next = recalled?.find((entry) => entry.startDay === 40 + GUARD_RECALL_DAYS);
    expect(next?.strength).toBeCloseTo(0.7);
  });

  it("ends the deployment from the JTF rung", () => {
    const recalled = recalledGuardEntries([guard(0.45)], 40);
    expect(recalled).toHaveLength(1);
    expect(recalled?.[0]?.endDay).toBe(40 + GUARD_RECALL_DAYS);
  });

  it("refuses the battalion, a missing Guard and a recall already running", () => {
    expect(recalledGuardEntries([guard(1)], 40)).toBeNull();
    expect(recalledGuardEntries([], 40)).toBeNull();
    expect(recalledGuardEntries([{ ...guard(0.7), endDay: 45 }], 40)).toBeNull();
  });

  it("issues from the store and refuses when no Guard stands", () => {
    const store = createSandboxStore({ seed: () => 7 });
    const source = (eventId: string) => ({ eventId, level: 2 as const });
    expect(store.getState().issueDirective("recall-the-guard", source("recall-0"))).toBe(false);
    expect(store.getState().issueDirective("deploy-guard", source("deploy-1"))).toBe(true);
    expect(store.getState().issueDirective("recall-the-guard", source("recall-2"))).toBe(true);
    const guards = store
      .getState()
      .config.interventions.filter((entry) => entry.kind === "guardDeployment");
    expect(guards.some((entry) => entry.endDay !== undefined)).toBe(true);
  });
});

describe("the Guard chain re-opens after a recall", () => {
  it("re-arms every offer at or above the rung the line fell to", () => {
    const all = ["guard-mandate", "guard-contract", "guard-renewal", "guard-lmb"];
    expect(guardChainEventsToRearm(0)).toEqual(all);
    expect(guardChainEventsToRearm(1)).toEqual(["guard-contract", "guard-renewal", "guard-lmb"]);
    expect(guardChainEventsToRearm(2)).toEqual(["guard-renewal", "guard-lmb"]);
    expect(guardChainEventsToRearm(null)).toEqual(all);
  });

  it("re-offers the contract after a recall and a second federalisation", () => {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().start({ ...PRESETS.canon, seed: 7 });
    store.getState().hold();
    const order = (id: DirectiveId): boolean =>
      store
        .getState()
        .issueDirective(id, { eventId: `chain-${id}-${store.getState().day}`, level: 2 });
    const contracts = (): number =>
      store.getState().events.filter((event) => event.id.startsWith("guard-contract")).length;

    expect(order("deploy-guard")).toBe(true);
    expect(order("federalize-the-guard")).toBe(true);
    // The contract beat fires at its minDay while the federal line stands.
    store.getState().advanceDays(51);
    expect(contracts()).toBe(1);
    expect(order("recall-the-guard")).toBe(true);
    // The recall transition ends at D61; the mandate re-fires at the JTF rung.
    store.getState().advanceDays(11);
    expect(order("federalize-the-guard")).toBe(true);
    store.getState().advanceDays(1);
    expect(contracts()).toBe(2);
  });
});
