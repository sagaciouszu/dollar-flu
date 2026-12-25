import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";
import { nextHorizon } from "@/lib/horizon";

const base = {
  hospitalLoad: 0.3,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal" as const,
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.3,
};
const stable = conditionOf(base);
const imminent = conditionOf({
  ...base,
  hospitalLoad: 1.2,
  loadYesterday: 1.1,
  deaths: 10,
  deathsYesterday: 8,
});

describe("nextHorizon", () => {
  it("is null with nothing ahead", () => {
    expect(
      nextHorizon({
        day: 10,
        interventions: [],
        scheduled: [],
        condition: stable,
        activeFlags: new Set(),
      }),
    ).toBeNull();
  });
  it("picks the soonest of failure, measure expiry and transmission", () => {
    const item = nextHorizon({
      day: 10,
      interventions: [{ kind: "travelIntl", startDay: 0, endDay: 25, strength: 1 }],
      scheduled: [{ dueDay: 15, title: "Households under strain" }],
      condition: imminent,
      activeFlags: new Set(),
    });
    expect(item?.days).toBe(3);
    expect(item?.label).toContain("FAILURE");
  });
  it("ignores what is already past", () => {
    const item = nextHorizon({
      day: 30,
      interventions: [{ kind: "travelIntl", startDay: 0, endDay: 25, strength: 1 }],
      scheduled: [{ dueDay: 15, title: "Old" }],
      condition: stable,
      activeFlags: new Set(),
    });
    expect(item).toBeNull();
  });
  it("ignores a return whose gate is closed, without hiding the next real one", () => {
    const item = nextHorizon({
      day: 10,
      interventions: [],
      scheduled: [
        { dueDay: 12, title: "Closed", requiresFlag: "masks-mandated" },
        { dueDay: 20, title: "Open" },
      ],
      condition: stable,
      activeFlags: new Set<string>(),
    });
    expect(item).toEqual({ days: 10, label: "TRANSMISSION SCHEDULED" });
  });
  it("keeps a return whose gate still holds", () => {
    const item = nextHorizon({
      day: 10,
      interventions: [],
      scheduled: [{ dueDay: 12, title: "Held", requiresFlag: "masks-mandated" }],
      condition: stable,
      activeFlags: new Set(["masks-mandated"]),
    });
    expect(item).toEqual({ days: 2, label: "TRANSMISSION SCHEDULED" });
  });
});
