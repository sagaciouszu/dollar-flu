/**
 * Deterministic decision sweep for Dollar Flu.
 *
 * For each decision event it runs both options from the same context and
 * compares the outcome vector over a fixed horizon: active cases, deaths,
 * peak hospital load, trust, strain, civil-unrest score and cash-pressure
 * score. It reports where one option is Pareto-dominant across every context
 * and where an irreversible (permanent-measure) option is the best available
 * choice somewhere. A separate order section does the same for the cash,
 * vaccine and permanent agency orders against no order, and a canon section
 * records the active curve, the hospital peak and the cash route's share.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/decision-sweep.ts [eventId]
 * This is a report, not a gate: it changes nothing and asserts nothing.
 */
import { kpis } from "@/lib/series";
import { unrestOf } from "@/lib/unrest";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { DIRECTIVES } from "@/sim/directives";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { activeKinds } from "@/sim/interventions";
import { cashPressureScore, cashRelieved } from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import type { DirectiveId, DiseaseParams, RunConfig } from "@/sim/types";
import { createSandboxStore, PERMANENT_KINDS } from "@/store/sandbox";

console.info = () => {};
console.debug = () => {};
console.warn = () => {};

type Store = ReturnType<typeof createSandboxStore>;

const SEED = Number(process.env.SWEEP_SEED ?? 42);
const HORIZON = 30;
const PERMANENT_HORIZON = 45;

interface Metrics {
  active: number;
  deaths: number;
  peakLoad: number;
  trustEnd: number;
  strainEnd: number;
  unrest: number;
  cash: number;
  cashPeak: number;
  cashMean: number;
}

const METRIC_DEFS: Array<{ key: keyof Metrics; label: string; higherBetter: boolean }> = [
  { key: "active", label: "active", higherBetter: false },
  { key: "deaths", label: "deaths", higherBetter: false },
  { key: "peakLoad", label: "peakLoad", higherBetter: false },
  { key: "trustEnd", label: "trust", higherBetter: true },
  { key: "strainEnd", label: "strain", higherBetter: false },
  { key: "unrest", label: "unrest", higherBetter: false },
  { key: "cash", label: "cash", higherBetter: false },
  { key: "cashPeak", label: "cashPeak", higherBetter: false },
  { key: "cashMean", label: "cashMean", higherBetter: false },
];

type Family = "outbreak" | "unrest" | "cash" | "vaccine" | "irreversible";

const PRIMARY: Record<Family, keyof Metrics> = {
  outbreak: "active",
  unrest: "unrest",
  cash: "cashMean",
  vaccine: "deaths",
  irreversible: "deaths",
};

const FAMILY: Record<string, Family> = {
  "cordon-line": "irreversible",
  "cordon-water": "outbreak",
  "morgue-cold": "outbreak",
  "morgue-families": "unrest",
  "school-term": "outbreak",
  "school-memorial": "unrest",
  "transit-union": "outbreak",
  "morgue-union": "irreversible",
  "blame-nurse": "unrest",
  "blame-market": "irreversible",
  "court-order": "unrest",
  "court-appeal": "unrest",
  "press-brief": "unrest",
  "press-embargo": "unrest",
  "neighbour-door": "outbreak",
  "neighbour-block": "irreversible",
};

interface Context {
  id: string;
  preset: keyof typeof PRESETS;
  atDay: number;
  trustGovernment?: number;
  trustPublicHealth?: number;
  initialInfections?: number;
  params?: Partial<DiseaseParams>;
}

const configFor = (context: Context): RunConfig => {
  const base = PRESETS[context.preset];
  return {
    ...base,
    ...(context.trustGovernment === undefined ? {} : { trustGovernment: context.trustGovernment }),
    ...(context.trustPublicHealth === undefined
      ? {}
      : { trustPublicHealth: context.trustPublicHealth }),
    ...(context.initialInfections === undefined
      ? {}
      : { initialInfections: context.initialInfections }),
    ...(context.params === undefined ? {} : { params: { ...base.params, ...context.params } }),
  };
};

