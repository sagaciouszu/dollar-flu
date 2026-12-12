import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { endReasonFor, runStats, statsToCsv } from "@/lib/verdict";
import { emptyEpi } from "@/sim/aggregate";
import { History } from "@/sim/history";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { PatchEpi, Snapshot } from "@/sim/types";

const TREE = buildPatchTree(POPULATION_ROWS, PATCH_META);

function epi(partial: Partial<PatchEpi> = {}): PatchEpi {
  return { ...emptyEpi(), s: 1000, ...partial };
}

function snapshot(
  day: number,
  world: PatchEpi,
  levels: { us?: PatchEpi; nyc?: PatchEpi } = {},
): Snapshot {
  const aggregates = new Map<string, PatchEpi>([["WORLD", world]]);
  if (levels.us) aggregates.set("US", levels.us);
  if (levels.nyc) aggregates.set("US-NY-NYC", levels.nyc);
  return { day, patches: new Map(), aggregates };
}

it("ends at the horizon", () => {
  expect(
    endReasonFor({
      day: 720,
      horizon: 720,
      active: 10,
      zeroActiveSince: null,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("horizon");
});
it("offers contained after 14 zero days", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 0,
      zeroActiveSince: 86,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("contained");
});
it("offers protected above the coverage threshold", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 5,
      zeroActiveSince: null,
      immuneFraction: 0.75,
      protectedThreshold: 0.7,
      collapsed: false,
    }),
  ).toBe("protected");
});
it("prefers collapse", () => {
  expect(
    endReasonFor({
      day: 100,
      horizon: 720,
      active: 5,
      zeroActiveSince: null,
      immuneFraction: 0,
      protectedThreshold: 0.7,
      collapsed: true,
    }),
  ).toBe("collapsed");
});
it("writes a csv header and one row per level", () => {
  const csv = statsToCsv({
    days: 10,
    peakActive: 100,
    peakHospital: 20,
    totalDeaths: 5,
    daysByCondition: { stable: 10, strained: 0, critical: 0, imminent: 0, collapsed: 0 },
    directives: 2,
    strainPeak: 3,
    vaccineCoverage: 0.1,
    levels: [{ level: 2, deaths: 5, peakActive: 100 }],
  });
  expect(csv.split("\n")[0]).toBe("metric,value");
  expect(csv).toContain("level_2_deaths,5");
});

describe("endReasonFor edges", () => {
  it("returns null before the horizon when no end applies", () => {
    expect(
      endReasonFor({
        day: 100,
        horizon: 720,
        active: 5,
        zeroActiveSince: null,
        immuneFraction: 0,
        protectedThreshold: 0.7,
        collapsed: false,
      }),
    ).toBeNull();
  });
  it("does not offer contained before fourteen zero days", () => {
    expect(
      endReasonFor({
        day: 99,
        horizon: 720,
        active: 0,
        zeroActiveSince: 86,
        immuneFraction: 0,
        protectedThreshold: 0.7,
        collapsed: false,
      }),
    ).toBeNull();
  });
  it("keeps contained above the horizon once it is earned", () => {
    expect(
      endReasonFor({
        day: 720,
        horizon: 720,
        active: 0,
        zeroActiveSince: 700,
        immuneFraction: 0,
        protectedThreshold: 0.7,
        collapsed: false,
      }),
    ).toBe("contained");
  });
  it("keeps protected above contained", () => {
    expect(
      endReasonFor({
        day: 100,
        horizon: 720,
        active: 0,
        zeroActiveSince: 0,
        immuneFraction: 0.9,
        protectedThreshold: 0.7,
        collapsed: false,
      }),
    ).toBe("protected");
  });
});

describe("runStats", () => {
  it("reads peaks, the final toll and per-level figures from history", () => {
    const history = new History(TREE.leaves, 10);
    history.record(
      0,
      snapshot(0, epi({ i: [10, 0, 0], h: 2, r: 100, d: 3 }), {
        us: epi({ d: 2 }),
        nyc: epi({ d: 1 }),
      }),
    );
    history.record(
      1,
      snapshot(1, epi({ i: [5, 0, 0], h: 8, r: 200, d: 7 }), {
        us: epi({ i: [4, 0, 0], h: 5, d: 5 }),
        nyc: epi({ i: [2, 0, 0], h: 3, d: 4 }),
      }),
    );
    const stats = runStats({
      history,
      tree: TREE,
      directives: [{ directiveId: "mask-up", day: 1, label: "Mask up" }],
      events: [],
      config: PRESETS.canon,
    });
    expect(stats.days).toBe(1);
    expect(stats.peakActive).toBe(13);
    expect(stats.peakHospital).toBe(8);
    expect(stats.totalDeaths).toBe(7);
    expect(stats.directives).toBe(1);
    expect(stats.vaccineCoverage).toBeCloseTo(200 / 1220, 6);
    expect(stats.levels).toEqual([
      { level: 0, deaths: 7, peakActive: 13 },
      { level: 1, deaths: 5, peakActive: 9 },
      { level: 2, deaths: 4, peakActive: 5 },
    ]);
  });

  it("counts elapsed days at each condition from the stored curve", () => {
    const history = new History(TREE.leaves, 10);
    history.record(0, snapshot(0, epi()));
    history.record(1, snapshot(1, epi()));
    const stats = runStats({
      history,
      tree: TREE,
      directives: [],
      events: [],
      config: {
        ...PRESETS.extrapolated,
        trust: 1,
        trustGovernment: 1,
        trustPublicHealth: 1,
      },
    });
    expect(stats.daysByCondition.stable).toBe(1);
    expect(Object.values(stats.daysByCondition).reduce((sum, n) => sum + n, 0)).toBe(stats.days);
  });

  it("counts the directives on the run log", () => {
    const history = new History(TREE.leaves, 10);
    history.record(0, snapshot(0, epi()));
    const stats = runStats({
      history,
      tree: TREE,
      directives: [
        { directiveId: "mask-up", day: 1, label: "Mask up" },
        { directiveId: "surge-beds", day: 2, label: "Surge beds" },
      ],
      events: [
        { id: "e1", day: 1, level: 2, title: "T", body: "B", severity: "info" },
        { id: "e2", day: 2, level: 2, title: "T", body: "B", severity: "warning" },
      ],
      config: PRESETS.canon,
    });
    expect(stats.directives).toBe(2);
  });
});

describe("statsToCsv", () => {
  it("writes every flat statistic and each condition bucket", () => {
    const csv = statsToCsv({
      days: 10,
      peakActive: 100,
      peakHospital: 20,
      totalDeaths: 5,
      daysByCondition: { stable: 6, strained: 2, critical: 1, imminent: 1, collapsed: 0 },
      directives: 2,
      strainPeak: 3,
      vaccineCoverage: 0.1,
      levels: [
        { level: 0, deaths: 5, peakActive: 100 },
        { level: 2, deaths: 1, peakActive: 40 },
      ],
    });
    expect(csv).toContain("days,10");
    expect(csv).toContain("peak_active,100");
    expect(csv).toContain("peak_hospital,20");
    expect(csv).toContain("total_deaths,5");
    expect(csv).toContain("directives,2");
    expect(csv).toContain("strain_peak,3");
    expect(csv).toContain("vaccine_coverage,0.1");
    expect(csv).toContain("days_stable,6");
    expect(csv).toContain("days_collapsed,0");
    expect(csv).toContain("level_0_peak_active,100");
    expect(csv).toContain("level_2_deaths,1");
  });
});
