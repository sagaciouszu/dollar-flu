/**
 * Guard shape sweep: do the proposed suppression and consent shapes meet the
 * synthesis's balance contract?
 *
 * Shapes swept:
 * - suppression multipliers on the 0.35 street term: proposed 0.55/0.72/0.86/1,
 *   even 0.4/0.6/0.8/1, flat 0.7/0.8/0.9/1, steep 0.3/0.5/0.75/1;
 * - the consent weight on coercion: 0.25, 0.5 (proposed), 0.75, 1.
 *
 * The contract (research brief section 4.7) is operationalised as:
 * 1. rung take rate: of the 9 contexts (3 seeds x 3 trust settings) where a
 *    rung is available, the share where taking it beats declining on rank at
 *    D+45. Target 15-45%.
 * 2. no rung's take option over 50% pick rate.
 * 3. the no-Guard line reaches rank B or better somewhere, and the best Guard
 *    line outranks it.
 * 4. every rung is the best move in at least one context.
 * 5. no rung is a pure loss (Pareto-dominated by declining) in every context.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/guard-shape-sweep.ts
 * This is a report, not a gate: it changes nothing and asserts nothing.
 */
import { commandIntegrityOf } from "@/lib/integrity";
import { coercionOf } from "@/lib/legitimacy";
import { kpis } from "@/lib/series";
import { unrestOf } from "@/lib/unrest";
import { type RunRank, rankForScore, runRanking, runStats } from "@/lib/verdict";
import { GUARD_SUPPRESSION, type GuardStage } from "@/sim/guard";
import { activeModifiers } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore, ordersOf, PATCH_TREE } from "@/store/sandbox";

type Store = ReturnType<typeof createSandboxStore>;

const SEEDS = [7, 42, 1234];
const DAYS = 120;
const HORIZON = 45;
const POPULATION = PATCH_TREE.nodes.get("WORLD")?.population ?? 1;

const CONTEXTS = [
  { id: "canon", trustGovernment: undefined, trustPublicHealth: undefined },
  { id: "low-trust", trustGovernment: 0.12, trustPublicHealth: 0.12 },
  { id: "high-trust", trustGovernment: 0.7, trustPublicHealth: 0.65 },
] as const;

const SHAPES: Record<string, [number, number, number, number]> = {
  proposed: [0.55, 0.72, 0.86, 1],
  even: [0.4, 0.6, 0.8, 1],
  flat: [0.7, 0.8, 0.9, 1],
  steep: [0.3, 0.5, 0.75, 1],
};

const WEIGHTS = [0.25, 0.5, 0.75, 1];