const contextsFor = (minDay: number): Context[] => [
  { id: "canon-early", preset: "canon", atDay: minDay },
  { id: "canon-late", preset: "canon", atDay: minDay + 40 },
  {
    id: "low-trust",
    preset: "canon",
    atDay: minDay,
    trustGovernment: 0.12,
    trustPublicHealth: 0.12,
  },
  {
    id: "high-trust",
    preset: "canon",
    atDay: minDay,
    trustGovernment: 0.7,
    trustPublicHealth: 0.65,
  },
  { id: "surge", preset: "canon", atDay: minDay, initialInfections: 2_000_000 },
  { id: "vaccine-ready", preset: "canon", atDay: 90, params: { vaccineEfficacy: 0.8 } },
];

const effectiveParams = (store: Store): RunConfig["params"] => {
  const state = store.getState();
  const capacityPer100k = surgedCapacityPer100k(
    state.config.params,
    surgeOf(state.config, state.day),
  );
  return capacityPer100k === state.config.params.capacityPer100k
    ? state.config.params
    : { ...state.config.params, capacityPer100k };
};

const readMetrics = (
  store: Store,
  peakLoad: number,
  cashPeak: number,
  cashMean: number,
): Metrics => {
  const state = store.getState();
  const params = effectiveParams(store);
  const snap = state.history.at(state.day);
  const world = snap ? kpis(snap, "WORLD", params) : { active: 0, deaths: 0, population: 1 };
  const us = snap ? kpis(snap, "US", params) : { deaths: 0 };
  const trustGovernment = resolveTrust(state.config, "contact");
  const trustPublicHealth = resolveTrust(state.config, "medical");
  const strain = state.config.strain ?? 0;
  const militarized = activeKinds(state.config, state.day).some(
    (kind) => kind === "guardDeployment",
  );
  const unrest = unrestOf({
    strain,
    trustGovernment,
    activeShare: world.population > 0 ? world.active / world.population : 0,
    militarized,
  });
  return {
    active: world.active,
    deaths: world.deaths,
    peakLoad,
    trustEnd: Math.min(trustGovernment, trustPublicHealth),
    strainEnd: strain,
    unrest: unrest.score,
    cash: cashPressureScore({
      usDeaths: us.deaths,
      trust: trustGovernment,
      strain,
      relieved: cashRelieved(activeKinds(state.config, state.day)),
    }),
    cashPeak,
    cashMean,
  };
};

const runOption = (context: Context, option: DirectiveId | null, horizon: number): Metrics => {
  const store = createSandboxStore({ seed: () => SEED });
  store.getState().start({ ...configFor(context), seed: SEED });
  if (context.atDay > 0) store.getState().advanceDays(context.atDay);
  const startDay = store.getState().day;
  if (option !== null) {
    store.getState().issueDirective(option, { eventId: `sweep-${context.id}-${option}`, level: 2 });
  }
  let peakLoad = 0;
  let cashPeak = 0;
  let cashSum = 0;
  let cashDays = 0;
  for (let day = store.getState().day; day < startDay + horizon; day++) {
    const state = store.getState();
    const snap = state.history.at(state.day);
    if (snap) {
      const us = kpis(snap, "US", effectiveParams(store));
      const load = us.capacity > 0 ? us.hospitalized / us.capacity : 0;
      if (load > peakLoad) peakLoad = load;
      const score = cashPressureScore({
        usDeaths: us.deaths,
        trust: resolveTrust(state.config, "contact"),
        strain: state.config.strain ?? 0,
        relieved: cashRelieved(activeKinds(state.config, state.day)),
      });
      if (score > cashPeak) cashPeak = score;
      cashSum += score;
      cashDays++;
    }
    state.advanceDays(1);
  }
  return readMetrics(store, peakLoad, cashPeak, cashDays > 0 ? cashSum / cashDays : 0);
};

interface Verdict {
  better: string[];
  worse: string[];
}

const compare = (a: Metrics, b: Metrics): Verdict => {
  const better: string[] = [];
  const worse: string[] = [];
  for (const def of METRIC_DEFS) {
    const va = a[def.key];
    const vb = b[def.key];
    const tolerance = Math.max(1e-9, Math.abs(va) * 1e-6, Math.abs(vb) * 1e-6);
    if (Math.abs(va - vb) <= tolerance) continue;
    const aBetter = def.higherBetter ? va > vb : va < vb;
    (aBetter ? better : worse).push(def.label);
  }
  return { better, worse };
};

