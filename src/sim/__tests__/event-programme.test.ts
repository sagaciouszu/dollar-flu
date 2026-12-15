import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { BRANCHES, branchFor } from "@/data/threads";
import { dueTransmissions, EMPTY_THREADS, recordChoice } from "@/lib/threads";
import { emptyEpi } from "@/sim/aggregate";
import {
  ACT_LABELS,
  DEFAULT_EVENTS,
  type EventContext,
  type EventMemory,
  evaluateEvents,
} from "@/sim/events";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { HORIZON_DAYS } from "@/sim/interventions";
import { archiveById } from "@/sim/model/archive";
import { buildPatchTree } from "@/sim/tree";
import type { ActId } from "@/sim/types";

const ACT_IDS: ActId[] = [0, 1, 2, 3, 4, 5];
const VOICES = ["isac", "analyst", "human"];

const sentences = (body: string): number =>
  body.split(/[.!?]+/).filter((part) => part.trim().length > 0).length;
const words = (body: string): number => body.split(/\s+/).filter(Boolean).length;
const clipped = (body: string): boolean => sentences(body) <= 2 && words(body) <= 20;

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const memory = (): EventMemory => ({ fired: new Set(), lastDay: new Map(), counts: new Map() });
const context = (day: number): EventContext => ({
  day,
  tree,
  aggregate: () => emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(),
});

describe("event programme metadata", () => {
  it("assigns every event to an act", () => {
    for (const event of DEFAULT_EVENTS) expect(event.act, event.id).toBeDefined();
  });

  it("labels every act and uses a distinct label for each", () => {
    for (const id of ACT_IDS) expect(ACT_LABELS[id], String(id)).toBeTruthy();
    expect(new Set(Object.values(ACT_LABELS)).size).toBe(ACT_IDS.length);
  });

  it("sets a known voice on every event", () => {
    for (const event of DEFAULT_EVENTS) expect(VOICES, event.id).toContain(event.voice);
  });

  it("keeps ISAC broadcasts clipped", () => {
    for (const event of DEFAULT_EVENTS.filter((entry) => entry.voice === "isac")) {
      expect(sentences(event.body), event.id).toBeLessThanOrEqual(2);
      expect(words(event.body), event.id).toBeLessThanOrEqual(20);
    }
  });

  it("names a source for every body longer than an ISAC broadcast", () => {
    for (const event of DEFAULT_EVENTS) {
      if (clipped(event.body)) continue;
      expect(event.attribution, event.id).toBeDefined();
      expect(event.attribution?.trim().length, event.id).toBeGreaterThan(0);
    }
  });

  it("gives only the urgent decisions a response window", () => {
    const withDeadline = DECISION_EVENTS.filter((event) => event.deadlineDays !== undefined);
    expect(withDeadline.length).toBeGreaterThan(0);
    expect(withDeadline.length).toBeLessThan(DECISION_EVENTS.length / 2);
    for (const event of withDeadline) {
      expect(event.deadlineDays, event.id).toBeGreaterThan(0);
      expect(event.actions?.length ?? 0, event.id).toBeGreaterThan(0);
    }
    const byId = new Map(DECISION_EVENTS.map((event) => [event.id, event]));
    expect(byId.get("cordon-line")?.deadlineDays).toBe(2);
    expect(byId.get("morgue-cold")?.deadlineDays).toBe(2);
    expect(byId.get("next-vial")?.deadlineDays).toBe(3);
  });

  it("carries act, voice and attribution onto the record", () => {
    const def = DEFAULT_EVENTS.find((entry) => entry.id === "intro-briefing");
    expect(def).toBeDefined();
    const record = evaluateEvents([def!], context(0), memory()).find(
      (entry) => entry.id === "intro-briefing",
    );
    expect(record?.act).toBe(0);
    expect(record?.voice).toBe(def?.voice);
    expect(record?.attribution).toBe(def?.attribution);
  });
});

