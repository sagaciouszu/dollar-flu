/**
 * Ending reachability sweep for Dollar Flu.
 *
 * Drives whole canon runs through the real sandbox store and accepts the
 * game's own early-end offers (CONTAINED after fourteen clear days,
 * PROTECTED above the coverage threshold) under several policies, so the
 * question "can a run end as a win" is answered by play, not by inspection.
 * It is the B20 sweep after passive trust recovery was adopted.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/ending-reachability.ts
 * Knobs: END_SWEEP_SEEDS (default 7,42,1234), END_SWEEP_DAYS, END_SWEEP_POLICIES.
 * This is a report, not a gate: it asserts nothing.
 */
import { kpis } from "@/lib/series";
import { directiveById, directiveCost } from "@/sim/directives";
import { HORIZON_DAYS } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import type { EventRecord } from "@/sim/types";
import { createSandboxStore, handledEventIds } from "@/store/sandbox";

type Store = ReturnType<typeof createSandboxStore>;

const SEEDS = (process.env.END_SWEEP_SEEDS ?? "7,42,1234").split(",").map(Number);
const DAYS = Math.min(HORIZON_DAYS, Number(process.env.END_SWEEP_DAYS ?? HORIZON_DAYS));

const POLICIES = (
  process.env.END_SWEEP_POLICIES ?? "passive,holdAll,takeAll,takeAllEnd,balancedEnd,softEnd"
).split(",");

/** Accept an early-end offer? Only the policies that end a run on a win do. */
const acceptsEnd = (policy: string): boolean => policy.endsWith("End");

const openEvents = (store: Store): EventRecord[] => {
  const state = store.getState();
  const handled = handledEventIds(state.resolutions);
  return state.events.filter((event) => (event.actions?.length ?? 0) > 0 && !handled.has(event.id));
};

const loadOf = (store: Store): number => {
  const state = store.getState();
  const snapshot = state.history.at(state.day);
  if (!snapshot) return 0;
  const k = kpis(snapshot, "WORLD", state.config.params);
  return k.capacity > 0 ? k.hospitalized / k.capacity : 0;
};

const answer = (store: Store, event: EventRecord, policy: string): void => {
  const state = store.getState();
  const action = event.actions?.[0];
  if (policy.startsWith("passive")) return;
  if (policy.startsWith("holdAll") || !action) {
    state.holdEvent(event.id);
    return;
  }
  // takeAll and its ending variant sign the first order; balanced holds when
  // the street is strained or the desk is out of trust.
  const balanced = policy.startsWith("balanced");
  if (balanced && (loadOf(store) > 0.8 || (state.config.strain ?? 0) > 55)) {
    state.holdEvent(event.id);
    return;
  }
  // soft signs only the cheap measures, keeping strain under the recovery line.
  if (policy.startsWith("soft") && directiveCost(directiveById(action)).strain > 4) {
    state.holdEvent(event.id);
    return;
  }
  if (!state.issueDirective(action, { eventId: event.id, level: 2 })) {
    state.holdEvent(event.id);
  }
};

const runOne = (seed: number, policy: string) => {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS.canon, seed });
  for (let day = 0; day < DAYS; day++) {
    const state = store.getState();
    if (state.pendingEnd !== null && state.pendingEnd !== "dismissed" && acceptsEnd(policy)) {
      state.endRun(state.pendingEnd);
    }
    for (const event of openEvents(store)) answer(store, event, policy);
    store.getState().stepOnce();
    if (store.getState().runEnd !== null) break;
  }
  const end = store.getState().runEnd ?? "open";
  const final = store.getState();
  return {
    end,
    day: final.day,
    trust: resolveTrust(final.config, "contact"),
    strain: final.config.strain ?? 0,
    load: loadOf(store),
  };
};

const tally = new Map<string, string[]>();
for (const seed of SEEDS) {
  for (const policy of POLICIES) {
    const { end, day, trust, strain, load } = runOne(seed, policy);
    const key = `${policy} seed ${seed}: ${end} at D${day} · trust ${(trust * 100).toFixed(0)}% · strain ${strain.toFixed(0)} · load ${(load * 100).toFixed(0)}%`;
    console.log(key);
    const list = tally.get(end) ?? [];
    list.push(`${policy}/${seed}`);
    tally.set(end, list);
  }
}
console.log("---");
for (const [end, runs] of [...tally.entries()].sort()) {
  console.log(`${end}: ${runs.length} (${runs.join(", ")})`);
}
