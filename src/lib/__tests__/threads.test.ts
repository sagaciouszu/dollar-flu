import { describe, expect, it } from "vitest";
import { BRANCHES, branchFor } from "@/data/threads";
import {
  activeFlags,
  deliverDue,
  deliveredEvent,
  dueTransmissions,
  EMPTY_THREADS,
  hasFlag,
  pickVariant,
  recordChoice,
} from "@/lib/threads";

it("schedules a branch follow-up deterministically", () => {
  const branch = branchFor("close-schools");
  expect(branch).toBeDefined();
  const state = recordChoice(EMPTY_THREADS, {
    flagId: branch!.flagId,
    label: branch!.label,
    day: 10,
    duration: branch!.duration,
    sourceEventId: "evt-1",
    followUps: branch!.followUps,
  });
  const due = dueTransmissions(state, 10 + branch!.followUps[0].afterDays);
  expect(due).toHaveLength(1);
  expect(dueTransmissions(state, 11)).toHaveLength(0);
});

it("expires temporary flags and keeps permanent ones", () => {
  const temp = recordChoice(EMPTY_THREADS, {
    flagId: "masks",
    label: "Masks",
    day: 1,
    duration: { kind: "days", days: 5 },
    sourceEventId: "e",
  });
  expect(hasFlag(temp, 5, "masks")).toBe(true);
  expect(hasFlag(temp, 7, "masks")).toBe(false);
  const perm = recordChoice(EMPTY_THREADS, {
    flagId: "martial-law",
    label: "Martial law",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e",
  });
  expect(hasFlag(perm, 700, "martial-law")).toBe(true);
  expect(activeFlags(perm, 700)).toHaveLength(1);
});

it("picks the same variant for one seed and different variants across seeds", () => {
  const variants = ["a", "b", "c"];
  expect(pickVariant(7, "schools", variants)).toBe(pickVariant(7, "schools", variants));
  expect(
    new Set([1, 2, 3, 4, 5].map((seed) => pickVariant(seed, "schools", variants))).size,
  ).toBeGreaterThan(1);
});

it("honours requiresFlag and excludesFlag when a transmission comes due", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "days", days: 30 },
    sourceEventId: "e",
    followUps: [
      {
        id: "f1",
        dueDay: 5,
        title: "A",
        body: "",
        severity: "warning",
        level: 2,
        requiresFlag: "missing",
      },
      { id: "f2", dueDay: 6, title: "B", body: "", severity: "warning", level: 2 },
    ],
  });
  expect(dueTransmissions(state, 5)).toHaveLength(0);
  expect(dueTransmissions(state, 6)).toHaveLength(1);
});

it("resolves a precluded transmission instead of leaving it pending", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "lockdown",
    label: "Lockdown ordered",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e",
    followUps: [
      {
        id: "excluded",
        dueDay: 5,
        title: "A",
        body: "",
        severity: "warning",
        level: 2,
        excludesFlag: "lockdown",
      },
    ],
  });
  const result = deliverDue(state, 5);
  expect(result.delivered).toHaveLength(0);
  expect(result.state.scheduled).toHaveLength(0);
  expect(result.state.precluded).toEqual(["excluded"]);
});

it("delivers an excluded variant once the excluding flag has lapsed", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "masks",
    label: "Masks mandated",
    day: 1,
    duration: { kind: "days", days: 5 },
    sourceEventId: "e",
    followUps: [
      {
        id: "after-lapse",
        dueDay: 8,
        title: "A",
        body: "",
        severity: "info",
        level: 2,
        excludesFlag: "masks",
      },
    ],
  });
  const result = deliverDue(state, 8);
  expect(result.delivered.map((entry) => entry.transmission.id)).toEqual(["after-lapse"]);
  expect(result.state.precluded).toEqual([]);
});

it("names the choice that caused a delivered follow-up", () => {
  const branch = branchFor("close-schools");
  expect(branch).toBeDefined();
  const state = recordChoice(EMPTY_THREADS, {
    flagId: branch!.flagId,
    label: branch!.label,
    day: 10,
    duration: branch!.duration,
    sourceEventId: "e",
    followUps: branch!.followUps,
  });
  const followUp = branch!.followUps[0]!;
  const day = 10 + followUp.afterDays;
  const result = deliverDue(state, day);
  const delivered = result.delivered.find((entry) => entry.transmission.id === followUp.id);
  expect(delivered).toBeDefined();
  const event = deliveredEvent(delivered!, day);
  expect(event.attribution).toContain(branch!.label);
});

it("replaces an existing flag instead of duplicating it", () => {
  const first = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "days", days: 5 },
    sourceEventId: "e",
  });
  const second = recordChoice(first, {
    flagId: "schools",
    label: "Schools closed again",
    day: 3,
    duration: { kind: "days", days: 5 },
    sourceEventId: "e2",
  });
  expect(second.flags).toHaveLength(1);
  expect(second.flags[0]?.label).toBe("Schools closed again");
  expect(second.flags[0]?.expiresDay).toBe(8);
});

it("returns the due transmissions in id order", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e",
    followUps: [
      { id: "b", dueDay: 4, title: "B", body: "", severity: "info", level: 2 },
      { id: "a", dueDay: 4, title: "A", body: "", severity: "info", level: 2 },
    ],
  });
  expect(dueTransmissions(state, 4).map((entry) => entry.id)).toEqual(["a", "b"]);
});

describe("BRANCHES", () => {
  it("ships the five command branches with follow-ups", () => {
    const ids = BRANCHES.map((branch) => branch.directiveId);
    expect(ids).toEqual(
      expect.arrayContaining([
        "close-schools",
        "order-lockdown",
        "mask-up",
        "bank-holiday",
        "quarantine-arrivals",
      ]),
    );
    for (const branch of BRANCHES) {
      expect(branch.flagId.length).toBeGreaterThan(0);
      expect(branch.followUps.length).toBeGreaterThan(0);
      for (const followUp of branch.followUps) expect(followUp.afterDays).toBeGreaterThan(0);
    }
  });

  it("keeps only the lockdown branch permanent", () => {
    for (const branch of BRANCHES) {
      const permanent = branch.duration.kind === "permanent";
      expect(permanent).toBe(branch.directiveId === "order-lockdown");
    }
  });

  it("resolves optional families from the run seed", () => {
    const bodies = new Set(
      [1, 2, 3, 4, 5].map((seed) => branchFor("close-schools", seed)?.followUps[2]?.body),
    );
    expect(bodies.size).toBeGreaterThan(1);
    expect(branchFor("close-schools", 7)).toEqual(branchFor("close-schools", 7));
  });
});
