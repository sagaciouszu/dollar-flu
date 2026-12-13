import { BRANCHES, branchFor } from "@/data/threads";
import { choiceLint } from "@/lib/choice";
import type { BranchDef } from "@/lib/threads";
import { DEFAULT_EVENTS, type EventDef } from "@/sim/events";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { archiveById } from "@/sim/model/archive";

type FollowUp = BranchDef["followUps"][number];

const REGISTRY: EventDef[] = [...SPINE_EVENTS, ...MIRROR_EVENTS, ...AMBIENT_EVENTS];

const findRequiresCycle = (events: readonly EventDef[]): string[] | undefined => {
  const byId = new Map(events.map((event) => [event.id, event]));
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];
  const visit = (id: string): string[] | undefined => {
    const status = state.get(id);
    if (status === "visiting") return [...stack.slice(stack.indexOf(id)), id];
    if (status === "done") return undefined;
    state.set(id, "visiting");
    stack.push(id);
    for (const required of byId.get(id)?.requires ?? []) {
      if (!byId.has(required)) continue;
      const cycle = visit(required);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(id, "done");
    return undefined;
  };
  for (const event of events) {
    const cycle = visit(event.id);
    if (cycle) return cycle;
  }
  return undefined;
};

const lintEvents = (events: readonly EventDef[]): string[] => {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.id)) errors.push("duplicate event id: " + event.id);
    seen.add(event.id);
  }
  const byId = new Map(events.map((event) => [event.id, event]));
  for (const event of events) {
    if (event.title.trim().length === 0) errors.push("event " + event.id + ": empty title");
    if (event.body.trim().length === 0) errors.push("event " + event.id + ": empty body");
    if (event.archiveId !== undefined && !archiveById(event.archiveId))
      errors.push("event " + event.id + ": unknown archive " + event.archiveId);
    for (const related of event.related ?? [])
      if (!archiveById(related))
        errors.push("event " + event.id + ": unknown related archive " + related);
    for (const required of event.requires ?? [])
      if (!byId.has(required))
        errors.push("event " + event.id + ": unknown requirement " + required);
    if (event.actions?.length) {
      if (!event.archiveId) errors.push("event " + event.id + ": actions without archive link");
      for (const error of choiceLint(event.actions))
        errors.push("event " + event.id + ": " + error);
    }
  }
  const cycle = findRequiresCycle(events);
  if (cycle) errors.push("requirement cycle: " + cycle.join(" -> "));
  return errors;
};

const followUpDefinitions = (): FollowUp[] => {
  const all: FollowUp[] = [...BRANCHES.flatMap((branch) => branch.followUps)];
  for (const branch of BRANCHES)
    for (let seed = 0; seed < 64; seed += 1)
      all.push(...(branchFor(branch.directiveId, seed)?.followUps ?? []));
  return all;
};

const seeded = (patch: Partial<EventDef>): EventDef => ({
  ...DEFAULT_EVENTS[0],
  id: "seeded-bad-event",
  ...patch,
});

describe("event registry", () => {
  it("keeps every family event in DEFAULT_EVENTS exactly once", () => {
    expect(REGISTRY.map((event) => event.id).sort()).toEqual(
      DEFAULT_EVENTS.map((event) => event.id).sort(),
    );
    expect(new Set(REGISTRY.map((event) => event.id)).size).toBe(REGISTRY.length);
  });

  it("passes the content lint", () => {
    expect(lintEvents(REGISTRY)).toEqual([]);
  });
});

describe("branch follow-up registry", () => {
  it("gives every follow-up id exactly one definition", () => {
    const signatures = new Map<string, Set<string>>();
    for (const followUp of followUpDefinitions()) {
      const set = signatures.get(followUp.id) ?? new Set<string>();
      set.add(JSON.stringify(followUp));
      signatures.set(followUp.id, set);
    }
    const collisions = [...signatures].filter(([, set]) => set.size > 1).map(([id]) => id);
    expect(collisions).toEqual([]);
  });

  it("never schedules one follow-up twice in the same branch", () => {
    for (const branch of BRANCHES) {
      for (let seed = 0; seed < 64; seed += 1) {
        const ids =
          branchFor(branch.directiveId, seed)?.followUps.map((followUp) => followUp.id) ?? [];
        expect(new Set(ids).size, branch.directiveId + ":" + seed).toBe(ids.length);
      }
    }
  });
});

describe("content lint negative cases", () => {
  it("catches a duplicate event id", () => {
    expect(lintEvents([...REGISTRY, seeded({ id: DEFAULT_EVENTS[0].id })])).toContain(
      "duplicate event id: " + DEFAULT_EVENTS[0].id,
    );
  });

  it("catches empty prose", () => {
    const errors = lintEvents([...REGISTRY, seeded({ title: " ", body: "" })]);
    expect(errors).toContain("event seeded-bad-event: empty title");
    expect(errors).toContain("event seeded-bad-event: empty body");
  });

  it("catches an unresolvable archive link", () => {
    const errors = lintEvents([...REGISTRY, seeded({ archiveId: "GP-99-99" })]);
    expect(errors).toContain("event seeded-bad-event: unknown archive GP-99-99");
  });

  it("catches an unresolvable related id", () => {
    const errors = lintEvents([...REGISTRY, seeded({ related: ["GP-98-98"] })]);
    expect(errors).toContain("event seeded-bad-event: unknown related archive GP-98-98");
  });

  it("catches a requirement that does not exist", () => {
    const errors = lintEvents([...REGISTRY, seeded({ requires: ["missing-event"] })]);
    expect(errors).toContain("event seeded-bad-event: unknown requirement missing-event");
  });

  it("catches a requirement cycle", () => {
    const errors = lintEvents([...REGISTRY, seeded({ requires: ["seeded-bad-event"] })]);
    expect(errors).toContain("requirement cycle: seeded-bad-event -> seeded-bad-event");
  });

  it("catches actions without an archive link", () => {
    const errors = lintEvents([
      ...REGISTRY,
      seeded({ archiveId: undefined, actions: ["mask-up"] }),
    ]);
    expect(errors).toContain("event seeded-bad-event: actions without archive link");
  });

  it("catches an action that fails choiceLint", () => {
    const errors = lintEvents([...REGISTRY, seeded({ actions: ["mask-up", "mask-up"] })]);
    expect(errors).toContain("event seeded-bad-event: duplicate action: mask-up");
    expect(choiceLint(["mask-up", "mask-up"])).not.toEqual([]);
  });
});
