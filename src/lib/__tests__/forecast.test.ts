import { describe, expect, it } from "vitest";
import { forecastNextDay } from "@/lib/forecast";
import { PRESETS } from "@/sim/presets";
import type { RunConfig } from "@/sim/types";

const snapshotOf = (h: number) => ({
  day: 1,
  patches: new Map(),
  aggregates: new Map([["WORLD", { s: 1_000_000, e: [0, 0, 0], i: [10, 0, 0], h, r: 0, d: 0 }]]),
});

const snapshotOfWith = (overrides: { h?: number; d?: number; usDeaths?: number }) => ({
  day: 1,
  patches: new Map(),
  aggregates: new Map([
    [
      "WORLD",
      {
        s: 1_000_000,
        e: [0, 0, 0],
        i: [10, 0, 0],
        h: overrides.h ?? 10,
        r: 0,
        d: overrides.d ?? 0,
      },
    ],
    [
      "US",
      {
        s: 1_000_000,
        e: [0, 0, 0],
        i: [10, 0, 0],
        h: overrides.h ?? 10,
        r: 0,
        d: overrides.usDeaths ?? 0,
      },
    ],
  ]),
});

describe("forecastNextDay", () => {
  it("forecasts capacity with a range when load is rising", () => {
    const items = forecastNextDay({
      day: 1,
      config: PRESETS.canon,
      snapshot: snapshotOf(2600),
      previous: snapshotOf(2500),
      pending: [],
    });
    const capacity = items.find((i) => i.kind === "capacity");
    expect(capacity?.severity).toBe("danger");
    expect(capacity?.range).toBeDefined();
  });
  it("forecasts an overloaded hospital even with no trend yet", () => {
    const items = forecastNextDay({
      day: 1,
      config: PRESETS.canon,
      snapshot: snapshotOf(3000),
      previous: null,
      pending: [],
    });
    expect(items.find((i) => i.kind === "capacity")?.severity).toBe("danger");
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

  it("counts finance relief only while the measure is active", () => {
    const base = { ...PRESETS.canon, trust: 0.2, strain: 80 };
    const regimeFor = (interventions: RunConfig["interventions"]) =>
      forecastNextDay({
        day: 1,
        config: { ...base, interventions },
        snapshot: snapshotOfWith({ usDeaths: 1_000_000 }),
        previous: null,
        pending: [],
      }).find((i) => i.kind === "cash")?.id;
    // Scheduled for later: no relief yet.
    expect(regimeFor([{ kind: "depositGuarantee", startDay: 5, strength: 1 }])).toBe("cash:run");
    // Already ended: no relief any more.
    expect(regimeFor([{ kind: "bankHoliday", startDay: 0, endDay: 1, strength: 1 }])).toBe(
      "cash:run",
    );
    // Active today: relief applies.
    expect(regimeFor([{ kind: "depositGuarantee", startDay: 0, strength: 1 }])).toBe(
      "cash:hoarding",
    );
  });

  it("orders capacity before deaths, measures and threads", () => {
    const config = {
      ...PRESETS.canon,
      interventions: [{ kind: "travelIntl" as const, startDay: 0, endDay: 2, strength: 1 }],
    };
    const items = forecastNextDay({
      day: 1,
      config,
      snapshot: snapshotOfWith({ h: 2600, d: 110 }),
      previous: snapshotOfWith({ h: 2500, d: 100 }),
      pending: [{ id: "t1", dueDay: 2, title: "Households under strain" }],
    });
    expect(items.map((i) => i.kind)).toEqual(["capacity", "deaths", "measure", "thread"]);
  });
});