const dominates = (verdict: Verdict): boolean =>
  verdict.worse.length === 0 && verdict.better.length > 0;

const pct = (value: number): string => `${(value * 100).toFixed(0)}%`;
const num = (value: number): string =>
  value >= 1e6
    ? `${(value / 1e6).toFixed(2)}M`
    : value >= 1e3
      ? `${(value / 1e3).toFixed(1)}k`
      : value.toFixed(0);
const row = (m: Metrics): string =>
  [
    `active ${num(m.active)}`,
    `deaths ${num(m.deaths)}`,
    `load ${pct(m.peakLoad)}`,
    `trust ${pct(m.trustEnd)}`,
    `strain ${m.strainEnd.toFixed(1)}`,
    `unrest ${m.unrest.toFixed(2)}`,
    `cash ${m.cash.toFixed(2)}`,
    `cashPeak ${m.cashPeak.toFixed(2)}`,
    `cashMean ${m.cashMean.toFixed(2)}`,
  ].join("  ");

const scope = process.env.SWEEP_SCOPE ?? "all";
const filter = process.argv[2];
const events =
  scope === "orders"
    ? []
    : DECISION_EVENTS.filter((event) => filter === undefined || event.id === filter);

const dominatedSomewhere: string[] = [];
const crossDominant: string[] = [];
const irreversibleBest = new Map<string, { event: string; contexts: string[]; losses: string[] }>();

for (const event of events) {
  const family = FAMILY[event.id] ?? "outbreak";
  const actions = event.actions ?? [];
  if (actions.length < 2) continue;
  const [a, b] = actions;
  const permanent = actions.some((id) => PERMANENT_KINDS.has(DIRECTIVES[id].intervention.kind));
  const horizon = permanent ? PERMANENT_HORIZON : HORIZON;
  console.log(
    "\n### " +
      event.id +
      " [" +
      family +
      "] horizon " +
      horizon +
      "d  orders: " +
      actions.join(" | "),
  );
  const contextVerdicts: Array<{ context: Context; verdict: Verdict; a: Metrics; b: Metrics }> = [];
  for (const context of contextsFor(event.minDay ?? 0)) {
    const ma = runOption(context, a, horizon);
    const mb = runOption(context, b, horizon);
    const verdict = compare(ma, mb);
    const reverse: Verdict = { better: verdict.worse, worse: verdict.better };
    contextVerdicts.push({ context, verdict, a: ma, b: mb });
    console.log(`  ${context.id.padEnd(10)} d${String(context.atDay).padEnd(3)} ${a}`);
    console.log(`  ${"".padEnd(10)}     ${row(ma)}`);
    console.log(`  ${"".padEnd(10)}     ${b}`);
    console.log(`  ${"".padEnd(10)}     ${row(mb)}`);
    if (dominates(verdict))
      dominatedSomewhere.push(`${event.id}: ${a} dominates ${b} at ${context.id}`);
    if (dominates(reverse))
      dominatedSomewhere.push(`${event.id}: ${b} dominates ${a} at ${context.id}`);
    console.log(
      "  " +
        "".padEnd(10) +
        "     A better: [" +
        verdict.better.join(", ") +
        "]  worse: [" +
        verdict.worse.join(", ") +
        "]",
    );
  }
  for (const option of actions) {
    const irreversible = PERMANENT_KINDS.has(DIRECTIVES[option].intervention.kind);
    if (!irreversible) continue;
    const isA = option === a;
    const best: string[] = [];
    let losses: string[] = [];
    for (const entry of contextVerdicts) {
      const mine = isA ? entry.a : entry.b;
      const theirs = isA ? entry.b : entry.a;
      const verdict = isA
        ? entry.verdict
        : { better: entry.verdict.worse, worse: entry.verdict.better };
      const primary = PRIMARY[family];
      const mineWins = METRIC_DEFS.find((d) => d.key === primary)?.higherBetter
        ? mine[primary] > theirs[primary] * (1 + 1e-6)
        : mine[primary] < theirs[primary] * (1 - 1e-6);
      const dominated = dominates({ better: verdict.worse, worse: verdict.better });
      if (!dominated && (mineWins || dominates(verdict))) {
        best.push(entry.context.id);
        if (losses.length === 0) losses = verdict.worse;
      } else if (losses.length === 0) {
        losses = verdict.worse;
      }
    }
    irreversibleBest.set(`${event.id}/${option}`, {
      event: event.id,
      contexts: best,
      losses,
    });
  }
  const aWinsAll = contextVerdicts.every((entry) => dominates(entry.verdict));
  const bWinsAll = contextVerdicts.every((entry) =>
    dominates({ better: entry.verdict.worse, worse: entry.verdict.better }),
  );
  if (aWinsAll) crossDominant.push(`${event.id}: ${a} dominates ${b} in every context`);
  if (bWinsAll) crossDominant.push(`${event.id}: ${b} dominates ${a} in every context`);
}

