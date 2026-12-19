/**
 * Design experiments: do more orders help?
 *
 * Runs fixed-seed policies over canon and smallpox-realistic and prints the
 * outcome vector for each: deaths, peak hospital load, first overloaded day,
 * trust at the end and peak strain. This is a report, not a gate.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/design-experiments.ts
 */
import { kpis } from "@/lib/series";
import { cashPressure, cashPressureScore } from "@/sim/money";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const SEEDS = [7, 42, 1234];
const DAYS = 120;

type Store = ReturnType<typeof createSandboxStore>;

const loadOf = (store: Store): number => {
  const state = store.getState();
  const snapshot = state.history.at(state.day);
  if (!snapshot) return 0;
  const k = kpis(snapshot, "WORLD", state.config.params);
  return k.capacity > 0 ? k.hospitalized / k.capacity : 0;
};

const trustOf = (store: Store): number => {
  const c = store.getState().config;
  return Math.min(c.trustGovernment ?? 0.5, c.trustPublicHealth ?? 0.5);
};

const POLICIES: Record<string, (store: Store, day: number) => void> = {
  passive: () => {},
  // Broad contact measures, issued early and in rotation.
  containment: (store, day) => {
    const issue = (id: DirectiveId) =>
      store.getState().issueDirective(id, { eventId: `exp-${day}-${id}`, level: 2 });
    if (day === 2) issue("isolate-cases");
    if (day === 4) issue("limit-gatherings");
    if (day === 6) issue("close-schools");
    if (day === 8) issue("order-lockdown");
  },
  // The same bundle, but reassurance alternates with restriction.
  containmentReassured: (store, day) => {
    const issue = (id: DirectiveId) =>
      store.getState().issueDirective(id, { eventId: `exp-${day}-${id}`, level: 2 });
    if (day === 2) issue("isolate-cases");
    if (day === 4) issue("limit-gatherings");
    if (day === 6) issue("close-schools");
    if (day === 8) issue("order-lockdown");
    if (day >= 10 && day % 15 === 0) issue("public-address");
  },
  // One measure at a time, spread over a month, soothing when trust runs out.
  containmentTitrated: (store, day) => {
    const issue = (id: DirectiveId) =>
      store.getState().issueDirective(id, { eventId: `exp-${day}-${id}`, level: 2 });
    if (day === 5) issue("isolate-cases");
    if (day === 15) issue("limit-gatherings");
    if (day === 25) issue("close-schools");
    if (day === 35) issue("order-lockdown");
    if (day >= 10 && trustOf(store) < 0.2 && day % 5 === 0) issue("public-address");
  },
  // Keep legitimacy up, act when the wards start to fill.
  legitimacy: (store, day) => {
    const issue = (id: DirectiveId) =>
      store.getState().issueDirective(id, { eventId: `exp-${day}-${id}`, level: 2 });
    if (day === 2 || day === 20 || day === 40) issue("public-address");
    if (day >= 5 && loadOf(store) > 0.5) issue("surge-beds");
    if (day === 10) issue("isolate-cases");
  },
  // Force: the permanent orders and their bill.
  repression: (store, day) => {
    const issue = (id: DirectiveId) =>
      store.getState().issueDirective(id, { eventId: `exp-${day}-${id}`, level: 2 });
    if (day === 10) issue("deploy-guard");
    if (day === 30) issue("order-mandatory-vax");
    if (day === 40) issue("declare-dark-zone");
  },
};

interface Row {
  policy: string;
  preset: string;
  seed: number;
  deaths: number;
  peakLoad: number;
  overloadDay: number | null;
  trustEnd: number;
  strainEnd: number;
  activeEnd: number;
}

function run(seed: number, policyName: string, presetId: keyof typeof PRESETS): Row {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS[presetId], seed });
  const policy = POLICIES[policyName];
  let peakLoad = 0;
  let overloadDay: number | null = null;
  for (let day = 0; day <= DAYS; day++) {
    policy(store, day);
    const load = loadOf(store);
    peakLoad = Math.max(peakLoad, load);
    if (overloadDay === null && load >= 1) overloadDay = day;
    if (day < DAYS) store.getState().advanceDays(1);
  }
  const end = store.getState();
  const snapshot = end.history.at(end.day);
  const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
  return {
    policy: policyName,
    preset: presetId,
    seed,
    deaths: Math.round(k?.deaths ?? 0),
    peakLoad,
    overloadDay,
    trustEnd: trustOf(store),
    strainEnd: Math.round(end.config.strain ?? 0),
    activeEnd: Math.round(k?.active ?? 0),
  };
}

// The namesake vector: how much of the outbreak does the cash route carry,
// and does the pressure ever reach a run? (120 days, canon, seed 42.)
console.log("\n## money route (canon, seed 42, 120 days)");
console.log(
  "| cashRouteMultiplier | active D120 | deaths D120 | max score | hoarding days | run days |",
);
console.log("| --- | --- | --- | --- | --- | --- |");
for (const mult of [0, 100, 400, 1000]) {
  const store = createSandboxStore({ seed: () => 42 });
  store.getState().start({ ...PRESETS.canon, seed: 42, cashRouteMultiplier: mult });
  let hoardDays = 0;
  let runDays = 0;
  let maxScore = 0;
  for (let day = 0; day <= 120; day++) {
    const s = store.getState();
    const snap = s.history.at(s.day);
    const us = snap?.aggregates.get("US");
    const input = { usDeaths: us?.d ?? 0, trust: trustOf(store), strain: s.config.strain ?? 0 };
    const score = cashPressureScore(input);
    maxScore = Math.max(maxScore, score);
    const regime = cashPressure(input);
    if (regime === "hoarding") hoardDays++;
    if (regime === "run") runDays++;
    if (day < 120) store.getState().advanceDays(1);
  }
  const end = store.getState();
  const snap = end.history.at(end.day);
  const k = snap ? kpis(snap, "WORLD", end.config.params) : null;
  console.log(
    `| ${mult} | ${Math.round(k?.active ?? 0)} | ${Math.round(k?.deaths ?? 0)} | ${maxScore.toFixed(2)} | ${hoardDays} | ${runDays} |`,
  );
}

for (const presetId of ["canon", "smallpox-realistic"] as const) {
  console.log(`\n## ${presetId} (${DAYS} days)`);
  console.log(
    "| policy | seed | deaths | peak load | first overload | trust end | strain end | active end |",
  );
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const policy of Object.keys(POLICIES)) {
    for (const seed of SEEDS) {
      const row = run(seed, policy, presetId);
      console.log(
        `| ${row.policy} | ${row.seed} | ${row.deaths} | ${(row.peakLoad * 100).toFixed(0)}% | ${row.overloadDay ?? "-"} | ${(row.trustEnd * 100).toFixed(0)}% | ${row.strainEnd} | ${row.activeEnd} |`,
      );
    }
  }
}
