/**
 * runSweep — unified parameter sweep infrastructure for Dollar Flu
 *
 * Provides a typed, reusable API for running the deterministic SEIR engine
 * with varying configs, seeds, and days. Replaces the ad-hoc setup in
 * scripts/*.ts with a single entry point. All sweeps inherit the same
 * snapshot collection, metrics extraction, and determinism guarantees.
 *
 * Uses existing: @/store/sandbox, @/sim/engine, @/lib/series, @/sim/presets,
 * @/sim/interventions, @/sim/types. No new dependencies added.
 */

import { kpis } from "@/lib/series";
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";
import type { RunConfig, DiseaseParams } from "@/sim/types";

/** Configuration for a sweep run */
interface SweepConfig {
  /** Name of the run (e.g. "baseline", "high-R0") */
  name: string;
  /** Function that modifies the base config */
  modifier: (cfg: RunConfig) => Partial<RunConfig>;
  /** Optional seed override (defaults to sweep seed) */
  seed?: number;
}

/** Standard metrics extracted from a run result */
interface StandardMetrics {
  endDay: number;
  ending: string;
  active: number;
  deaths: number;
  peakLoad: number;
  trustEnd: number;
  strainEnd: number;
  unrest: number;
  snapshotDay0: Map<any, any>;
  snapshotDayEnd: Map<any, any>;
  events: any[];
  directives: number;
  held: number;
  queue: number;
}

/** A single sweep run result with standard metrics */
class RunResult<CustomMetrics = Record<string, unknown>> {
  constructor(
    public readonly config: RunConfig,
    public readonly seed: number,
    public readonly preset: string,
    public readonly policy: string,
    public readonly day: number,
    public readonly metrics: StandardMetrics,
    public readonly customMetrics?: CustomMetrics,
  ) {}

  /** Returns the metric value by key */
  get(
    key: keyof Pick<
      StandardMetrics,
      "active" | "deaths" | "peakLoad" | "trustEnd" | "strainEnd" | "unrest"
    >,
  ): number {
    return this.metrics[key];
  }
}

/**
 * RunSweep manages a collection of config variants and runs them
 * against a set of seeds and days. It aggregates results and provides
 * comparison utilities.
 */
class RunSweep<CustomMetrics = Record<string, unknown>> {
  private configs: Array<{
    name: string;
    config: RunConfig;
    modifier: (cfg: RunConfig) => Partial<RunConfig>;
  }> = [];
  private seeds: number[] = [7, 42, 1234];
  private days = 60;
  private stepFn: ((store: any, day: number) => void) | null = null;
  private customMetricsExtractor?: (
    store: any,
    finalState: any,
    standardMetrics: StandardMetrics,
  ) => CustomMetrics;

  constructor() {
    for (const [name, config] of Object.entries(PRESETS)) {
      this.configs.push({ name, config, modifier: (cfg) => ({}) });
    }
  }

  /** Add a custom preset */
  addPreset(
    name: string,
    config: RunConfig,
    modifier?: (cfg: RunConfig) => Partial<RunConfig>,
  ): this {
    this.configs.push({
      name,
      config: { ...config },
      modifier: modifier || ((cfg: RunConfig) => ({})),
    });
    return this;
  }

  /** Add a variant modifier (applied to all presets) */
  addVariant(name: string, modifier: (cfg: RunConfig) => Partial<RunConfig>): this {
    for (const entry of this.configs) {
      const prevModifier = entry.modifier;
      entry.modifier = (cfg: RunConfig) => ({ ...prevModifier(cfg), ...modifier(cfg) });
    }
    return this;
  }

  /** Set seeds to sweep over */
  withSeeds(seeds: number[]): this {
    this.seeds = seeds;
    return this;
  }

  /** Set max days for each run */
  withDays(days: number): this {
    this.days = days;
    return this;
  }

  /** Set a step function to run day-by-day (for policies that issue directives dynamically) */
  withStep(stepFn: (store: any, day: number) => void): this {
    this.stepFn = stepFn;
    return this;
  }

