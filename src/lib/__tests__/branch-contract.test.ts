import { describe, expect, it } from "vitest";
import { BRANCHES, branchFor } from "@/data/threads";
import type { BranchDef } from "@/lib/threads";
import type { EventDef } from "@/sim/events";
import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { STORIES } from "@/sim/stories";
import type { DirectiveId } from "@/sim/types";

type FollowUp = BranchDef["followUps"][number];

const REGISTRY: EventDef[] = [...SPINE_EVENTS, ...MIRROR_EVENTS, ...AMBIENT_EVENTS];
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
