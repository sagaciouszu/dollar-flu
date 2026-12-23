import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { BRANCHES, branchFor } from "@/data/threads";
import {
  deliverDue,
  EMPTY_THREADS,
  precludedIds,
  recordChoice,
  type ThreadState,
} from "@/lib/threads";
import { emptyEpi } from "@/sim/aggregate";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { buildPatchTree } from "@/sim/tree";
import type { DirectiveId, Intervention } from "@/sim/types";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

// A Guard decision is only reachable with the Guard on the street, at the
// rung it is written for, so the generic "every decision fires on its day"
// context tries each ladder stage.
const guard = (strength: number): Intervention => ({
  kind: "guardDeployment",
  startDay: 1,
  strength,
});
const GUARD_STAGES = [0.45, 0.7, 0.85];

const context = (day: number, entries: Intervention[] = []): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(entries.map((entry) => entry.kind)),
  entries,
  // The autonomy decisions read the command-integrity meter; the generic
  // harness runs them at a low reading so the event itself is what is tested.
  commandIntegrity: 10,
});

const memory = (fired: string[]): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});

const branchOf = (directiveId: DirectiveId) => {
  const branch = branchFor(directiveId);
  if (!branch) throw new Error("no branch for " + directiveId);
  return branch;
};

const choose = (state: ThreadState, directiveId: DirectiveId, day: number): ThreadState => {
  const branch = branchOf(directiveId);
  return recordChoice(state, {
    flagId: branch.flagId,
    label: branch.label,
    day,
    duration: branch.duration,
    sourceEventId: directiveId,
    followUps: branch.followUps,
  });
};

describe("decision chains", () => {
  it("offers at least two orders in every decision and a branch for each", () => {
    for (const event of DECISION_EVENTS) {
      expect(event.actions?.length ?? 0, event.id).toBeGreaterThanOrEqual(2);
      for (const action of event.actions ?? []) expect(branchFor(action), action).toBeDefined();
    }
  });

  it("precludes something from every decision path", () => {
    const excluding = new Set(
      BRANCHES.flatMap((branch) =>
        branch.followUps.flatMap((followUp) =>
          followUp.excludesFlag === undefined ? [] : [followUp.excludesFlag],
        ),
      ),
    );
    for (const event of DECISION_EVENTS) {
      for (const action of event.actions ?? []) {
        const flag = branchOf(action).flagId;
        expect(excluding.has(flag), event.id + ":" + flag).toBe(true);
      }
    }
  });

  it("fires every decision on its day once its prerequisites and stage are in force", () => {
    for (const event of DECISION_EVENTS) {
      const day = event.minDay ?? 0;
      let fired: string[] = [];
      for (const strength of GUARD_STAGES) {
        fired = evaluateEvents(
          [event],
          context(day, [guard(strength)]),
          memory(event.requires ?? []),
        ).map((record) => record.id);
        if (fired.length > 0) break;
      }
      expect(fired, event.id).toEqual([event.id]);
    }
  });

  it("opens at least eight decisions in the endgame", () => {
    const endgame = DECISION_EVENTS.filter((event) => (event.minDay ?? 0) >= 151);
    expect(endgame.length).toBeGreaterThanOrEqual(8);
    for (const event of endgame) expect(event.act, event.id).toBe(5);
  });

  it("drops a later transmission once a rival path is chosen", () => {
    const dayOne = choose(EMPTY_THREADS, "hold-the-cordon", 10);
    const first = deliverDue(dayOne, 18);
    const dayTwo = choose(first.state, "withdraw-the-line", 30);
    const later = deliverDue(dayTwo, 34);
    expect(later.delivered.map((entry) => entry.transmission.id)).not.toContain(
      "cordon-held-memorial",
    );
    expect(precludedIds(later.state).has("cordon-held-memorial")).toBe(true);
  });
});