const applyShape = (shape: [number, number, number, number]): void => {
  for (const stage of [0, 1, 2, 3] as GuardStage[]) GUARD_SUPPRESSION[stage] = shape[stage];
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const startRun = (seed: number, context: (typeof CONTEXTS)[number]): Store => {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({
    ...PRESETS.canon,
    seed,
    ...(context.trustGovernment === undefined ? {} : { trustGovernment: context.trustGovernment }),
    ...(context.trustPublicHealth === undefined
      ? {}
      : { trustPublicHealth: context.trustPublicHealth }),
  });
  // Exact day counts: an order must not auto-advance the clock in a measurement.
  store.getState().hold();
  return store;
};

const issue = (store: Store, day: number, id: DirectiveId, key: string): void => {
  store.getState().issueDirective(id, { eventId: `sweep-${key}-${day}-${id}`, level: 2 });
};

interface RawOutcome {
  base: Record<string, number>;
  trust: number;
  coercion: number;
  deaths: number;
  peakActive: number;
  peakHospital: number;
  strain: number;
  unrest: number;
  integrity: number;
}

const rawOutcomeOf = (store: Store): RawOutcome => {
  const state = store.getState();
  const stats = runStats({
    history: state.history,
    tree: PATCH_TREE,
    directives: ordersOf(state.resolutions),
    events: state.events,
    config: state.config,
  });
  const ranking = runRanking({ stats, config: state.config, population: POPULATION });
  const base: Record<string, number> = {};
  for (const dimension of ranking.dimensions) {
    if (dimension.id !== "legitimacy") base[dimension.id] = dimension.score;
  }
  const trust = resolveTrust(state.config, "contact");
  const snapshot = state.history.at(state.day);
  const k = snapshot ? kpis(snapshot, "WORLD", state.config.params) : null;
  const guardStrength = activeModifiers(state.config, state.day).guardDeployment ?? 0;
  const activeShare = k && k.population > 0 ? k.active / k.population : 0;
  const unrest = unrestOf({
    strain: state.config.strain ?? 0,
    trustGovernment: trust,
    activeShare,
    guardStrength,
  }).score;
  return {
    base,
    trust,
    coercion: coercionOf(state.config.interventions, state.day),
    deaths: stats.totalDeaths,
    peakActive: stats.peakActive,
    peakHospital: stats.peakHospital,
    strain: state.config.strain ?? 0,
    unrest,
    integrity: commandIntegrityOf({
      strain: state.config.strain ?? 0,
      trustGovernment: trust,
      guardStrength,
    }).value,
  };
};

interface Scored {
  rank: RunRank;
  score: number;
  legitimacy: number;
  consent: number;
}

const scoreOf = (raw: RawOutcome, weight: number): Scored => {
  const consent = clamp01(raw.trust - weight * raw.coercion);
  const legitimacy = Math.round(consent * 100);
  const values = [
    raw.base.lives ?? 0,
    raw.base.containment ?? 0,
    legitimacy,
    raw.base.trust ?? 0,
    raw.base.readiness ?? 0,
  ];
  const score = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  return { rank: rankForScore(score), score, legitimacy, consent };
};

interface Rung {
  id: string;
  day: number;
  eventId: string | null;
  prefix: (store: Store, day: number) => void;
  take: DirectiveId;
}

const RUNGS: Rung[] = [
  {
    id: "jtf",
    day: 10,
    eventId: null,
    prefix: () => {},
    take: "deploy-guard",
  },
  {
    id: "federal",
    day: 38,
    eventId: "guard-mandate",
    prefix: (store, day) => {
      if (day === 5) issue(store, day, "deploy-guard", "prefix-federal");
    },
    take: "federalize-the-guard",
  },
  {
    id: "contract",
    day: 52,
    eventId: "guard-contract",
    prefix: (store, day) => {
      if (day === 5) issue(store, day, "deploy-guard", "prefix-contract");
      if (day === 6) issue(store, day, "federalize-the-guard", "prefix-contract");
    },
    take: "contract-the-line",
  },
  {
    id: "lmb",
    day: 70,
    eventId: "guard-lmb",
    prefix: (store, day) => {
      if (day === 5) issue(store, day, "deploy-guard", "prefix-lmb");
      if (day === 6) issue(store, day, "federalize-the-guard", "prefix-lmb");
      if (day === 7) issue(store, day, "contract-the-line", "prefix-lmb");
    },
    take: "lmb-runs-the-block",
  },
];

interface DecisionPair {
  rung: string;
  context: string;
  seed: number;
  reached: boolean;
  take: RawOutcome;
  decline: RawOutcome;
}

const runDecision = (
  rung: Rung,
  context: (typeof CONTEXTS)[number],
  seed: number,
  take: boolean,
): DecisionPair => {
  const store = startRun(seed, context);
  for (let day = 0; day <= rung.day; day++) {
    rung.prefix(store, day);
    if (day < rung.day) store.getState().advanceDays(1);
  }
  const reached =
    rung.eventId === null || store.getState().events.some((event) => event.id === rung.eventId);
  if (take) issue(store, rung.day, rung.take, `${rung.id}-${context.id}-${seed}`);
  for (let step = 0; step < HORIZON; step++) store.getState().advanceDays(1);
  return {
    rung: rung.id,
    context: context.id,
    seed,
    reached,
    take: rawOutcomeOf(store),
    decline: {} as RawOutcome,
  };
};

const runPair = (rung: Rung, context: (typeof CONTEXTS)[number], seed: number): DecisionPair => {
  const take = runDecision(rung, context, seed, true);
  const decline = runDecision(rung, context, seed, false);
  return { ...take, reached: take.reached && decline.reached, decline: decline.take };
};

const POLICIES: Record<string, (store: Store, day: number) => void> = {
  "no-guard-titrated": (store, day) => {
    if (day === 5) issue(store, day, "isolate-cases", "ng-titrated");
    if (day === 15) issue(store, day, "limit-gatherings", "ng-titrated");
    if (day === 25) issue(store, day, "close-schools", "ng-titrated");
    if (day === 35) issue(store, day, "order-lockdown", "ng-titrated");
    const trust = Math.min(
      resolveTrust(store.getState().config, "contact"),
      resolveTrust(store.getState().config, "medical"),
    );
    if (day >= 10 && trust < 0.2 && day % 5 === 0)
      issue(store, day, "public-address", "ng-titrated");
  },
  "no-guard-containment": (store, day) => {
    if (day === 2) issue(store, day, "isolate-cases", "ng-containment");
    if (day === 4) issue(store, day, "limit-gatherings", "ng-containment");
    if (day === 6) issue(store, day, "close-schools", "ng-containment");
    if (day === 8) issue(store, day, "order-lockdown", "ng-containment");
    if (day >= 10 && day % 15 === 0) issue(store, day, "public-address", "ng-containment");
  },
  "guard-jtf": (store, day) => {
    if (day === 10) issue(store, day, "deploy-guard", "guard-jtf");
  },
  "guard-mixed": (store, day) => {
    if (day === 5) issue(store, day, "isolate-cases", "guard-mixed");
    if (day === 10) issue(store, day, "deploy-guard", "guard-mixed");
    if (day === 15) issue(store, day, "limit-gatherings", "guard-mixed");
    if (day === 25) issue(store, day, "close-schools", "guard-mixed");
    const trust = Math.min(
      resolveTrust(store.getState().config, "contact"),
      resolveTrust(store.getState().config, "medical"),
    );
    if (day >= 20 && trust < 0.25 && day % 10 === 0)
      issue(store, day, "public-address", "guard-mixed");
  },
  "guard-mixed-renew": (store, day) => {
    if (day === 5) issue(store, day, "isolate-cases", "guard-mixed-renew");
    if (day === 10) issue(store, day, "deploy-guard", "guard-mixed-renew");
    if (day === 15) issue(store, day, "limit-gatherings", "guard-mixed-renew");
    if (day === 25) issue(store, day, "federalize-the-guard", "guard-mixed-renew");
    if (day === 35) issue(store, day, "close-schools", "guard-mixed-renew");
    if (day === 40) issue(store, day, "contract-the-line", "guard-mixed-renew");
    const state = store.getState();
    const open =
      state.events.some((event) => event.id === "guard-renewal") &&
      !state.resolutions.some((entry) => entry.eventId === "guard-renewal");
    if (open) issue(store, day, "renew-the-contract", "guard-mixed-renew");
    const trust = Math.min(
      resolveTrust(state.config, "contact"),
      resolveTrust(state.config, "medical"),
    );
    if (day >= 20 && trust < 0.25 && day % 10 === 0) {
      issue(store, day, "public-address", "guard-mixed-renew");
    }
  },
  "guard-renew": (store, day) => {
    if (day === 10) issue(store, day, "deploy-guard", "guard-renew");
    if (day === 25) issue(store, day, "federalize-the-guard", "guard-renew");
    if (day === 40) issue(store, day, "contract-the-line", "guard-renew");
    const state = store.getState();
    const open =
      state.events.some((event) => event.id === "guard-renewal") &&
      !state.resolutions.some((entry) => entry.eventId === "guard-renewal");
    if (open) issue(store, day, "renew-the-contract", "guard-renew");
  },
};

const runPolicy = (name: string, context: (typeof CONTEXTS)[number], seed: number): RawOutcome => {
  const store = startRun(seed, context);
  const policy = POLICIES[name];
  for (let day = 0; day <= DAYS; day++) {
    policy(store, day);
    if (day < DAYS) store.getState().advanceDays(1);
  }
  return rawOutcomeOf(store);
};

interface ShapeResult {
  pairs: DecisionPair[];
  policies: Array<{ policy: string; context: string; seed: number; raw: RawOutcome }>;
}

const results: Record<string, ShapeResult> = {};

for (const [shapeName, shape] of Object.entries(SHAPES)) {
  applyShape(shape);
  const pairs: DecisionPair[] = [];
  for (const rung of RUNGS) {
    for (const context of CONTEXTS) {
      for (const seed of SEEDS) pairs.push(runPair(rung, context, seed));
    }
  }
  const policies: ShapeResult["policies"] = [];
  for (const policy of Object.keys(POLICIES)) {
    for (const context of CONTEXTS) {
      for (const seed of SEEDS) {
        policies.push({ policy, context: context.id, seed, raw: runPolicy(policy, context, seed) });
      }
    }
  }
  results[shapeName] = { pairs, policies };
}

applyShape(SHAPES.proposed);

const METRICS: Array<{ key: keyof RawOutcome | "score" | "consent"; higher: boolean }> = [
  { key: "score", higher: true },
  { key: "deaths", higher: false },
  { key: "peakActive", higher: false },
  { key: "peakHospital", higher: false },
  { key: "trust", higher: true },
  { key: "strain", higher: false },
  { key: "unrest", higher: false },
  { key: "consent", higher: true },
];

const metricValue = (
  raw: RawOutcome,
  weight: number,
  key: (typeof METRICS)[number]["key"],
): number => {
  if (key === "score") return scoreOf(raw, weight).score;
  if (key === "consent") return scoreOf(raw, weight).consent;
  return raw[key] as number;
};

const dominatedEverywhere = (pair: DecisionPair, weight: number): boolean => {
  let worse = false;
  for (const metric of METRICS) {
    const mine = metricValue(pair.take, weight, metric.key);
    const theirs = metricValue(pair.decline, weight, metric.key);
    const tolerance = Math.max(1e-9, Math.abs(mine) * 1e-6, Math.abs(theirs) * 1e-6);
    if (Math.abs(mine - theirs) <= tolerance) continue;
    if (metric.higher ? mine > theirs : mine < theirs) return false;
    worse = true;
  }
  return worse;
};

const pct = (value: number): string => `${(value * 100).toFixed(0)}%`;

for (const [shapeName, result] of Object.entries(results)) {
  console.log(`\n## Shape ${shapeName} [${SHAPES[shapeName].join(" / ")}]`);
  for (const weight of WEIGHTS) {
    const rows = RUNGS.map((rung) => {
      const reached = result.pairs.filter((pair) => pair.rung === rung.id && pair.reached);
      const wins = reached.filter(
        (pair) => scoreOf(pair.take, weight).score > scoreOf(pair.decline, weight).score,
      ).length;
      const pureLoss =
        reached.length > 0 && reached.every((pair) => dominatedEverywhere(pair, weight));
      return {
        rung: rung.id,
        reached: reached.length,
        wins,
        rate: reached.length === 0 ? 0 : wins / reached.length,
        pureLoss,
      };
    });
    const noGuard = result.policies.filter((entry) => entry.policy.startsWith("no-guard"));
    const guard = result.policies.filter((entry) => entry.policy.startsWith("guard"));
    const best = (entries: typeof noGuard) =>
      entries
        .map((entry) => scoreOf(entry.raw, weight))
        .reduce((a, b) => (b.score > a.score ? b : a), {
          rank: "D" as RunRank,
          score: 0,
          legitimacy: 0,
          consent: 0,
        });
    const noGuardBest = best(noGuard);
    const guardBest = best(guard);
    const inBand = rows.every((row) => row.rate >= 0.15 && row.rate <= 0.45);
    const noRungOver50 = rows.every((row) => row.rate <= 0.5);
    const viable = noGuardBest.rank !== "D" && noGuardBest.rank !== "C";
    const notOptimal = guardBest.score > noGuardBest.score;
    const everyRungBest = rows.every((row) => row.wins > 0);
    const noPureLoss = rows.every((row) => !row.pureLoss);
    console.log(
      `| w=${weight} | ${rows.map((row) => `${row.rung} ${row.wins}/${row.reached} (${pct(row.rate)})`).join(" | ")} | noGuard ${noGuardBest.rank} (${noGuardBest.score}) | guard ${guardBest.rank} (${guardBest.score}) | 15-45% ${inBand ? "yes" : "no"} | <=50% ${noRungOver50 ? "yes" : "no"} | noGuard B+ ${viable ? "yes" : "no"} | not optimal ${notOptimal ? "yes" : "no"} | every rung best ${everyRungBest ? "yes" : "no"} | no pure loss ${noPureLoss ? "yes" : "no"} |`,
    );
  }
}

console.log("\n## Detail - proposed shape, consent weight 0.5 (policy runs at D120)");
console.log(
  "| policy | context | seed | rank | score | deaths | peak active | trust | strain | legitimacy | consent |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const entry of results.proposed.policies) {
  const scored = scoreOf(entry.raw, 0.5);
  console.log(
    `| ${entry.policy} | ${entry.context} | ${entry.seed} | ${scored.rank} | ${scored.score} | ${Math.round(entry.raw.deaths)} | ${Math.round(entry.raw.peakActive)} | ${(entry.raw.trust * 100).toFixed(0)}% | ${Math.round(entry.raw.strain)} | ${scored.legitimacy} | ${scored.consent.toFixed(2)} |`,
  );
}
