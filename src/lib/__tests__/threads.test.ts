import { describe, expect, it } from "vitest";
import { BRANCHES, branchFor } from "@/data/threads";
import {
  activeFlags,
  deliverDue,
  deliveredEvent,
  dueTransmissions,
  EMPTY_THREADS,
  hasFlag,
  MAX_RENEGOTIATIONS,
  pickVariant,
  precludedIds,
  RENEGOTIATION_DAYS,
  recordChoice,
  renegotiatePromise,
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
  expect([...precludedIds(result.state)]).toEqual(["excluded"]);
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
  expect(precludedIds(result.state).size).toBe(0);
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

it("delivers an overdue follow-up instead of stranding it", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "days", days: 30 },
    sourceEventId: "e",
    followUps: [
      { id: "late", dueDay: 5, title: "Late", body: "", severity: "info", level: 2 },
      { id: "future", dueDay: 12, title: "Future", body: "", severity: "info", level: 2 },
    ],
  });
  const result = deliverDue(state, 9);
  expect(result.delivered.map((entry) => entry.transmission.id)).toEqual(["late"]);
  expect(result.state.scheduled.map((entry) => entry.id)).toEqual(["future"]);
});

it("records a precluded follow-up with the choice that caused it", () => {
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
        title: "The long tail",
        body: "",
        severity: "warning",
        level: 2,
        excludesFlag: "lockdown",
      },
    ],
  });
  const result = deliverDue(state, 5);
  expect(result.state.closures).toEqual([
    {
      id: "excluded",
      title: "The long tail",
      flagId: "lockdown",
      cause: "Lockdown ordered",
      day: 5,
    },
  ]);
});

it("attributes a cross-branch exclusion to the choice that closed it", () => {
  let state = recordChoice(EMPTY_THREADS, {
    flagId: "schools-closed",
    label: "Schools closed",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e1",
    followUps: [
      {
        id: "cross-excluded",
        dueDay: 5,
        title: "The long tail",
        body: "",
        severity: "warning",
        level: 2,
        excludesFlag: "lockdown",
      },
    ],
  });
  state = recordChoice(state, {
    flagId: "lockdown",
    label: "Lockdown ordered",
    day: 2,
    duration: { kind: "permanent" },
    sourceEventId: "e2",
  });
  const result = deliverDue(state, 5);
  expect(result.state.closures).toEqual([
    {
      id: "cross-excluded",
      title: "The long tail",
      flagId: "schools-closed",
      cause: "Lockdown ordered",
      day: 5,
    },
  ]);
});

it("leaves the cause open when the closing flag was never chosen", () => {
  const state = recordChoice(EMPTY_THREADS, {
    flagId: "schools-closed",
    label: "Schools closed",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e1",
    followUps: [
      {
        id: "blocked",
        dueDay: 5,
        title: "The long tail",
        body: "",
        severity: "warning",
        level: 2,
        requiresFlag: "never-chosen",
      },
    ],
  });
  const result = deliverDue(state, 5);
  expect(result.state.closures[0]?.cause).toBeUndefined();
});

it("caps promise renegotiation", () => {
  const scheduled = recordChoice(EMPTY_THREADS, {
    flagId: "schools",
    label: "Schools closed",
    day: 1,
    duration: { kind: "permanent" },
    sourceEventId: "e",
    followUps: [
      {
        id: "promise",
        dueDay: 1,
        title: "Answer due",
        body: "",
        severity: "warning",
        level: 2,
        expects: { owner: "Department of Education", deadlineDays: 5 },
      },
    ],
  });
  let state = deliverDue(scheduled, 1).state;
  const id = state.promises[0]!.id;
  for (let attempt = 0; attempt < MAX_RENEGOTIATIONS + 2; attempt += 1) {
    state = renegotiatePromise(state, id);
  }
  expect(state.promises[0]?.renegotiations).toBe(MAX_RENEGOTIATIONS);
  expect(state.promises[0]?.deadlineDay).toBe(6 + MAX_RENEGOTIATIONS * RENEGOTIATION_DAYS);
});

describe("BRANCHES", () => {
  it("ships the four command branches with follow-ups", () => {
    const ids = BRANCHES.map((branch) => branch.directiveId);
    expect(ids).toEqual(
      expect.arrayContaining(["close-schools", "order-lockdown", "mask-up", "bank-holiday"]),
    );
    for (const branch of BRANCHES) {
      expect(branch.flagId.length).toBeGreaterThan(0);
      expect(branch.followUps.length).toBeGreaterThan(0);
      for (const followUp of branch.followUps) expect(followUp.afterDays).toBeGreaterThan(0);
    }
  });

  it("keeps the lockdown branch permanent", () => {
    expect(branchFor("order-lockdown")?.duration).toEqual({ kind: "permanent" });
  });

  it("resolves optional families from the run seed", () => {
    const bodies = new Set(
      [1, 2, 3, 4, 5].map((seed) => branchFor("close-schools", seed)?.followUps[2]?.body),
    );
    expect(bodies.size).toBeGreaterThan(1);
    expect(branchFor("close-schools", 7)).toEqual(branchFor("close-schools", 7));
  });
});
