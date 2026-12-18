import { BRANCHES, branchFor } from "@/data/threads";
import { choiceLint } from "@/lib/choice";
import { ACT_ZERO_WINDOW } from "@/lib/pacing";
import { parseProse } from "@/lib/prose-markup";
import type { BranchDef } from "@/lib/threads";
import { DEFAULT_EVENTS, type EventDef } from "@/sim/events";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DARK_ZONE_EVENTS } from "@/sim/events/dark-zone";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { UTILITY_EVENTS } from "@/sim/events/utilities";
import { archiveById } from "@/sim/model/archive";
import { STORIES } from "@/sim/stories";
import type { ActId } from "@/sim/types";

type FollowUp = BranchDef["followUps"][number];

/** Markers pair inside one paragraph, so a leftover marker is a stray. */
const markErrors = (id: string, body: string): string[] =>
  body.split(/\n\s*\n/).flatMap((paragraph) => {
    if (!/[*`]/.test(paragraph)) return [];
    const leftover = parseProse(paragraph)
      .filter((segment) => segment.marks.length === 0)
      .map((segment) => segment.text)
      .join("");
    return /[*`]/.test(leftover) ? [`${id}: unpaired marker in "${paragraph.slice(0, 48)}"`] : [];
  });

const REGISTRY: EventDef[] = [
  ...SPINE_EVENTS,
  ...MIRROR_EVENTS,
  ...AMBIENT_EVENTS,
  ...DECISION_EVENTS,
  ...DARK_ZONE_EVENTS,
  ...UTILITY_EVENTS,
];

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
    if (!event.archiveId) errors.push("event " + event.id + ": missing archive link");
    if (event.archiveId !== undefined && !archiveById(event.archiveId))
      errors.push("event " + event.id + ": unknown archive " + event.archiveId);
    if (!event.topic) errors.push("event " + event.id + ": missing topic");
    if (!event.chapter) errors.push("event " + event.id + ": missing chapter");
    for (const related of event.related ?? [])
      if (!archiveById(related))
        errors.push("event " + event.id + ": unknown related archive " + related);
    for (const required of event.requires ?? [])
      if (!byId.has(required))
        errors.push("event " + event.id + ": unknown requirement " + required);
    if (
      event.hour !== undefined &&
      (!Number.isInteger(event.hour) || event.hour < 0 || event.hour > 23)
    )
      errors.push("event " + event.id + ": hour out of range " + event.hour);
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

const lintOpening = (events: readonly EventDef[]): string[] => {
  const errors: string[] = [];
  const actZero = events.filter((event) => event.act === 0);
  const dayOwner = new Map<number, string>();
  for (const event of actZero) {
    if (!event.archiveId) errors.push("act-0 event without an archive link: " + event.id);
    if (event.when === undefined && event.atDay === undefined)
      errors.push("act-0 event can never fire: " + event.id);
    if (event.minDay === undefined || event.minDay > ACT_ZERO_WINDOW.lastDay) continue;
    const owner = dayOwner.get(event.minDay);
    if (owner)
      errors.push("act-0 day " + event.minDay + " carries two beats: " + owner + ", " + event.id);
    dayOwner.set(event.minDay, event.id);
  }
  const firstDecision = actZero
    .filter((event) => (event.actions?.length ?? 0) > 0)
    .sort((a, b) => (a.minDay ?? 0) - (b.minDay ?? 0))[0];
  if (firstDecision) {
    const day = firstDecision.minDay ?? 0;
    if (day < 2 || day > 3)
      errors.push("act-0 first decision is on day " + day + ": " + firstDecision.id);
  }
  return errors;
};

const lintMirror = (events: readonly EventDef[]): string[] => {
  const errors: string[] = [];
  for (const event of events) {
    if (!event.archiveId) errors.push("mirror event without an archive link: " + event.id);
    if (!event.topic) errors.push("mirror event without a topic: " + event.id);
    if (!event.chapter) errors.push("mirror event without a chapter: " + event.id);
    if (event.act === undefined) errors.push("mirror event without an act: " + event.id);
    if (event.voice === undefined) errors.push("mirror event without a voice: " + event.id);
    const responsive =
      event.cashTransition !== undefined ||
      event.instances !== undefined ||
      event.effects?.measure !== undefined;
    if (responsive) continue;
    if (event.when !== undefined && (event.requires?.length ?? 0) === 0)
      errors.push("mirror threshold without a cause: " + event.id);
    if ((event.minDay ?? 0) <= ACT_ZERO_WINDOW.lastDay)
      errors.push("mirror threshold inside the act-0 window: " + event.id);
  }
  return errors;
};

const ACT_CHAPTER: Record<ActId, string> = {
  0: "Chapter I: Bank Notes",
  1: "Chapter II: The Seal",
  2: "Chapter III: The Dark Zone",
  3: "Chapter IV: Collapse",
  4: "Chapter V: Response",
  5: "Chapter VI: Aftermath",
};

const DAY_BANDS: { act: ActId; first: number; last: number }[] = [
  { act: 0, first: 0, last: 7 },
  { act: 1, first: 8, last: 14 },
  { act: 2, first: 15, last: 30 },
  { act: 3, first: 31, last: 60 },
  { act: 4, first: 61, last: 120 },
  { act: 5, first: 121, last: 365 },
];

const lintActBand = (events: readonly EventDef[]): string[] => {
  const errors: string[] = [];
  const darkZone = new Set(DARK_ZONE_EVENTS.map((event) => event.id));
  for (const event of events) {
    if (darkZone.has(event.id)) continue;
    const day = event.atDay ?? event.minDay;
    if (day === undefined) {
      errors.push("event " + event.id + ": no day for an act");
      continue;
    }
    const band = DAY_BANDS.find((entry) => day >= entry.first && day <= entry.last);
    if (!band) {
      errors.push("event " + event.id + ": day " + day + " outside the year");
      continue;
    }
    if (event.act !== band.act)
      errors.push(
        "event " + event.id + ": act " + event.act + " on day " + day + " (band " + band.act + ")",
      );
    const chapter = ACT_CHAPTER[band.act];
    if (event.chapter !== chapter)
      errors.push(
        "event " +
          event.id +
          ": chapter " +
          event.chapter +
          " on day " +
          day +
          " (" +
          chapter +
          ")",
      );
  }
  return errors;
};

const lintDistinct = (events: readonly EventDef[]): string[] => {
  const errors: string[] = [];
  const normalise = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const byTitle = new Map<string, string>();
  for (const event of events) {
    const key = normalise(event.title);
    const owner = byTitle.get(key);
    if (owner) errors.push("duplicate event title: " + owner + ", " + event.id);
    else byTitle.set(key, event.id);
  }
  for (let i = 0; i < events.length; i += 1) {
    for (let j = i + 1; j < events.length; j += 1) {
      const a = events[i]!;
      const b = events[j]!;
      if (!a.archiveId || a.archiveId !== b.archiveId) continue;
      if (normalise(a.body) === normalise(b.body))
        errors.push("duplicate event body: " + a.id + ", " + b.id);
    }
  }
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

  it("passes the opening lint", () => {
    expect(lintOpening(SPINE_EVENTS)).toEqual([]);
  });

  it("passes the mirror lint", () => {
    expect(lintMirror(MIRROR_EVENTS)).toEqual([]);
  });

  it("keeps one event per idea", () => {
    expect(lintDistinct(REGISTRY)).toEqual([]);
  });

  it("keeps every act and chapter on its day band", () => {
    const beats = Object.values(STORIES).flatMap((story) => story.beats);
    expect(lintActBand([...REGISTRY, ...beats])).toEqual([]);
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

  it("catches a registry event without an archive link", () => {
    const errors = lintEvents([...REGISTRY, seeded({ archiveId: undefined })]);
    expect(errors).toContain("event seeded-bad-event: missing archive link");
  });

  it("catches an unresolvable archive link", () => {
    const errors = lintEvents([...REGISTRY, seeded({ archiveId: "RSP-ANL-999" })]);
    expect(errors).toContain("event seeded-bad-event: unknown archive RSP-ANL-999");
  });

  it("catches an unresolvable related id", () => {
    const errors = lintEvents([...REGISTRY, seeded({ related: ["RSP-DOC-998"] })]);
    expect(errors).toContain("event seeded-bad-event: unknown related archive RSP-DOC-998");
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

describe("distinct lint negative cases", () => {
  it("catches two events with the same title", () => {
    expect(lintDistinct([...REGISTRY, seeded({ title: DEFAULT_EVENTS[0].title })])).toContain(
      "duplicate event title: " + DEFAULT_EVENTS[0].id + ", seeded-bad-event",
    );
  });

  it("catches two events with the same archive and body", () => {
    const first = DEFAULT_EVENTS.find((event) => event.archiveId)!;
    expect(
      lintDistinct([...REGISTRY, seeded({ archiveId: first.archiveId, body: first.body })]),
    ).toContain("duplicate event body: " + first.id + ", seeded-bad-event");
  });
});

describe("mirror lint negative cases", () => {
  it("catches a mirror event without a topic", () => {
    const errors = lintMirror([seeded({ topic: undefined })]);
    expect(errors).toContain("mirror event without a topic: seeded-bad-event");
  });

  it("catches a threshold with no cause", () => {
    const errors = lintMirror([
      seeded({ when: () => true, requires: undefined, minDay: 15, act: 2 }),
    ]);
    expect(errors).toContain("mirror threshold without a cause: seeded-bad-event");
  });

  it("catches a threshold inside the act-0 window", () => {
    const errors = lintMirror([
      seeded({ when: () => true, requires: ["index-cluster"], minDay: 4, act: 1 }),
    ]);
    expect(errors).toContain("mirror threshold inside the act-0 window: seeded-bad-event");
  });

  it("exempts a responsive beat from the window rule", () => {
    const errors = lintMirror([
      seeded({
        when: () => true,
        requires: undefined,
        minDay: 4,
        act: 1,
        effects: { measure: { kind: "massVax", strength: 0, days: 14 } },
      }),
    ]);
    expect(errors).not.toContain("mirror threshold inside the act-0 window: seeded-bad-event");
    expect(errors).not.toContain("mirror threshold without a cause: seeded-bad-event");
  });
});

describe("opening lint negative cases", () => {
  it("catches two act-0 beats on one day", () => {
    const errors = lintOpening([
      ...SPINE_EVENTS,
      seeded({ id: "seeded-opening", act: 0, minDay: 2, archiveId: "BNK-ANL-001" }),
    ]);
    expect(errors).toContain("act-0 day 2 carries two beats: index-cluster, seeded-opening");
  });

  it("catches a decision before day 2", () => {
    const errors = lintOpening([
      ...SPINE_EVENTS,
      seeded({
        id: "seeded-early-decision",
        act: 0,
        minDay: 1,
        archiveId: "BNK-ANL-001",
        actions: ["mask-up"],
      }),
    ]);
    expect(errors).toContain("act-0 first decision is on day 1: seeded-early-decision");
  });

  it("catches an act-0 beat without an archive link", () => {
    const errors = lintOpening([
      ...SPINE_EVENTS,
      seeded({ id: "seeded-unlinked", act: 0, minDay: 9, archiveId: undefined }),
    ]);
    expect(errors).toContain("act-0 event without an archive link: seeded-unlinked");
  });

  it("catches an act-0 beat that can never fire", () => {
    const errors = lintOpening([
      ...SPINE_EVENTS,
      seeded({ id: "seeded-dormant", act: 0, minDay: 9, when: undefined }),
    ]);
    expect(errors).toContain("act-0 event can never fire: seeded-dormant");
  });
});

describe("prose marks", () => {
  it("pairs every marker inside its paragraph", () => {
    const errors = REGISTRY.flatMap((event) => markErrors(event.id, event.body));
    expect(errors).toEqual([]);
  });

  it("never glues a thought to a connector", () => {
    const glued = REGISTRY.filter((event) =>
      /(and|but|or|so|yet|because) \*[^*\s]/.test(event.body),
    );
    expect(glued.map((event) => event.id)).toEqual([]);
  });

  it("catches a stray marker", () => {
    expect(markErrors("stray", "5 * 3 beds")).toEqual([`stray: unpaired marker in "5 * 3 beds"`]);
    expect(markErrors("paired", "*a thought* and **more**")).toEqual([]);
  });
});