describe("event archive links", () => {
  it("resolves every event archive id through archiveById", () => {
    for (const event of DEFAULT_EVENTS) {
      if (!event.archiveId) continue;
      expect(archiveById(event.archiveId), event.id).toBeDefined();
    }
  });

  it("back-links every event archive id in the entry's unlocks", () => {
    for (const event of DEFAULT_EVENTS) {
      if (!event.archiveId) continue;
      const entry = archiveById(event.archiveId);
      expect(entry?.unlocks.eventIds ?? [], event.id).toContain(event.id);
    }
  });
});

describe("story act mapping", () => {
  const daysFor = (act: ActId): number[] =>
    SPINE_EVENTS.filter((event) => event.act === act).map((event) => event.minDay ?? 0);
  const median = (values: number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  };

  it("gives every act spine content inside the year", () => {
    for (const act of ACT_IDS) expect(daysFor(act).length, String(act)).toBeGreaterThan(0);
    for (const event of SPINE_EVENTS)
      expect(event.minDay ?? 0, event.id).toBeLessThan(HORIZON_DAYS);
  });

  it("keeps the acts in order across the year", () => {
    const medians = ACT_IDS.map((act) => median(daysFor(act)));
    for (let index = 1; index < medians.length; index += 1)
      expect(medians[index], String(index)).toBeGreaterThanOrEqual(medians[index - 1]);
  });
});

describe("branch follow-ups", () => {
  it("gives every branch follow-up a consequence", () => {
    for (const branch of BRANCHES)
      for (const follow of branch.followUps)
        expect(
          Boolean(follow.actions?.length || follow.archiveId),
          `${branch.flagId}:${follow.id}`,
        ).toBe(true);
  });

  it("keeps at least two follow-ups per branch", () => {
    for (const branch of BRANCHES)
      expect(branch.followUps.length, branch.flagId).toBeGreaterThanOrEqual(2);
  });

  it("keeps every seed-selected variant consequential", () => {
    for (let seed = 0; seed < 8; seed += 1) {
      for (const directiveId of ["close-schools", "order-lockdown"] as const) {
        const branch = branchFor(directiveId, seed);
        expect(branch).toBeDefined();
        for (const follow of branch?.followUps ?? [])
          expect(Boolean(follow.actions?.length || follow.archiveId), follow.id).toBe(true);
      }
    }
  });

  it("spreads variant families across seeds so runs diverge", () => {
    const schools = new Set<string>();
    const lockdown = new Set<string>();
    for (let seed = 0; seed < 16; seed += 1) {
      for (const follow of branchFor("close-schools", seed)?.followUps ?? [])
        schools.add(follow.id);
      for (const follow of branchFor("order-lockdown", seed)?.followUps ?? [])
        lockdown.add(follow.id);
    }
    expect(schools.has("schools-reopening-early")).toBe(true);
    expect(schools.has("schools-reopening-late")).toBe(true);
    expect(lockdown.has("lockdown-protest")).toBe(true);
    expect(lockdown.has("lockdown-compliance")).toBe(true);
  });

  it("chains a flag-gated follow-up hundreds of days into the run", () => {
    const chained = BRANCHES.flatMap((branch) => branch.followUps).filter(
      (follow) => follow.requiresFlag !== undefined && follow.afterDays >= 150,
    );
    expect(chained.length).toBeGreaterThan(0);
  });

  it("delivers the long-tail follow-up only while its flag is active", () => {
    const branch = BRANCHES.find((entry) => entry.directiveId === "order-lockdown");
    expect(branch).toBeDefined();
    const long = branch?.followUps.find((follow) => follow.afterDays >= 150);
    expect(long).toBeDefined();
    const base = {
      flagId: branch!.flagId,
      label: branch!.label,
      day: 1,
      sourceEventId: "order-lockdown",
      followUps: branch!.followUps,
    };
    const expired = recordChoice(EMPTY_THREADS, {
      ...base,
      duration: { kind: "days", days: 100 },
    });
    expect(dueTransmissions(expired, 1 + long!.afterDays).map((entry) => entry.id)).not.toContain(
      long!.id,
    );
    const standing = recordChoice(EMPTY_THREADS, { ...base, duration: branch!.duration });
    expect(dueTransmissions(standing, 1 + long!.afterDays).map((entry) => entry.id)).toContain(
      long!.id,
    );
  });
});
