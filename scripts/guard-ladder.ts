/**
 * Guard ladder experiment: is escalation worth it?
 *
 * Runs fixed-seed canon policies over 120 days: passive, JTF only, the full
 * ladder (JTF -> federalized -> contractor -> LMB), and the top stage alone.
 * Prints deaths, peak load, trust, strain and active for each. A report, not a
 * gate.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/guard-ladder.ts
 */
import { commandIntegrityOf } from "@/lib/integrity";
import { kpis } from "@/lib/series";
import { runRanking, runStats } from "@/lib/verdict";
import { activeModifiers } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore, handledEventIds, ordersOf, PATCH_TREE } from "@/store/sandbox";

const SEEDS = [7, 42, 1234];
const DAYS = 120;
type Store = ReturnType<typeof createSandboxStore>;

const issue = (store: Store, day: number, id: DirectiveId): void => {
  store.getState().issueDirective(id, { eventId: `guard-${day}-${id}`, level: 2 });
};

const POLICIES: Record<string, (store: Store, day: number) => void> = {
  passive: () => {},
  jtf: (store, day) => {
    if (day === 10) issue(store, day, "deploy-guard");
  },
  ladder: (store, day) => {
    if (day === 10) issue(store, day, "deploy-guard");
    if (day === 25) issue(store, day, "federalize-the-guard");
    if (day === 40) issue(store, day, "contract-the-line");
    if (day === 55) issue(store, day, "lmb-runs-the-block");
  },
  federalOnly: (store, day) => {
    if (day === 10) issue(store, day, "federalize-the-guard");
  },
  lmbOnly: (store, day) => {
    if (day === 10) issue(store, day, "lmb-runs-the-block");
  },
};

console.log("| policy | seed | ended | deaths | peak load | trust end | strain end | active end |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const policyName of Object.keys(POLICIES)) {
  for (const seed of SEEDS) {
    const store = createSandboxStore({ seed: () => seed });
    store.getState().start({ ...PRESETS.canon, seed });
    let peakLoad = 0;
    for (let day = 0; day <= DAYS; day++) {
      // The condition ladder ends runs in the first months; keep reading past
      // it and the table measures a game nobody plays.
      if (store.getState().runEnd !== null) break;
      POLICIES[policyName](store, day);
      const state = store.getState();
      const snapshot = state.history.at(state.day);
      if (snapshot) {
        const k = kpis(snapshot, "WORLD", state.config.params);
        peakLoad = Math.max(peakLoad, k.capacity > 0 ? k.hospitalized / k.capacity : 0);
      }
      if (day < DAYS) store.getState().advanceDays(1);
    }
    const end = store.getState();
    const snapshot = end.history.at(end.day);
    const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
    const trust = Math.min(end.config.trustGovernment ?? 0.5, end.config.trustPublicHealth ?? 0.5);
    console.log(
      `| ${policyName} | ${seed} | D${end.day} ${end.runEnd ?? "running"} | ${Math.round(k?.deaths ?? 0)} | ${(peakLoad * 100).toFixed(0)}% | ${(trust * 100).toFixed(0)}% | ${Math.round(end.config.strain ?? 0)} | ${Math.round(k?.active ?? 0)} |`,
    );
  }
}

// --- Paths: recall, renewal and the Guard's own command ---------------------
//
// The first table stops at the run's end, and every Guard policy ends before
// the events that read command integrity can fire (day 40+). These policies
// play the aftermath to the horizon and record which Guard events fired.
// Each stay/recall pair shares its prefix, so the rows differ by one order.

const PATH_DAYS = 120;
const WATCHED_EVENTS = [
  "guard-mandate",
  "guard-contract",
  "guard-renewal",
  "guard-own-checkpoint",
  "guard-own-court",
  "guard-lmb",
] as const;

const order = (store: Store, day: number, id: DirectiveId): void => {
  store.getState().issueDirective(id, { eventId: `path-${day}-${id}`, level: 2 });
};

