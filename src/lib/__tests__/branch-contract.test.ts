import { describe, expect, it } from "vitest";
import { BRANCHES, branchFor } from "@/data/threads";
import type { BranchDef } from "@/lib/threads";
import { directiveById } from "@/sim/directives";
import type { EventDef } from "@/sim/events";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DARK_ZONE_EVENTS } from "@/sim/events/dark-zone";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import { STORIES } from "@/sim/stories";
import type { DirectiveId } from "@/sim/types";
import { PERMANENT_KINDS } from "@/store/sandbox";

type FollowUp = BranchDef["followUps"][number];

const REGISTRY: EventDef[] = [
  ...SPINE_EVENTS,
  ...MIRROR_EVENTS,
  ...AMBIENT_EVENTS,
  ...DECISION_EVENTS,
  ...DARK_ZONE_EVENTS,
];
const EVENTS: EventDef[] = [...REGISTRY, ...Object.values(STORIES).flatMap((story) => story.beats)];
const SEEDS = Array.from({ length: 64 }, (_, index) => index);

const resolvedBranches = (): BranchDef[] =>
  BRANCHES.flatMap((branch) => [
    branch,
    ...SEEDS.map((seed) => branchFor(branch.directiveId, seed) ?? branch),
  ]);

const followUpDefinitions = (): FollowUp[] =>
  resolvedBranches().flatMap((branch) => branch.followUps);

const earliestIssueDay = (): Map<DirectiveId, number> => {
  const days = new Map<DirectiveId, number>();
  for (const event of EVENTS) {
    const day = event.minDay ?? event.atDay ?? 0;
    for (const action of event.actions ?? []) {
      days.set(action, Math.min(days.get(action) ?? Number.POSITIVE_INFINITY, day));
    }
  }
  return days;
};

