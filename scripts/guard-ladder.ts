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
import { kpis } from "@/lib/series";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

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
