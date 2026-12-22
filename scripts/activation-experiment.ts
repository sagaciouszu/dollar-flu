/**
 * Activation experiment: does the start state change the shape of a canon run?
 *
 * The frame question: SHD agents activate under Directive 51 into a city that
 * has already failed, but canon starts at 10 infections on day 0. This script
 * runs canon passive for 90 days at four day-0 states (10, 500, 5000, and 5000
 * with lower starting trust), three seeds each, and then a containment policy
 * for a full 365 days at each state to see whether the "hold the line" endings
 * stay reachable. A report, not a gate.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/activation-experiment.ts
 */
import { kpis } from "@/lib/series";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const SEEDS = [7, 42, 1234];
type Store = ReturnType<typeof createSandboxStore>;
const STATES: Array<{ name: string; patch: Record<string, unknown> }> = [
  { name: "10 (today)", patch: { initialInfections: 10 } },
  { name: "500", patch: { initialInfections: 500 } },
  { name: "5000", patch: { initialInfections: 5000 } },
  {
    name: "5000 · low trust",
    patch: { initialInfections: 5000, trustGovernment: 0.18, trustPublicHealth: 0.32 },
  },
];

const issue = (store: Store, day: number, id: DirectiveId): void => {
  store.getState().issueDirective(id, { eventId: `act-${day}-${id}`, level: 2 });
};

console.log("| start | seed | deaths | trust end | peak active | peak load | condition |");
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const state of STATES) {
  for (const seed of SEEDS) {
    const store = createSandboxStore({ seed: () => seed });
    store.getState().start({ ...PRESETS.canon, seed, ...state.patch });
    let peakActive = 0;
    let peakLoad = 0;
    for (let day = 0; day < 90; day++) {
      const s = store.getState();
      const snapshot = s.history.at(s.day);
      if (snapshot) {
        const k = kpis(snapshot, "WORLD", s.config.params);
        peakActive = Math.max(peakActive, k.active);
        peakLoad = Math.max(peakLoad, k.capacity > 0 ? k.hospitalized / k.capacity : 0);
      }
      store.getState().advanceDays(1);
    }
    const end = store.getState();
    const snapshot = end.history.at(end.day);
    const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
    const trust = Math.min(end.config.trustGovernment ?? 0.5, end.config.trustPublicHealth ?? 0.5);
    console.log(
      `| ${state.name} | ${seed} | ${Math.round(k?.deaths ?? 0).toLocaleString("en-US")} | ${(trust * 100).toFixed(0)}% | ${Math.round(peakActive).toLocaleString("en-US")} | ${(peakLoad * 100).toFixed(0)}% | ${k?.conditionId ?? "-"} |`,
    );
  }
}

// Can the line still be held? The containment bundle, one seed, the full horizon.
console.log("\n| start | containment 365d | deaths | trust end | end reason |");
console.log("| --- | --- | --- | --- | --- |");
for (const state of STATES) {
  const seed = 42;
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS.canon, seed, ...state.patch });
  for (let day = 0; day <= 365; day++) {
    if (day === 2) issue(store, day, "isolate-cases");
    if (day === 4) issue(store, day, "limit-gatherings");
    if (day === 6) issue(store, day, "close-schools");
    if (day === 8) issue(store, day, "order-lockdown");
    if (day >= 10 && day % 15 === 0) issue(store, day, "public-address");
    if (store.getState().runEnd !== null) break;
    store.getState().advanceDays(1);
  }
  const end = store.getState();
  const snapshot = end.history.at(end.day);
  const k = snapshot ? kpis(snapshot, "WORLD", end.config.params) : null;
  const trust = Math.min(end.config.trustGovernment ?? 0.5, end.config.trustPublicHealth ?? 0.5);
  console.log(
    `| ${state.name} | D${end.day} | ${Math.round(k?.deaths ?? 0).toLocaleString("en-US")} | ${(trust * 100).toFixed(0)}% | ${end.runEnd?.reason ?? "still running"} |`,
  );
}