describe("branch contract", () => {
  it("gives every directive offered as an action a branch", () => {
    const offered = new Set<DirectiveId>();
    for (const event of EVENTS) for (const action of event.actions ?? []) offered.add(action);
    for (const followUp of followUpDefinitions())
      for (const action of followUp.actions ?? []) offered.add(action);
    const missing = [...offered].filter((directiveId) => branchFor(directiveId) === undefined);
    expect(missing).toEqual([]);
  });

  it("sets every flag a follow-up requires", () => {
    const flags = new Set(BRANCHES.map((branch) => branch.flagId));
    const missing = followUpDefinitions().flatMap((followUp) =>
      followUp.requiresFlag !== undefined && !flags.has(followUp.requiresFlag)
        ? [`${followUp.id} requires ${followUp.requiresFlag}`]
        : [],
    );
    expect(missing).toEqual([]);
  });

  it("names only existing flags in excludes", () => {
    const flags = new Set(BRANCHES.map((branch) => branch.flagId));
    const missing = followUpDefinitions().flatMap((followUp) =>
      followUp.excludesFlag !== undefined && !flags.has(followUp.excludesFlag)
        ? [`${followUp.id} excludes ${followUp.excludesFlag}`]
        : [],
    );
    expect(missing).toEqual([]);
  });

  it("keeps follow-up ids unique per branch and distinct from event ids", () => {
    const eventIds = new Set(EVENTS.map((event) => event.id));
    const collisions: string[] = [];
    for (const branch of resolvedBranches()) {
      const seen = new Set<string>();
      for (const followUp of branch.followUps) {
        if (seen.has(followUp.id))
          collisions.push(`${branch.directiveId}: duplicate follow-up ${followUp.id}`);
        seen.add(followUp.id);
        if (eventIds.has(followUp.id))
          collisions.push(
            `${branch.directiveId}: follow-up ${followUp.id} collides with an event id`,
          );
      }
    }
    expect(collisions).toEqual([]);
  });

  it("keeps two to four follow-ups in every branch", () => {
    for (const branch of BRANCHES) {
      expect(branch.followUps.length, branch.directiveId).toBeGreaterThanOrEqual(2);
      expect(branch.followUps.length, branch.directiveId).toBeLessThanOrEqual(4);
    }
  });

  it("gives every branch a gated variant and a precluded variant", () => {
    for (const branch of BRANCHES) {
      const resolved = SEEDS.flatMap(
        (seed) => branchFor(branch.directiveId, seed)?.followUps ?? [],
      );
      expect(
        resolved.some((entry) => entry.requiresFlag !== undefined),
        `${branch.directiveId} has no gated variant`,
      ).toBe(true);
      expect(
        resolved.some((entry) => entry.excludesFlag !== undefined),
        `${branch.directiveId} has no precluded variant`,
      ).toBe(true);
    }
  });

  it("dates a follow-up gated on its own flag before that flag expires", () => {
    const violations = new Set<string>();
    for (const branch of BRANCHES) {
      if (branch.duration.kind !== "days") continue;
      for (const seed of [undefined, ...SEEDS]) {
        const resolved =
          seed === undefined ? branch : (branchFor(branch.directiveId, seed) ?? branch);
        for (const followUp of resolved.followUps) {
          if (followUp.requiresFlag !== branch.flagId) continue;
          if (followUp.afterDays >= branch.duration.days)
            violations.add(
              `${branch.directiveId}:${followUp.id} is due day ${followUp.afterDays} but ${branch.flagId} lasts ${branch.duration.days}`,
            );
        }
      }
    }
    expect([...violations]).toEqual([]);
  });

  it("never requires and excludes the same flag", () => {
    const impossible = followUpDefinitions()
      .filter(
        (entry) => entry.requiresFlag !== undefined && entry.requiresFlag === entry.excludesFlag,
      )
      .map((entry) => entry.id);
    expect(impossible).toEqual([]);
  });

  it("links every follow-up archive to an entry", () => {
    const archive = new Set(ARCHIVE_ENTRIES.map((entry) => entry.id));
    const missing = followUpDefinitions().flatMap((entry) =>
      entry.archiveId !== undefined && !archive.has(entry.archiveId)
        ? [`${entry.id} -> ${entry.archiveId}`]
        : [],
    );
    expect(missing).toEqual([]);
  });

  it("gives every promised answer an owner and a deadline", () => {
    for (const entry of followUpDefinitions()) {
      if (entry.expects === undefined) continue;
      expect(entry.expects.owner.length, entry.id).toBeGreaterThan(0);
      expect(entry.expects.deadlineDays, entry.id).toBeGreaterThan(0);
    }
  });

  it("chains at least one follow-up three deep through its actions", () => {
    const byDirective = new Map(BRANCHES.map((branch) => [branch.directiveId, branch]));
    const depth = (directiveId: DirectiveId, seen: Set<DirectiveId>): number => {
      const branch = byDirective.get(directiveId);
      if (branch === undefined || seen.has(directiveId)) return 0;
      const next = new Set([...seen, directiveId]);
      let deepest = 0;
      for (const entry of branch.followUps) {
        const nested = Math.max(
          0,
          ...(entry.actions ?? []).map((action) =>
            byDirective.has(action) ? depth(action, next) : 0,
          ),
        );
        deepest = Math.max(deepest, 1 + nested);
      }
      return deepest;
    };
    const deepest = Math.max(...BRANCHES.map((branch) => depth(branch.directiveId, new Set())));
    expect(deepest).toBeGreaterThanOrEqual(3);
  });

  it("keeps the flag of an irreversible order permanent", () => {
    const temporary = BRANCHES.filter(
      (branch) =>
        PERMANENT_KINDS.has(directiveById(branch.directiveId).intervention.kind) &&
        branch.duration.kind !== "permanent",
    ).map((branch) => branch.directiveId);
    expect(temporary).toEqual([]);
  });

  it("dates every exclusion before the excluded flag can expire", () => {
    const durations = new Map(BRANCHES.map((branch) => [branch.flagId, branch.duration]));
    const violations: string[] = [];
    for (const branch of resolvedBranches()) {
      for (const followUp of branch.followUps) {
        if (followUp.excludesFlag === undefined) continue;
        const duration = durations.get(followUp.excludesFlag);
        if (duration?.kind !== "days") continue;
        if (followUp.afterDays > duration.days)
          violations.push(
            `${branch.directiveId}:${followUp.id} is due day ${followUp.afterDays} but excludes ${followUp.excludesFlag}, which lasts ${duration.days}`,
          );
      }
    }
    expect(violations).toEqual([]);
  });

  it("never gates a follow-up on a flag its branch could only set after the due day", () => {
    const days = earliestIssueDay();
    const flagBranches = new Map(BRANCHES.map((branch) => [branch.flagId, branch]));
    const violations: string[] = [];
    for (const branch of resolvedBranches()) {
      const issued = days.get(branch.directiveId) ?? 0;
      for (const followUp of branch.followUps) {
        if (followUp.requiresFlag === undefined) continue;
        const flagBranch = flagBranches.get(followUp.requiresFlag);
        if (flagBranch === undefined) continue;
        const flagIssued = days.get(flagBranch.directiveId) ?? 0;
        if (flagIssued > issued + followUp.afterDays)
          violations.push(
            `${branch.directiveId}:${followUp.id} is due day ${issued + followUp.afterDays} but requires ${followUp.requiresFlag} first available day ${flagIssued}`,
          );
      }
    }
    expect(violations).toEqual([]);
  });
});