console.log("\n## Decision summary");
console.log(`Cross-context dominant: ${crossDominant.length === 0 ? "none" : ""}`);
for (const line of crossDominant) console.log(`  ${line}`);
console.log(
  `Contexts with a Pareto-dominant option: ${dominatedSomewhere.length === 0 ? "none" : ""}`,
);
for (const line of dominatedSomewhere) console.log(`  ${line}`);
console.log("Irreversible orders best available somewhere:");
for (const [key, entry] of irreversibleBest) {
  console.log(
    "  " +
      key +
      ": " +
      (entry.contexts.length === 0
        ? `NEVER (best-context losses: ${entry.losses.join(", ")})`
        : entry.contexts.join(", ") +
          (entry.losses.length > 0 ? ` (loses: ${entry.losses.join(", ")})` : "")),
  );
}

if (scope === "events") process.exit(0);

console.log("\n## Agency orders against no order");
const ORDER_CONTEXTS: Record<string, Context> = {
  "canon-d30": { id: "canon-d30", preset: "canon", atDay: 30 },
  "canon-d90": { id: "canon-d90", preset: "canon", atDay: 90 },
  "canon-d120": { id: "canon-d120", preset: "canon", atDay: 120 },
  "cordon-d60": { id: "cordon-d60", preset: "cordon", atDay: 60 },
  surge: { id: "surge", preset: "canon", atDay: 20, initialInfections: 2_000_000 },
  "vaccine-ready": {
    id: "vaccine-ready",
    preset: "canon",
    atDay: 90,
    params: { vaccineEfficacy: 0.8 },
  },
};
const ORDER_CASES: Array<{ id: DirectiveId; family: Family; contexts: string[] }> = [
  {
    id: "deploy-guard",
    family: "irreversible",
    contexts: ["canon-d30", "canon-d90", "cordon-d60"],
  },
  {
    id: "order-mandatory-vax",
    family: "vaccine",
    contexts: ["canon-d90", "surge", "cordon-d60", "vaccine-ready"],
  },
  { id: "bank-holiday", family: "cash", contexts: ["canon-d120", "cordon-d60"] },
  { id: "guarantee-deposits", family: "cash", contexts: ["canon-d120", "cordon-d60"] },
  { id: "order-lockdown", family: "outbreak", contexts: ["canon-d30", "canon-d90"] },
  { id: "limit-gatherings", family: "outbreak", contexts: ["canon-d30", "canon-d90"] },
];
const baselines = new Map<string, Metrics>();
const baselineFor = (key: string): Metrics => {
  const cached = baselines.get(key);
  if (cached) return cached;
  const metrics = runOption(ORDER_CONTEXTS[key], null, HORIZON);
  baselines.set(key, metrics);
  return metrics;
};
const orderBest = new Map<string, string[]>();
for (const order of ORDER_CASES) {
  console.log(`\n### ${order.id} [${order.family}]`);
  const best: string[] = [];
  for (const key of order.contexts) {
    const context = ORDER_CONTEXTS[key];
    const base = baselineFor(key);
    const withOrder = runOption(context, order.id, HORIZON);
    const verdict = compare(withOrder, base);
    const reverse: Verdict = { better: verdict.worse, worse: verdict.better };
    const primary = PRIMARY[order.family];
    const mineWins = METRIC_DEFS.find((d) => d.key === primary)?.higherBetter
      ? withOrder[primary] > base[primary] * (1 + 1e-6)
      : withOrder[primary] < base[primary] * (1 - 1e-6);
    const dominated = dominates(reverse);
    if (!dominated && (mineWins || dominates(verdict))) best.push(key);
    console.log(`  ${key.padEnd(11)} base   ${row(base)}`);
    console.log(`  ${"".padEnd(11)} order  ${row(withOrder)}`);
    console.log(
      "  " +
        "".padEnd(11) +
        " order better: [" +
        verdict.better.join(", ") +
        "]  worse: [" +
        verdict.worse.join(", ") +
        "]",
    );
  }
  orderBest.set(order.id, best);
}
console.log(
  "\nOrders best available somewhere: " +
    [...orderBest]
      .map(([id, best]) => `${id}=${best.length === 0 ? "NEVER" : best.join("/")}`)
      .join("  "),
);

