import { describe, expect, it } from "vitest";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import {
  directiveLedger,
  endReasonFor,
  immuneShareOf,
  nextRunSuggestion,
  rankForScore,
  runRanking,
  runStats,
  statsToCsv,
  whoPaid,
} from "@/lib/verdict";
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
      day: 365,
      horizon: 365,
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
      horizon: 365,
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
      horizon: 365,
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
      horizon: 365,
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
    finalStrain: 3,
    immuneShare: 0.1,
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
        horizon: 365,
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
        horizon: 365,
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
        horizon: 365,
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
        horizon: 365,
        active: 0,
        zeroActiveSince: 0,
        immuneFraction: 0.9,
        protectedThreshold: 0.7,
        collapsed: false,
      }),
    ).toBe("protected");
  });
});

describe("immuneShareOf", () => {
  it("counts recovered over the living, so the toll does not cap the protected ending", () => {
    const wave: PatchEpi = { ...emptyEpi(), s: 0, r: 15, d: 85 };
    expect(immuneShareOf(wave)).toBeCloseTo(1, 10);
    const halfway: PatchEpi = { ...emptyEpi(), s: 50, r: 30, d: 20 };
    expect(immuneShareOf(halfway)).toBeCloseTo(30 / 80, 10);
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
    expect(stats.immuneShare).toBeCloseTo(200 / 1213, 6);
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

describe("runRanking", () => {
  const clean = {
    days: 100,
    peakActive: 0,
    peakHospital: 0,
    totalDeaths: 0,
    daysByCondition: { stable: 100, strained: 0, critical: 0, imminent: 0, collapsed: 0 },
    directives: 0,
    finalStrain: 0,
    immuneShare: 1,
    levels: [],
  };
  const config = { ...PRESETS.canon, trust: 1, trustGovernment: 1, trustPublicHealth: 1 };

  it("ranks a clean run S and a failed run D", () => {
    const best = runRanking({ stats: clean, config, population: 1_000_000 });
    expect(best.score).toBe(100);
    expect(best.rank).toBe("S");

    const failed = runRanking({
      stats: {
        ...clean,
        peakActive: 50_000,
        peakHospital: 1_000_000,
        totalDeaths: 20_000,
      },
      config: { ...config, trustGovernment: 0 },
      population: 1_000_000,
    });
    expect(failed.rank).toBe("D");
    expect(failed.score).toBe(0);
  });

  it("bands the mean score", () => {
    expect(rankForScore(85)).toBe("S");
    expect(rankForScore(84)).toBe("A");
    expect(rankForScore(70)).toBe("A");
    expect(rankForScore(69)).toBe("B");
    expect(rankForScore(55)).toBe("B");
    expect(rankForScore(54)).toBe("C");
    expect(rankForScore(40)).toBe("C");
    expect(rankForScore(39)).toBe("D");
  });

  it("names the weakest dimension and coaches the next run from it", () => {
    const ranking = runRanking({
      stats: clean,
      config: { ...config, trustGovernment: 0, trustPublicHealth: 0 },
      population: 1_000_000,
    });
    expect(ranking.weakest.id).toBe("legitimacy");
    expect(ranking.dimensions.find((entry) => entry.id === "legitimacy")?.score).toBe(0);
    expect(nextRunSuggestion(ranking)).toMatch(/consent|trust|confidence/i);
  });
});

describe("directiveLedger", () => {
  it("writes a row per order with day, target, cost and the week's outcome", () => {
    const history = new History(TREE.leaves, 20);
    history.record(0, snapshot(0, epi({ i: [100, 0, 0] })));
    history.record(1, snapshot(1, epi({ i: [200, 0, 0] })));
    history.record(8, snapshot(8, epi({ i: [50, 0, 0] })));
    const rows = directiveLedger({
      history,
      tree: TREE,
      directives: [
        {
          directiveId: "mask-up",
          day: 1,
          label: "Mandate masks",
          patch: "US-NY-NYC-MN",
          trustTarget: "government",
        },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].day).toBe(1);
    expect(rows[0].label).toBe("Mandate masks");
    expect(rows[0].target).toBe(TREE.nodes.get("US-NY-NYC-MN")?.name);
    expect(rows[0].cost).toMatch(/TRUST -0\.\d{2} \/\/ GOVERNMENT/);
    expect(rows[0].outcome).toBe("ACTIVE -75% BY D8");
  });

  it("names an agency-wide order and falls back to the last frame", () => {
    const history = new History(TREE.leaves, 20);
    history.record(0, snapshot(0, epi({ i: [10, 0, 0] })));
    history.record(2, snapshot(2, epi({ i: [20, 0, 0] })));
    const rows = directiveLedger({
      history,
      tree: TREE,
      directives: [{ directiveId: "surge-beds", day: 0, label: "Surge hospital beds" }],
    });
    expect(rows[0].target).toBe("AGENCY-WIDE");
    expect(rows[0].outcome).toBe("ACTIVE +100% BY D2");
  });
});

describe("whoPaid", () => {
  it("names the places that paid and the transmissions that carried the cost", () => {
    const history = new History(TREE.leaves, 10);
    history.record(0, {
      day: 0,
      patches: new Map([
        ["US-NY-NYC-MN", epi({ d: 40 })],
        ["US-NY-NYC-BK", epi({ d: 10 })],
      ]),
      aggregates: new Map([["WORLD", epi({ d: 50 })]]),
    });
    const paid = whoPaid({
      history,
      tree: TREE,
      events: [
        {
          id: "e",
          day: 0,
          level: 2,
          patch: "US-NY-NYC-MN",
          title: "Ward closed",
          body: "",
          severity: "danger",
        },
      ],
    });
    expect(paid.totalDeaths).toBe(50);
    expect(paid.places[0]).toMatchObject({ id: "US-NY-NYC-MN", deaths: 40 });
    expect(paid.events[0]).toMatchObject({ day: 0, title: "Ward closed" });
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
      finalStrain: 3,
      immuneShare: 0.1,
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
    expect(csv).toContain("final_strain,3");
    expect(csv).toContain("immune_share,0.1");
    expect(csv).toContain("days_stable,6");
    expect(csv).toContain("days_collapsed,0");
    expect(csv).toContain("level_0_peak_active,100");
    expect(csv).toContain("level_2_deaths,1");
  });
});
