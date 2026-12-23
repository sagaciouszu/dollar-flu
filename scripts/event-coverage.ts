/**
 * Event coverage census for Dollar Flu.
 *
 * Drives whole canon runs through the real sandbox store with three simple
 * policies (alternate an order and a hold, hold everything, take every first
 * order) and records which registry events ever fire. It is the unblocked half of the
 * playthrough audit: no trust-recovery decision is needed to see what fires,
 * and the trust-gated events that cannot fire yet are named as such.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/event-coverage.ts
 * Knobs: CENSUS_SEEDS (default 7,42,1234), CENSUS_POLICIES (default
 * alternate,holdAll,takeAll), CENSUS_DAYS (default the horizon).
 * This is a report, not a gate: it changes nothing and asserts nothing.
 */
import { DEFAULT_EVENTS } from "@/sim/events";
import { HORIZON_DAYS } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { createSandboxStore, handledEventIds } from "@/store/sandbox";

type Store = ReturnType<typeof createSandboxStore>;

const SEEDS = (process.env.CENSUS_SEEDS ?? "7,42,1234").split(",").map(Number);
const POLICIES = (process.env.CENSUS_POLICIES ?? "alternate,holdAll,takeAll").split(",");
const DAYS = Math.min(HORIZON_DAYS, Number(process.env.CENSUS_DAYS ?? HORIZON_DAYS));

/** Every actionable event that has not been answered (an order or a hold). */
const openEvents = (store: Store): EventRecord[] => {
  const state = store.getState();
  const handled = handledEventIds(state.resolutions);
  return state.events.filter((event) => (event.actions?.length ?? 0) > 0 && !handled.has(event.id));
};

/** Answer one file: hold it, take its first order, or alternate by day. */
const answer = (store: Store, event: EventRecord, day: number, policy: string): void => {
  const state = store.getState();
  const action = event.actions?.[0];
  if (policy === "holdAll" || !action) {
    state.holdEvent(event.id);
    return;
  }
  const wanted = policy === "takeAll" || (day + event.id.length) % 3 !== 0;
  if (!wanted || !state.issueDirective(action, { eventId: event.id, level: 2 })) {
    state.holdEvent(event.id);
  }
};

const runOne = (seed: number, policy: string): { seen: Set<string>; endings: Set<string> } => {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS.canon, seed });
  const seen = new Set<string>();
  const endings = new Set<string>();
  for (let day = 0; day < DAYS; day++) {
    for (const event of openEvents(store)) answer(store, event, day, policy);
    store.getState().stepOnce();
    for (const event of store.getState().events) seen.add(event.id);
    const end = store.getState().runEnd;
    if (end) endings.add(end);
    // The horizon is the last day; nothing after it can add a new day.
    if (store.getState().day >= HORIZON_DAYS) break;
  }
  return { seen, endings };
};

const registry = new Set(DEFAULT_EVENTS.map((event) => event.id));
const seen = new Set<string>();
const endings = new Set<string>();
for (const seed of SEEDS) {
  for (const policy of POLICIES) {
    const result = runOne(seed, policy);
    for (const id of result.seen) seen.add(id);
    for (const end of result.endings) endings.add(end);
  }
}

const unobserved = [...registry].filter((id) => !seen.has(id)).sort();
const trustGated = unobserved.filter(
  (id) => id.startsWith("gov-trust-recovers") || id.startsWith("ph-trust-recovers"),
);
console.log(
  `registry ${registry.size} events · observed ${registry.size - unobserved.length} · unobserved ${unobserved.length}`,
);
console.log(`endings reached: ${[...endings].sort().join(", ") || "none"}`);
if (trustGated.length > 0) {
  console.log(
    `waiting on the trust-recovery card (${trustGated.length}): ${trustGated.join(", ")}`,
  );
}
const rest = unobserved.filter((id) => !trustGated.includes(id));
if (rest.length > 0) console.log(`unobserved otherwise (${rest.length}): ${rest.join(", ")}`);