  /** Set a custom metrics extractor (called after the run completes) */
  withCustomMetrics(
    extractor: (store: any, finalState: any, standardMetrics: StandardMetrics) => CustomMetrics,
  ): this {
    this.customMetricsExtractor = extractor;
    return this;
  }

  /** Run all combinations and return results */
  run(): Promise<RunResult<CustomMetrics>[]> {
    const results: RunResult<CustomMetrics>[] = [];

    for (const entry of this.configs) {
      const baseConfig = { ...entry.config };
      for (const seed of this.seeds) {
        const cfg = { ...baseConfig, seed };
        // FIX: createSandboxStore expects seed as a function, not a number
        const store = createSandboxStore({ seed: () => cfg.seed });
        const state = store.getState();

        // Run day-by-day with step function, or run to max days at once
        if (this.stepFn) {
          // Day-by-day execution with policy
          for (let day = 0; day <= this.days; day++) {
            this.stepFn(store, day);
            if (day < this.days) store.getState().advanceDays(1);
          }
        } else {
          // One-shot execution (legacy behavior)
          state.engine.runTo(this.days);
        }

        const finalState = store.getState();
        const finalSnapshot = finalState.history.at(finalState.day) ?? finalState.history.at(0);
        const kpisResult = kpis(finalSnapshot, "WORLD", cfg.params);
        const unrest = cfg.unrestOf ?? 0;
        const events = [...finalState.events];
        const directives = finalState.events.filter((e: any) => e.actions?.length > 0).length;
        const held = finalState.heldEvents?.size ?? 0;
        const queue = finalState.arrivalQueue?.length ?? 0;

        const standardMetrics: StandardMetrics = {
          endDay: finalState.day,
          ending: finalState.runEnd ? String(finalState.runEnd).toUpperCase() : "RUNNING",
          active: kpisResult.active,
          deaths: kpisResult.deaths,
          peakLoad: kpisResult.peakLoad,
          trustEnd: finalState.config.trustPublicHealth,
          strainEnd: finalState.config.strain ?? 0,
          unrest,
          snapshotDay0: new Map(Object.entries(finalState.history.at(0)?.aggregates ?? {})),
          snapshotDayEnd: new Map(
            Object.entries(finalState.history.at(finalState.day)?.aggregates ?? {}),
          ),
          events,
          directives,
          held,
          queue,
        };

        const customMetrics = this.customMetricsExtractor
          ? this.customMetricsExtractor(store, finalState, standardMetrics)
          : undefined;

        results.push(
          new RunResult(
            cfg,
            seed,
            entry.name,
            entry.modifier.name || "base",
            finalState.day,
            standardMetrics,
            customMetrics,
          ),
        );
      }
    }

    return results;
  }

  /** Compare results across a set of metrics */
  compare(
    results: RunResult<CustomMetrics>[],
    metrics: Array<
      keyof Pick<
        StandardMetrics,
        "active" | "deaths" | "peakLoad" | "trustEnd" | "strainEnd" | "unrest"
      >
    >,
  ): string {
    const header = ["Run", "Seed", "Preset", "Variant", "Ending", ...metrics.map((m) => m)].join(
      " | ",
    );
    const separator = "-".repeat(header.length);
    const rows = results.map((r) =>
      [
        r.config.name ?? "unnamed",
        r.seed,
        r.preset,
        r.policy,
        r.metrics.ending,
        ...metrics.map((m) => r.get(m).toFixed(2)),
      ].join(" | "),
    );
    return [header, separator, ...rows].join("\n");
  }

  /** Check determinism: same seed + config should give same result */
  async checkDeterminism(presetName: string, seed: number): Promise<boolean> {
    const run1 = await this.run();
    const run2 = await this.run();
    const r1 = run1.find((r) => r.preset === presetName && r.seed === seed);
    const r2 = run2.find((r) => r.preset === presetName && r.seed === seed);
    if (!r1 || !r2) return false;
    return JSON.stringify(r1.metrics) === JSON.stringify(r2.metrics);
  }
}

// Export for use in scripts
export { RunSweep, RunResult };
