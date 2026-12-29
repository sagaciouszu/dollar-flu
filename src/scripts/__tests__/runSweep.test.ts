/** RunSweep test suite */
import { describe, it, expect, vi } from "vitest";
import { RunSweep, RunResult } from "@/scripts/runSweep";
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";
import { kpis } from "@/lib/series";
import type { RunConfig } from "@/sim/types";

// Mock createSandboxStore to avoid complex simulation
vi.mock("@/store/sandbox", () => ({
  createSandboxStore: (options: { seed?: () => number } = {}) => {
    const seedValue = typeof options.seed === "function" ? options.seed() : 42;
    const state = {
      day: 0,
      config: { seed: seedValue, params: { capacityPer100k: 250 } },
      history: {
        at: (day: number) => ({
          aggregates: new Map([
            ["WORLD", {
              s: 1000,
              h: 0,
              r: 0,
              d: 10,
              e: [20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
              i: [100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
              capacity: 100,
            }],
          ]),
          patches: new Map(),
        }),
      },
      events: [],
      directives: [],
      heldEvents: new Set(),
      arrivalQueue: [],
      runEnd: null,
      engine: {
        runTo: (day: number) => {
          state.day = day;
        },
      },
      stepOnce: () => {
        state.day++;
      },
      advanceDays: (days: number) => {
        state.day += days;
      },
      issueDirective: (id: string, options: any) => {
        state.events.push({ id, actions: [id], day: state.day });
        return true;
      },
      start: (config: RunConfig) => {
        state.config = { ...state.config, ...config };
      },
      getState: () => state,
    };
    return { getState: () => state };
  },
}));

// Mock kpis - return peakLoad of 0.2 regardless of inputs
vi.mock("@/lib/series", () => ({
  kpis: (snapshot: any, id: string, params: any) => {
    const active = 120; // 20 (e) + 100 (i) = 120
    const deaths = 10;
    return {
      active,
      deaths,
      peakLoad: 0.2, // 20% peak load
      capacity: (params.capacityPer100k * 120) / 1e5,
      rt: 2.0,
      hospitalized: 0,
      immunePct: 0,
      susceptible: 880,
      recovered: 0,
      population: 120,
    };
  },
}));

describe("RunSweep", () => {
  it("constructs with default presets", () => {
    const sweep = new RunSweep();
    expect(sweep["configs"].length).toBe(9); // 8 presets from PRESETS
    expect(sweep.seeds).toEqual([7, 42, 1234]);
    expect(sweep.days).toBe(60);
  });

  it("adds custom preset", () => {
    const sweep = new RunSweep();
    const config: RunConfig = {
      seed: 42,
      startDate: "2026-12-08",
      params: {},
      interventions: [],
      autoResponse: "standard",
      initialInfections: 100,
    };
    sweep.addPreset("test-preset", config, (cfg) => ({ params: { ...cfg.params, r0: 2.0 } }));
    expect(sweep["configs"].length).toBe(10); // 9 + 1
    expect(
      sweep["configs"].find((c) => c.name === "test-preset")?.modifier({} as RunConfig),
    ).toEqual({ params: { r0: 2.0 } });
  });

  it("adds variant modifier", () => {
    const sweep = new RunSweep();
    sweep.addVariant("test-variant", (cfg) => ({ params: { ...cfg.params, r0: 3.0 } }));
    // Variant should be applied to all presets
    for (const entry of sweep["configs"]) {
      const modified = entry.modifier({} as RunConfig);
      expect(modified.params?.r0).toBe(3.0);
    }
  });

  it("withSeeds sets seeds", () => {
    const sweep = new RunSweep();
    sweep.withSeeds([1, 2, 3]);
    expect(sweep.seeds).toEqual([1, 2, 3]);
  });

  it("withDays sets days", () => {
    const sweep = new RunSweep();
    sweep.withDays(30);
    expect(sweep.days).toBe(30);
  });

  it("withStep sets step function", () => {
    const sweep = new RunSweep();
    const stepFn = vi.fn();
    sweep.withStep(stepFn);
    expect(sweep["stepFn"]).toBe(stepFn);
  });

  it("run executes all combinations", async () => {
    const sweep = new RunSweep().withSeeds([7, 42]).withDays(10);

    const results = await sweep.run();
    // 9 presets * 2 seeds = 18 runs
    expect(results.length).toBe(18);

    for (const r of results) {
      expect(r).toBeInstanceOf(RunResult);
      expect(r.seed).toBeOneOf([7, 42]);
      expect(r.day).toBe(10);
      expect(r.metrics.endDay).toBe(10);
      expect(r.metrics.ending).toBe("RUNNING");
      expect(r.metrics.active).toBe(120); // 20 (e) + 100 (i) = 120
      expect(r.metrics.deaths).toBe(10);
      expect(r.metrics.peakLoad).toBe(0.2);
    }
  });

  it("run with step function executes day-by-day", async () => {
    const stepFn = vi.fn();
    const sweep = new RunSweep().withSeeds([7]).withDays(5).withStep(stepFn);

    const results = await sweep.run();
    // 9 presets * 1 seed * 6 days (0 through 5) = 54 calls
    expect(stepFn).toHaveBeenCalledTimes(54);
    expect(results.length).toBe(9);
  });

  it("compare formats output correctly", () => {
    const sweep = new RunSweep();
    const results = [
      new RunResult(
        {
          seed: 42,
          startDate: "2026-12-08",
          params: {},
          interventions: [],
          autoResponse: "standard",
          initialInfections: 100,
        } as RunConfig,
        7,
        "canon",
        "base",
        10,
        {
          endDay: 10,
          ending: "RUNNING",
          active: 120,
          deaths: 10,
          peakLoad: 0.2,
          trustEnd: 0.5,
          strainEnd: 0,
          unrest: 0.1,
          snapshotDay0: new Map(),
          snapshotDayEnd: new Map(),
          events: [],
          directives: 0,
          held: 0,
          queue: 0,
        },
      ),
    ];

    const output = sweep.compare(results, [
      "active",
      "deaths",
      "peakLoad",
      "trustEnd",
      "strainEnd",
      "unrest",
    ]);
    expect(output).toContain("canon");
    expect(output).toContain("7");
    expect(output).toContain("base");
    expect(output).toContain("RUNNING");
    expect(output).toContain("120.00");
    expect(output).toContain("10.00");
    expect(output).toContain("0.20"); // peakLoad is 0.2 (20%), not 20.00
    expect(output).toContain("0.50"); // trustEnd is 0.5 (50%), formatted as 0.50
    expect(output).toContain("0.00");
    expect(output).toContain("10.00");
  });

  it("checkDeterminism returns true for same seed + config", async () => {
    const sweep = new RunSweep().withSeeds([7]).withDays(10);

    const isDeterministic = await sweep.checkDeterminism("canon", 7);
    expect(isDeterministic).toBe(true);
  });
});
