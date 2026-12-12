import { describe, expect, it } from "vitest";
import { forecastNextDay } from "@/lib/forecast";
import { PRESETS } from "@/sim/presets";

const snapshotOf = (h: number) => ({
  day: 1,
  patches: new Map(),
  aggregates: new Map([["WORLD", { s: 1000, e: [0, 0, 0], i: [10, 0, 0], h, r: 0, d: 0 }]]),
});

describe("forecastNextDay", () => {
  it("forecasts capacity with a range when load is rising", () => {
    const items = forecastNextDay({
      day: 1,
      config: PRESETS.canon,
      snapshot: snapshotOf(260),
      previous: snapshotOf(250),
      pending: [],
    });
    const capacity = items.find((i) => i.kind === "capacity");
    expect(capacity?.severity).toBe("danger");
    expect(capacity?.range).toBeDefined();
  });
  it("lists a measure that expires tomorrow", () => {
    const config = {
      ...PRESETS.canon,
      interventions: [{ kind: "travelIntl" as const, startDay: 0, endDay: 2, strength: 1 }],
    };
    const items = forecastNextDay({
      day: 1,
      config,
      snapshot: snapshotOf(10),
      previous: null,
      pending: [],
    });
    expect(items.some((i) => i.kind === "measure" && i.label.includes("TRAVEL"))).toBe(true);
  });
  it("lists a thread transmission due tomorrow", () => {
    const items = forecastNextDay({
      day: 1,
      config: PRESETS.canon,
      snapshot: snapshotOf(10),
      previous: null,
      pending: [{ id: "t1", dueDay: 2, title: "Households under strain" }],
    });
    expect(items.find((i) => i.kind === "thread")?.label).toContain("Households");
  });
});

const snapshotOfWith = (overrides: { h?: number; d?: number; usDeaths?: number }) => ({
  day: 1,
  patches: new Map(),
  aggregates: new Map([
    [
      "WORLD",
      { s: 1000, e: [0, 0, 0], i: [10, 0, 0], h: overrides.h ?? 10, r: 0, d: overrides.d ?? 0 },
    ],
    [
      "US",
      {
        s: 1000,
        e: [0, 0, 0],
        i: [10, 0, 0],
        h: overrides.h ?? 10,
        r: 0,
        d: overrides.usDeaths ?? 0,
      },
    ],
  ]),
});

it("projects deaths from a positive WORLD delta", () => {
  const items = forecastNextDay({
    day: 1,
    config: PRESETS.canon,
    snapshot: snapshotOfWith({ d: 110 }),
    previous: snapshotOfWith({ d: 100 }),
    pending: [],
  });
  const deaths = items.find((i) => i.kind === "deaths");
  expect(deaths?.value).toBe("120");
  expect(deaths?.range).toEqual([110, 130]);
});

it("lists an active bank run", () => {
  const config = { ...PRESETS.canon, trust: 0.2, strain: 80 };
  const items = forecastNextDay({
    day: 1,
    config,
    snapshot: snapshotOfWith({ usDeaths: 1_000_000 }),
    previous: null,
    pending: [],
  });
  const cash = items.find((i) => i.kind === "cash");
  expect(cash?.id).toBe("cash:run");
  expect(cash?.severity).toBe("danger");
});

it("orders capacity before deaths, measures and threads", () => {
  const config = {
    ...PRESETS.canon,
    interventions: [{ kind: "travelIntl" as const, startDay: 0, endDay: 2, strength: 1 }],
  };
  const items = forecastNextDay({
    day: 1,
    config,
    snapshot: snapshotOfWith({ h: 260, d: 110 }),
    previous: snapshotOfWith({ h: 250, d: 100 }),
    pending: [{ id: "t1", dueDay: 2, title: "Households under strain" }],
  });
  expect(items.map((i) => i.kind)).toEqual(["capacity", "deaths", "measure", "thread"]);
});
