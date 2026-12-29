/**
 * Deterministic balance sweep for Dollar Flu.
 *
 * Runs several player policies over fixed seeds and prints the metrics in the
 * balance contract: first day at 80% hospital load, first civil-unrest event,
 * trust floor and end, deaths and peak active. It also checks the two
 * invariants that do not need a playtest: a single directive's contact
 * reduction cap, and whether trust recovers from 0.25 with two orders.
 *
 * Run: ~/.bun/bin/bun run scripts/balance-sweep.ts
 * This is a report, not a gate: it changes nothing and asserts nothing.
 */
import { kpis } from "@/lib/series";
import { DIRECTIVES } from "@/sim/directives";
import { combinedModifier } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";
import { RunSweep, RunResult } from "./runSweep";

const UNREST_IDS = new Set([
  "unrest",
  "protest",
  "protest-unrest",
  "civil-unrest",
  "confidence-falters",
]);

type Store = ReturnType<typeof createSandboxStore>;

const POLICIES: Record<string, (store: Store, day: number) => void> = {
  passive: () => {},
  holdAll: (store) => {
    const event = [...store.getState().events]
      .reverse()
      .find(
        (event) =>
          (event.actions?.length ?? 0) > 0 &&
          !store.getState().directives.some((entry) => entry.eventId === event.id) &&
          !store.getState().heldEvents.has(event.id),
      );
    if (event) store.getState().holdEvent(event.id);
  },
  balanced: (store, day) => {
    if (day % 5 !== 0) return;
    const state = store.getState();
    const trust = Math.min(
      state.config.trustGovernment ?? 0.5,
      state.config.trustPublicHealth ?? 0.5,
    );
    if (trust < 0.35) {
      state.issueDirective("public-address", { eventId: `sweep-address-${day}`, level: 2 });
    } else if (
      kpis(state.history.at(state.day), "WORLD", state.config.params).capacity > 0 &&
      kpis(state.history.at(state.day), "WORLD", state.config.params).hospitalized /
        kpis(state.history.at(state.day), "WORLD", state.config.params).capacity >
        0.85
    ) {
      state.issueDirective("surge-beds", { eventId: `sweep-surge-${day}`, level: 2 });
    } else if ((state.config.strain ?? 0) > 50) {
      state.issueDirective("address-city-major", { eventId: `sweep-major-${day}`, level: 2 });
    } else if (day % 15 === 0) {
      state.issueDirective("isolate-cases", { eventId: `sweep-iso-${day}`, level: 2 });
    }
  },
  lockdownOnly: (store, day) => {
    if (day === 2)
      store.getState().issueDirective("order-lockdown", { eventId: "sweep-lockdown", level: 2 });
  },
  guard: (store, day) => {
    if (day === 10)
      store.getState().issueDirective("deploy-guard", { eventId: "sweep-guard", level: 2 });
  },
};

interface RunResult {
  seed: number;
  policy: string;
  firstLoad80: number | null;
  peakLoad: number;
  firstUnrest: number | null;
  trustMin: number;
  trustEnd: number;
  deaths: number;
  peakActive: number;
}

function run(
  seed: number,
  policyName: string,
  presetId: keyof typeof PRESETS,
  days = 60,
): RunResult {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS[presetId], seed });
  const policy = POLICIES[policyName];
  let firstLoad80: number | null = null;
  let peakLoad = 0;
  let firstUnrest: number | null = null;
  let trustMin = 1;
  let peakActive = 0;
  for (let day = 0; day <= days; day++) {
    policy(store, day);
    const state = store.getState();
    const load =
      kpis(state.history.at(state.day), "WORLD", state.config.params).capacity > 0
        ? kpis(state.history.at(state.day), "WORLD", state.config.params).hospitalized /
          kpis(state.history.at(state.day), "WORLD", state.config.params).capacity
        : 0;
    peakLoad = Math.max(peakLoad, load);
    if (firstLoad80 === null && load >= 0.8) firstLoad80 = day;
    const snapshot = state.history.at(state.day);
    const active = snapshot ? kpis(snapshot, "WORLD", state.config.params).active : 0;
    peakActive = Math.max(peakActive, active);
    const trust = Math.min(
      state.config.trustGovernment ?? 0.5,
      state.config.trustPublicHealth ?? 0.5,
    );
    trustMin = Math.min(trustMin, trust);
    if (
      firstUnrest === null &&
      state.events.some((event) => UNREST_IDS.has(event.id) && event.day <= day)
    ) {
      firstUnrest = state.events.find((event) => UNREST_IDS.has(event.id))?.day ?? day;
    }
    if (day < days) store.getState().advanceDays(1);
  }
  const end = store.getState();
  const finalSnapshot = end.history.at(end.day);
  return {
    seed,
    policy: `${presetId}/${policyName}`,
    firstLoad80,
    peakLoad,
    firstUnrest,
    trustMin,
    trustEnd: Math.min(end.config.trustGovernment ?? 0.5, end.config.trustPublicHealth ?? 0.5),
    deaths: finalSnapshot ? kpis(finalSnapshot, "WORLD", end.config.params).deaths : 0,
    peakActive,
  };
}

const results: RunResult[] = [];
for (const presetId of ["canon", "smallpox-realistic", "mild"] as const) {
  for (const policy of ["passive", "balanced"]) {
    for (const seed of [7, 42, 1234])
      results.push(run(seed, policy, presetId, presetId === "canon" ? 60 : 240));
  }
}

const pct = (value: number) => `${(value * 100).toFixed(0)}%`;
const cell = (value: number | null) => (value === null ? "-" : String(value));
console.log(
  "| policy | seed | load80 | peak load | unrest | trust min | trust end | deaths | peak active |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const r of results) {
  console.log(
    "| " +
      [
        r.policy,
        r.seed,
        cell(r.firstLoad80),
        pct(r.peakLoad),
        cell(r.firstUnrest),
        pct(r.trustMin),
        pct(r.trustEnd),
        Math.round(r.deaths),
        Math.round(r.peakActive),
      ].join(" | ") +
      " |",
  );
}

// Invariant: no single directive cuts contacts by more than 55%.
const base = PRESETS.canon;
console.log("\nSingle-directive contact reduction:");
for (const directive of Object.values(DIRECTIVES)) {
  const config = {
    ...base,
    interventions: [
      { kind: directive.intervention.kind, startDay: 0, strength: directive.intervention.strength },
    ],
  };
  const cut = 1 - combinedModifier(config, 1);
  console.log(`  ${directive.id.padEnd(24)}${pct(cut)}${cut > 0.55 ? "  OVER CAP" : ""}`);
}

// Recovery: from an artificially low trust, two calming orders should help.
const recovery = createSandboxStore({ seed: () => 7 });
recovery.getState().start({ ...PRESETS.canon, trustGovernment: 0.25, trustPublicHealth: 0.25 });
const before = recovery.getState().config.trustGovernment ?? 0.25;
recovery.getState().issueDirective("public-address", { eventId: "recover-1", level: 2 });
recovery.getState().issueDirective("address-city-major", { eventId: "recover-2", level: 2 });
const after = recovery.getState().config.trustGovernment ?? 0.25;
console.log(`\nRecovery from 25% trust with two orders: ${pct(before)} -> ${pct(after)}`);