const renewalOpen = (store: Store): boolean => {
  const state = store.getState();
  return (
    state.events.some((event) => event.id === "guard-renewal") &&
    !handledEventIds(state.resolutions).has("guard-renewal")
  );
};

const climb = (store: Store, day: number): void => {
  if (day === 10) order(store, day, "deploy-guard");
  if (day === 25) order(store, day, "federalize-the-guard");
  if (day === 40) order(store, day, "contract-the-line");
};

const PATHS: Record<string, (store: Store, day: number) => void> = {
  jtfStay: (store, day) => {
    if (day === 10) order(store, day, "deploy-guard");
  },
  jtfRecall: (store, day) => {
    if (day === 10) order(store, day, "deploy-guard");
    if (day === 30) order(store, day, "recall-the-guard");
  },
  federalStay: (store, day) => {
    if (day === 10) order(store, day, "deploy-guard");
    if (day === 25) order(store, day, "federalize-the-guard");
  },
  federalRecall: (store, day) => {
    if (day === 10) order(store, day, "deploy-guard");
    if (day === 25) order(store, day, "federalize-the-guard");
    if (day === 45) order(store, day, "recall-the-guard");
  },
  contractLapse: (store, day) => {
    climb(store, day);
  },
  contractRenew: (store, day) => {
    climb(store, day);
    if (renewalOpen(store)) order(store, day, "renew-the-contract");
  },
  fullLine: (store, day) => {
    climb(store, day);
    if (day === 55) order(store, day, "lmb-runs-the-block");
  },
};

console.log("\n## Paths - recall, renewal, the Guard's own command (aftermath to D120)\n");
console.log(
  "| policy | seed | first end | integrity min-max D40+ | events fired | rank | trust end | strain end | deaths |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [policyName, policy] of Object.entries(PATHS)) {
  for (const seed of SEEDS) {
    const store = createSandboxStore({ seed: () => seed });
    store.getState().start({ ...PRESETS.canon, seed });
    // Exact day counts: an order must not auto-advance the clock in a measurement.
    store.getState().hold();
    let firstEnd = "none";
    let integrityMin = 100;
    let integrityMax = 0;
    for (let day = 0; day <= PATH_DAYS; day++) {
      policy(store, day);
      const state = store.getState();
      if (state.runEnd !== null && firstEnd === "none") firstEnd = `D${state.day} ${state.runEnd}`;
      if (day >= 40) {
        const integrity = commandIntegrityOf({
          strain: state.config.strain ?? 0,
          trustGovernment: state.config.trustGovernment ?? 0.5,
          guardStrength: activeModifiers(state.config, state.day).guardDeployment ?? 0,
        }).value;
        integrityMin = Math.min(integrityMin, integrity);
        integrityMax = Math.max(integrityMax, integrity);
      }
      if (day < PATH_DAYS) store.getState().advanceDays(1);
    }
    const end = store.getState();
    const fired = WATCHED_EVENTS.filter((id) => end.events.some((event) => event.id === id));
    const stats = runStats({
      history: end.history,
      tree: PATCH_TREE,
      directives: ordersOf(end.resolutions),
      events: end.events,
      config: end.config,
    });
    const ranking = runRanking({
      stats,
      config: end.config,
      population: PATCH_TREE.nodes.get("WORLD")?.population ?? 1,
    });
    const snapshot = end.history.at(end.day);
    const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
    const trust = Math.min(end.config.trustGovernment ?? 0.5, end.config.trustPublicHealth ?? 0.5);
    console.log(
      `| ${policyName} | ${seed} | ${firstEnd} | ${integrityMin}-${integrityMax} | ${fired.length === 0 ? "none" : fired.join(", ")} | ${ranking.rank} (${ranking.score}) | ${(trust * 100).toFixed(0)}% | ${Math.round(end.config.strain ?? 0)} | ${Math.round(k?.deaths ?? 0)} |`,
    );
  }
}
