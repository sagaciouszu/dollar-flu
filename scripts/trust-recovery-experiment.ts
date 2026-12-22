/**
 * Trust recovery experiment: is the D42 containment collapse a trust-budget
 * artefact? A measurement only - no default changes.
 *
 * At the 5000-infection activation start, runs two policies (the titrated
 * containment bundle, and the Guard ladder) under three hypothetical passive
 * trust recoveries (numbers doc §5): none, 0.005/day and 0.01/day, applied to
 * both reservoirs only while strain is under 60. Reports the day the run ends
 * (or 120-day survival), trust floor and end, deaths, and whether the
 * 14-clear-day CONTAINED ending is reached.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/trust-recovery-experiment.ts
 */
import { kpis } from "@/lib/series";
import { resolveTrust } from "@/sim/resources";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const SEEDS = [7, 42, 1234];
const DAYS = 120;
type Store = ReturnType<typeof createSandboxStore>;
const RECOVERY: Record<string, number> = { A: 0, B: 0.005, C: 0.01 };

const issue = (store: Store, day: number, id: DirectiveId): void => {
  store.getState().issueDirective(id, { eventId: `tr-${day}-${id}`, level: 2 });
};
const trustOf = (store: Store): number => {
  const config = store.getState().config;
  return Math.min(resolveTrust(config, "contact"), resolveTrust(config, "medical"));
};
const POLICIES: Record<string, (store: Store, day: number) => void> = {
  containment: (store, day) => {
    if (day === 5) issue(store, day, "isolate-cases");
    if (day === 15) issue(store, day, "limit-gatherings");
    if (day === 25) issue(store, day, "close-schools");
    if (day === 35) issue(store, day, "order-lockdown");
    if (day >= 10 && trustOf(store) < 0.2 && day % 5 === 0) issue(store, day, "public-address");
  },
  guard: (store, day) => {
    if (day === 10) issue(store, day, "deploy-guard");
    if (day === 25) issue(store, day, "federalize-the-guard");
    if (day === 40) issue(store, day, "contract-the-line");
    if (day === 55) issue(store, day, "lmb-runs-the-block");
  },
};

console.log(
  "| policy | recovery | seed | ended | reason | trust floor | trust end | deaths | contained |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [policyName, policy] of Object.entries(POLICIES)) {
  for (const [variant, rate] of Object.entries(RECOVERY)) {
    for (const seed of SEEDS) {
      const store = createSandboxStore({ seed: () => seed });
      store.getState().start({ ...PRESETS.canon, seed });
      let floor = 1;
      for (let day = 0; day <= DAYS; day++) {
        if (store.getState().runEnd !== null) break;
        policy(store, day);
        const state = store.getState();
        if (rate > 0 && (state.config.strain ?? 0) < 60) {
          const government = Math.min(1, resolveTrust(state.config, "contact") + rate);
          const publicHealth = Math.min(1, resolveTrust(state.config, "medical") + rate);
          state.engine.setTrustReservoir("government", government);
          state.engine.setTrustReservoir("publicHealth", publicHealth);
        }
        floor = Math.min(floor, trustOf(store));
        store.getState().advanceDays(1);
      }
      const end = store.getState();
      const snapshot = end.history.at(end.day);
      const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
      console.log(
        `| ${policyName} | ${variant} (${rate}/d) | ${seed} | D${end.day} | ${end.runEnd ?? "survived"} | ${(floor * 100).toFixed(0)}% | ${(trustOf(store) * 100).toFixed(0)}% | ${Math.round(k?.deaths ?? 0).toLocaleString("en-US")} | ${end.runEnd === "contained" ? "YES" : "no"} |`,
      );
    }
  }
}