if (scope === "orders") process.exit(0);

console.log("\n## Canon curve and hospital peak");
const MARKS = [0, 1, 10, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300];
const curveRows: string[] = [];
for (const seed of [7, 42, 1234]) {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS.canon, seed });
  const marks: string[] = [];
  let peakLoad = 0;
  let peakDay = 0;
  let hoardingDays = 0;
  let runDays = 0;
  for (let day = 0; day <= 300; day++) {
    const state = store.getState();
    const snap = state.history.at(state.day);
    if (snap) {
      const us = kpis(snap, "US", effectiveParams(store));
      const load = us.capacity > 0 ? us.hospitalized / us.capacity : 0;
      if (load > peakLoad) {
        peakLoad = load;
        peakDay = day;
      }
      const world = kpis(snap, "WORLD", effectiveParams(store));
      const score = cashPressureScore({
        usDeaths: us.deaths,
        trust: resolveTrust(state.config, "contact"),
        strain: state.config.strain ?? 0,
      });
      if (score >= 0.8) runDays++;
      else if (score >= 0.45) hoardingDays++;
      if (MARKS.includes(day)) marks.push(`${day}:${num(world.active)}(${pct(load)})`);
    }
    if (day < 300) store.getState().advanceDays(1);
  }
  const state = store.getState();
  const final = state.history.at(state.day);
  const finalWorld = final ? kpis(final, "WORLD", effectiveParams(store)) : null;
  curveRows.push(
    "seed " +
      seed +
      " active " +
      marks.join(" ") +
      " | peakLoad " +
      pct(peakLoad) +
      " d" +
      peakDay +
      " | deaths@300 " +
      num(finalWorld?.deaths ?? 0) +
      " | cash hoarding " +
      hoardingDays +
      "d run " +
      runDays +
      "d",
  );
}
for (const line of curveRows) console.log(`  ${line}`);

console.log("\n## Cash route share (canon, seed 42)");
const cashCurve = (multiplier: number): number[] => {
  const store = createSandboxStore({ seed: () => 42 });
  store.getState().start({ ...PRESETS.canon, seed: 42, cashRouteMultiplier: multiplier });
  const out: number[] = [];
  for (let day = 0; day <= 180; day++) {
    if ([60, 90, 120, 150, 180].includes(day)) {
      const state = store.getState();
      const snap = state.history.at(state.day);
      out.push(snap ? kpis(snap, "WORLD", effectiveParams(store)).active : 0);
    }
    if (day < 180) store.getState().advanceDays(1);
  }
  return out;
};
const cashOff = cashCurve(0);
const cashOn = cashCurve(PRESETS.canon.cashRouteMultiplier ?? 0);
console.log(`  day 60/90/120/150/180 active without cash: ${cashOff.map(num).join(" ")}`);
console.log(`  day 60/90/120/150/180 active with cash:    ${cashOn.map(num).join(" ")}`);
console.log(
  "  share of active from the cash route: " +
    cashOn.map((value, index) => (value > 0 ? pct(1 - cashOff[index] / value) : "-")).join(" "),
);
