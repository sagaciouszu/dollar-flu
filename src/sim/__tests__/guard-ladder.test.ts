import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { DIRECTIVES, directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const EVENT_ID = "guard-mandate";
const event = DECISION_EVENTS.find((def) => def.id === EVENT_ID);

const guard = (strength: number): Intervention => ({
  kind: "guardDeployment",
  startDay: 1,
  strength,
});

const context = (entries: Intervention[], day = 40): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(entries.map((entry) => entry.kind)),
  entries,
  strain: 20,
  trustGovernment: 0.3,
});

const memory = (fired: string[] = ["guard-deployed"]): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});

const fires = (entries: Intervention[], fired?: string[]): string[] =>
  event === undefined
    ? []
    : evaluateEvents([event], context(entries), memory(fired)).map((record) => record.id);

describe("the Guard mandate decision", () => {
  it("exists and offers federalization against holding the line", () => {
    expect(event).toBeDefined();
    expect(event?.actions).toEqual(["federalize-the-guard", "hold-the-cordon"]);
  });

  it("offers the next stage only while the Guard is on the street", () => {
    expect(fires([guard(0.45)])).toEqual([EVENT_ID]);
    expect(fires([])).toEqual([]);
  });

  it("waits for the JTF deployment before it offers federal authority", () => {
    expect(fires([guard(0.45)], [])).toEqual([]);
    expect(fires([guard(0.45)], ["guard-deployed"])).toEqual([EVENT_ID]);
  });

  it("does not offer federalization once the line is at or above its weight", () => {
    expect(fires([guard(0.45)])).toEqual([EVENT_ID]);
    for (const strength of [0.7, 0.85, 1]) {
      expect(fires([guard(strength)]), String(strength)).toEqual([]);
    }
  });

  it("orders the catalogue stages from the JTF to the Last Man Battalion", () => {
    const stages = [
      "deploy-guard",
      "federalize-the-guard",
      "contract-the-line",
      "lmb-runs-the-block",
    ] as const;
    const strengths = stages.map((id) => DIRECTIVES[id].intervention.strength);
    expect(strengths).toEqual([...strengths].sort((a, b) => a - b));
    expect(new Set(strengths).size).toBe(strengths.length);
  });

  it("prices the federal order exactly as the directive prices it", () => {
    const directive = directiveById("federalize-the-guard");
    const cost = directiveCost(directive);
    expect(cost.trust).toBeCloseTo(0.12);
    expect(cost.strain).toBe(10);
    expect(severityForDirective(directive)).toEqual({
      restriction: 3,
      enforcement: 2,
      legality: 2,
      coverage: 0.5,
    });
  });

  it("replaces the JTF measure instead of stacking a second Guard", () => {
    const store = createSandboxStore({ seed: () => 7 });
    expect(store.getState().issueDirective("deploy-guard", { eventId: "guard-1", level: 1 })).toBe(
      true,
    );
    const afterJtf = store.getState().config;
    expect(
      store.getState().issueDirective("federalize-the-guard", { eventId: "guard-2", level: 2 }),
    ).toBe(true);
    const afterFederal = store.getState().config;
    const guards = afterFederal.interventions.filter((entry) => entry.kind === "guardDeployment");
    expect(guards).toHaveLength(1);
    expect(guards[0]?.strength).toBeCloseTo(0.7);
    expect(afterFederal.trustGovernment ?? 0.5).toBeLessThan(afterJtf.trustGovernment ?? 0.5);
    expect(afterFederal.strain ?? 0).toBeGreaterThan(afterJtf.strain ?? 0);
    expect(afterFederal.trustGovernment ?? 0.5).toBeCloseTo(
      (afterJtf.trustGovernment ?? 0.5) - 0.12,
    );
    // Strain also accrues with the day the order resolves in, so the order's
    // own +10 is a floor, not the whole delta.
    expect(afterFederal.strain ?? 0).toBeGreaterThanOrEqual((afterJtf.strain ?? 0) + 10);
  });
});
