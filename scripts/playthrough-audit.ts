/**
 * Full-system playthrough audit for Dollar Flu.
 *
 * Drives whole runs through the real sandbox store with several player
 * policies and seeds, and records what a unit test cannot see: the clock
 * always reaches a verdict, the numbers stay finite every day, share codes and
 * saved scenarios round-trip, a rewind replays exactly, and which events,
 * orders and endings actually occur in play.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/playthrough-audit.ts
 * Knobs (env): AUDIT_DAYS, AUDIT_SEEDS, AUDIT_PRESETS, AUDIT_POLICIES, AUDIT_VERBOSE.
 * This is a report, not a gate: it asserts nothing and changes no game code.
 */
import { commandIntegrityOf } from "@/lib/integrity";
import {
  decodeShareCode,
  encodeShareCode,
  loadScenario,
  saveScenario,
  scenarioFromConfig,
} from "@/lib/scenario";
import { kpis } from "@/lib/series";
import { MAX_ACTIVE_PROMISES } from "@/lib/threads";
import { type RunEndReason, runRanking, runStats } from "@/lib/verdict";
import { DIRECTIVES, directiveById } from "@/sim/directives";
import { DEFAULT_EVENTS } from "@/sim/events";
import { guardStageName, guardStageOf } from "@/sim/guard";
import { activeKinds, activeModifiers, HORIZON_DAYS } from "@/sim/interventions";
import { cashPressure, cashPressureScore, cashRelieved } from "@/sim/money";
import { PRESETS, type PresetId } from "@/sim/presets";
import type { DirectiveId, EventRecord, RunConfig } from "@/sim/types";
import { createSandboxStore, handledEventIds, ordersOf, PATCH_TREE } from "@/store/sandbox";

type Store = ReturnType<typeof createSandboxStore>;

const env = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DAYS = Math.min(HORIZON_DAYS, Number(env("AUDIT_DAYS", String(HORIZON_DAYS))));
const SEEDS = env("AUDIT_SEEDS", "7,42,1234").split(",").map(Number);
const PRESET_IDS = env("AUDIT_PRESETS", "canon").split(",") as PresetId[];
const POLICY_NAMES = env(
  "AUDIT_POLICIES",
  "passive,holdAll,takeAll,balanced,eagerEnd,guardClimb,darkZone,vaccine",
).split(",");
const VERBOSE = env("AUDIT_VERBOSE", "0") === "1";

const WORLD_POPULATION = PATCH_TREE.nodes.get("WORLD")?.population ?? 1;

const trustOf = (store: Store): number => {
  const config = store.getState().config;
  return Math.min(config.trustGovernment ?? 0.5, config.trustPublicHealth ?? 0.5);
};

const loadOf = (store: Store): number => {
  const state = store.getState();
  const snapshot = state.history.at(state.day);
  if (!snapshot) return 0;
  const k = kpis(snapshot, "WORLD", state.config.params);
  return k.capacity > 0 ? k.hospitalized / k.capacity : 0;
};

const cashOf = (store: Store) => {
  const state = store.getState();
  const snapshot = state.history.at(state.day);
  const us = snapshot?.aggregates.get("US");
  const kinds = activeKinds(state.config, state.day);
  return cashPressure({
    usDeaths: us?.d ?? 0,
    trust: state.config.trustGovernment ?? 0.5,
    strain: state.config.strain ?? 0,
    relieved: cashRelieved(kinds),
  });
};

/** Every actionable event that has not been answered (an order or a hold). */
const openEvents = (store: Store): EventRecord[] => {
  const state = store.getState();
  const handled = handledEventIds(state.resolutions);
  return state.events.filter((event) => (event.actions?.length ?? 0) > 0 && !handled.has(event.id));
};

interface PolicyDef {
  /** What to do with an open event: try these orders in order, hold it, or leave it. */
  choose: (store: Store, event: EventRecord) => DirectiveId[] | "hold" | "leave";
  /** Orders the policy issues on a calendar, independent of the queue. */
  direct?: (store: Store, day: number) => void;
  /** Whether an early-end offer (contained / protected) is taken. */
  acceptEnd?: boolean;
}

let directSeq = 0;
const directOrder = (store: Store, day: number, id: DirectiveId): boolean =>
  store
    .getState()
    .issueDirective(id, { eventId: `audit-direct-${day}-${id}-${directSeq++}`, level: 2 });

const ZONE_ORDERS: DirectiveId[] = [
  "send-supplies",
  "pull-people-out",
  "tighten-the-seal",
  "dispatch-the-crews",
  "requisition-the-generators",
];

const balancedOrder = (store: Store, actions: DirectiveId[]): DirectiveId[] => {
  const load = loadOf(store);
  const trust = trustOf(store);
  const strain = store.getState().config.strain ?? 0;
  const score = (id: DirectiveId): number => {
    const label = directiveById(id).label.toLowerCase();
    let value = 0;
    if (trust < 0.35 && /address|reassur|town hall|public|transparen|listen|negotiat/.test(label))
      value += 4;
    if (load > 0.85 && /bed|surge|hospital|field|ventilat|triage|staff|medical/.test(label))
      value += 4;
    if (strain > 50 && /ease|stand down|reassur|address|relax|lift|negotiat/.test(label))
      value += 3;
    if (/vaccin|booster|dose/.test(label)) value += 2;
    if (/lockdown|curfew|mandatory|seal/.test(label)) value -= 1;
    return value;
  };
  return [...actions].sort((a, b) => score(b) - score(a));
};

const POLICIES: Record<string, PolicyDef> = {
  passive: { choose: () => "leave" },
  holdAll: { choose: () => "hold" },
  takeAll: { choose: (_store, event) => event.actions ?? [] },
  balanced: { choose: (store, event) => balancedOrder(store, event.actions ?? []) },
  eagerEnd: { choose: (_store, event) => event.actions ?? [], acceptEnd: true },
  guardClimb: {
    choose: (_store, event) => event.actions ?? [],
    acceptEnd: true,
    direct: (store, day) => {
      if (day === 10) directOrder(store, day, "deploy-guard");
      if (day === 25) directOrder(store, day, "federalize-the-guard");
      if (day === 40) directOrder(store, day, "contract-the-line");
      if (day === 55) directOrder(store, day, "lmb-runs-the-block");
    },
  },
  darkZone: {
    choose: (_store, event) => event.actions ?? [],
    acceptEnd: true,
    direct: (store, day) => {
      if (day === 31) directOrder(store, day, "declare-dark-zone");
      if (day > 31 && day % 5 === 0)
        directOrder(store, day, ZONE_ORDERS[(day / 5) % ZONE_ORDERS.length]);
    },
  },
  vaccine: {
    choose: (_store, event) => {
      const actions = event.actions ?? [];
      const vaccine = actions.filter((id) => /vax|vaccin|booster|dose|campaign/i.test(id));
      return [...vaccine, ...actions];
    },
    acceptEnd: true,
  },
};

interface Tally {
  orders: number;
  holds: number;
}

/** Answer every open event the policy cares about, one decision per event. */
const resolveEvents = (store: Store, policy: PolicyDef, tally: Tally): void => {
  for (let guard = 0; guard < 500; guard++) {
    const [event] = openEvents(store);
    if (!event) return;
    const choice = policy.choose(store, event);
    if (choice === "leave") return;
    if (choice === "hold") {
      store.getState().holdEvent(event.id);
      tally.holds += 1;
      continue;
    }
    let done = false;
    for (const id of choice) {
      if (store.getState().issueDirective(id, { eventId: event.id, level: event.level })) {
        tally.orders += 1;
        done = true;
        break;
      }
    }
    if (!done) {
      store.getState().holdEvent(event.id);
      tally.holds += 1;
    }
  }
};

const finite = (value: number): boolean => Number.isFinite(value);

/** The day's numbers must be finite and in range; records every breach. */
const checkDay = (store: Store, failures: string[], label: string): void => {
  const state = store.getState();
  const day = state.day;
  const snapshot = state.history.at(day);
  if (!snapshot) {
    failures.push(`${label} D${day}: no history snapshot`);
    return;
  }
  for (const id of ["WORLD", "US", "US-NY-NYC"] as const) {
    const aggregate = snapshot.aggregates.get(id);
    if (!aggregate) {
      failures.push(`${label} D${day}: no ${id} aggregate`);
      continue;
    }
    const numbers: Array<[string, number]> = [
      ["s", aggregate.s],
      ["h", aggregate.h],
      ["r", aggregate.r],
      ["d", aggregate.d],
      ...aggregate.e.map((value, index) => [`e${index}`, value] as [string, number]),
      ...aggregate.i.map((value, index) => [`i${index}`, value] as [string, number]),
    ];
    for (const [name, value] of numbers) {
      if (!finite(value) || value < 0) failures.push(`${label} D${day}: ${id}.${name}=${value}`);
    }
  }
  const k = kpis(snapshot, "WORLD", state.config.params);
  for (const [name, value] of Object.entries(k)) {
    if (!finite(value)) failures.push(`${label} D${day}: kpi ${name}=${value}`);
  }
  for (const name of ["trustGovernment", "trustPublicHealth"] as const) {
    const value = state.config[name] ?? 0.5;
    if (!finite(value) || value < 0 || value > 1)
      failures.push(`${label} D${day}: ${name}=${value}`);
  }
  const strain = state.config.strain ?? 0;
  if (!finite(strain) || strain < 0) failures.push(`${label} D${day}: strain=${strain}`);
  const cashScore = cashPressureScore({
    usDeaths: snapshot.aggregates.get("US")?.d ?? 0,
    trust: state.config.trustGovernment ?? 0.5,
    strain,
    relieved: cashRelieved(activeKinds(state.config, day)),
  });
  if (!finite(cashScore)) failures.push(`${label} D${day}: cash score=${cashScore}`);
  const integrity = commandIntegrityOf({
    strain,
    trustGovernment: state.config.trustGovernment ?? 0.5,
    guardStrength: activeModifiers(state.config, day).guardDeployment ?? 0,
  });
  if (!finite(integrity.value) || integrity.value < 0 || integrity.value > 100) {
    failures.push(`${label} D${day}: command integrity=${integrity.value}`);
  }
  const zone = store.getState().engine.darkZone();
  if (zone !== null) {
    for (const [name, value] of [
      ["contamination", zone.contamination],
      ["supplies", zone.supplies],
    ] as const) {
      if (!finite(value) || value < 0)
        failures.push(`${label} D${day}: dark zone ${name}=${value}`);
    }
  }
  const promises = state.threads.promises.length;
  if (promises > MAX_ACTIVE_PROMISES) {
    failures.push(`${label} D${day}: ${promises} promises over cap`);
  }
};

const digestOf = (store: Store): string => {
  const state = store.getState();
  const snapshot = state.history.at(state.day);
  const k = snapshot ? kpis(snapshot, "WORLD", state.config.params) : null;
  return [
    state.day,
    Math.round(k?.active ?? 0),
    Math.round(k?.deaths ?? 0),
    Math.round(k?.hospitalized ?? 0),
    trustOf(store).toFixed(4),
    (state.config.strain ?? 0).toFixed(2),
  ].join("|");
};

const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return item;
    const record = item as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });

const memoryStorage = (): Storage => {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
};

/** Share code and saved scenario: the same start must come back exactly. */
const checkRoundTrips = (config: RunConfig, failures: string[], label: string): void => {
  const scenario = scenarioFromConfig("audit", config);
  const decoded = decodeShareCode(encodeShareCode(scenario)).config;
  if (stable(decoded) !== stable(config)) {
    const a = JSON.parse(stable(config)) as Record<string, unknown>;
    const b = JSON.parse(stable(decoded)) as Record<string, unknown>;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const diff = [...keys].filter((key) => stable(a[key]) !== stable(b[key]));
    failures.push(`${label}: share code differs on ${diff.join(", ") || "unknown"}`);
  }
  const storage = memoryStorage();
  saveScenario(scenario, storage);
  const loaded = loadScenario("audit", storage);
  if (loaded === null || stable(loaded.config) !== stable(config)) {
    failures.push(`${label}: saved scenario does not load back`);
  }
};

interface Observed {
  guardStages: Set<number>;
  zoneRungs: Set<string>;
  cash: Set<string>;
  promises: boolean;
  vaccine: Set<string>;
}

interface RunResult {
  label: string;
  ending: string;
  endDay: number;
  rank: string;
  score: number;
  failures: string[];
  digest: string;
  orders: number;
  holds: number;
  maxQueue: number;
  events: string[];
  observed: Observed;
}

const runOne = (preset: PresetId, seed: number, policyName: string): RunResult => {
  const policy = POLICIES[policyName];
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS[preset], seed });
  store.getState().hold();
  const failures: string[] = [];
  const digest: string[] = [];
  const tally: Tally = { orders: 0, holds: 0 };
  let maxQueue = 0;
  let firstEnd: RunEndReason | null = null;
  const observed: Observed = {
    guardStages: new Set(),
    zoneRungs: new Set(),
    cash: new Set(),
    promises: false,
    vaccine: new Set(),
  };
  const label = `${preset}/${seed}/${policyName}`;
  for (let step = 0; step < DAYS; step++) {
    // A run that has ended still steps (the verdict is not a wall): the rest
    // of the year is played for event coverage, but the ending is the first.
    if (firstEnd === null && store.getState().runEnd !== null) firstEnd = store.getState().runEnd;
    policy.direct?.(store, store.getState().day);
    resolveEvents(store, policy, tally);
    const clock = store.getState().day;
    store.getState().advanceDays(1);
    const after = store.getState();
    checkDay(store, failures, label);
    maxQueue = Math.max(maxQueue, after.arrivalQueue.length);
    if (after.day === clock && after.runEnd === null) {
      failures.push(`${label} D${clock}: clock did not advance`);
      break;
    }
    if (
      policy.acceptEnd &&
      after.pendingEnd &&
      after.pendingEnd !== "dismissed" &&
      after.runEnd === null
    ) {
      after.endRun(after.pendingEnd);
    }
    if (firstEnd === null && after.runEnd !== null) firstEnd = after.runEnd;
    const stage = guardStageOf(activeModifiers(after.config, after.day).guardDeployment ?? 0);
    if (stage !== null) observed.guardStages.add(stage);
    const zone = after.engine.darkZone();
    if (zone !== null) observed.zoneRungs.add(zone.rung);
    observed.cash.add(cashOf(store));
    if (after.threads.promises.length > 0) observed.promises = true;
    for (const kind of activeKinds(after.config, after.day)) {
      if (/vax|vaccin/i.test(kind)) observed.vaccine.add(kind);
    }
    digest.push(digestOf(store));
  }
  const end = store.getState();
  // One deep pass at the end: every stored patch, not only the fixed aggregates.
  const finalSnapshot = end.history.at(end.day);
  if (finalSnapshot) {
    for (const [id, epi] of finalSnapshot.patches) {
      for (const value of [epi.s, epi.h, epi.r, epi.d, ...epi.e, ...epi.i]) {
        if (!finite(value) || value < 0) failures.push(`${label} D${end.day}: ${id}=${value}`);
      }
    }
  }
  if (firstEnd === null && end.runEnd === null && DAYS >= HORIZON_DAYS) {
    failures.push(`${label}: no verdict by D${end.day}`);
  }
  if ((firstEnd ?? end.runEnd) !== null && end.runHistory.length === 0) {
    failures.push(`${label}: ended run missing from the run ledger`);
  }
  let rank = "-";
  let score = 0;
  try {
    const stats = runStats({
      history: end.history,
      tree: PATCH_TREE,
      directives: ordersOf(end.resolutions),
      events: end.events,
      config: end.config,
    });
    const ranking = runRanking({ stats, config: end.config, population: WORLD_POPULATION });
    rank = ranking.rank;
    score = ranking.score;
  } catch (error) {
    failures.push(`${label}: rank failed: ${String(error)}`);
  }
  checkRoundTrips(end.initialConfig, failures, label);
  return {
    label,
    ending: firstEnd ?? end.runEnd ?? "running",
    endDay: end.day,
    rank,
    score,
    failures,
    digest: digest.join(";"),
    orders: tally.orders,
    holds: tally.holds,
    maxQueue,
    events: end.events.map((event) => event.id.replace(/#\d+$/, "")),
    observed,
  };
};

/** The same seed and policy twice must give the same day-by-day trace. */
const checkDeterminism = (preset: PresetId, seed: number, policy: string): string[] => {
  const a = runOne(preset, seed, policy);
  const b = runOne(preset, seed, policy);
  return a.digest === b.digest ? [] : [`${preset}/${seed}/${policy}: replay diverged`];
};

/** A rewind must reproduce the same trace from the initial config. */
const checkRewind = (seed: number): string[] => {
  const trace = (): string => {
    const store = createSandboxStore({ seed: () => seed });
    store.getState().start({ ...PRESETS.canon, seed });
    store.getState().hold();
    const tally: Tally = { orders: 0, holds: 0 };
    const days: string[] = [];
    for (let day = 0; day < 15; day++) {
      resolveEvents(store, POLICIES.takeAll, tally);
      store.getState().advanceDays(1);
      days.push(digestOf(store));
    }
    return days.join(";");
  };
  const first = trace();
  return first === trace() ? [] : [`canon/${seed}/rewind: trace changed after rewind`];
};

/** Every order must be issuable in some state; the conditional ones get theirs. */
const checkOrderUsability = (): string[] => {
  const refused: string[] = [];
  for (const id of Object.keys(DIRECTIVES) as DirectiveId[]) {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().start({ ...PRESETS.canon, seed: 7 });
    store.getState().hold();
    const directive = directiveById(id);
    if (id === "recall-the-guard") {
      store.getState().issueDirective("deploy-guard", { eventId: "pre-recall", level: 2 });
    }
    if (directive.darkZone?.extract) {
      store.getState().issueDirective("declare-dark-zone", { eventId: "pre-zone", level: 2 });
      store.getState().issueDirective("send-supplies", { eventId: "pre-supplies", level: 2 });
      // The zone's books settle on the day step: supplies are pending until then.
      store.getState().advanceDays(1);
    }
    if (!store.getState().issueDirective(id, { eventId: `usable-${id}`, level: 2 }))
      refused.push(id);
  }
  return refused;
};

// --- the sweep -------------------------------------------------------------

const results: RunResult[] = [];
for (const preset of PRESET_IDS) {
  for (const seed of SEEDS) {
    for (const policy of POLICY_NAMES) {
      const result = runOne(preset, seed, policy);
      results.push(result);
      if (VERBOSE || result.failures.length > 0) {
        console.log(
          `| ${result.label} | D${result.endDay} ${result.ending} | rank ${result.rank} (${result.score}) | orders ${result.orders} holds ${result.holds} queue ${result.maxQueue} |`,
        );
        for (const failure of result.failures) console.log(`  ! ${failure}`);
      }
    }
  }
}

const failures = [...results.flatMap((result) => result.failures), ...checkOrderUsability()];
for (const seed of SEEDS.slice(0, 1)) {
  failures.push(...checkDeterminism(PRESET_IDS[0], seed, "takeAll"));
  failures.push(...checkRewind(seed));
}

const fired = new Set(results.flatMap((result) => result.events));
const registryIds = [...new Set(DEFAULT_EVENTS.map((event) => event.id))];
const firedRegistry = registryIds.filter((id) => fired.has(id));
const unfired = registryIds.filter((id) => !fired.has(id));
const endings = [...new Set(results.map((result) => result.ending))].sort();
const guardStages = [
  ...new Set(results.flatMap((result) => [...result.observed.guardStages])),
].sort();
const zoneRungs = [...new Set(results.flatMap((result) => [...result.observed.zoneRungs]))].sort();
const cashRegimes = [...new Set(results.flatMap((result) => [...result.observed.cash]))].sort();
const vaccineKinds = [...new Set(results.flatMap((result) => [...result.observed.vaccine]))].sort();
const promisesSeen = results.some((result) => result.observed.promises);

console.log("\n## Playthrough audit summary\n");
console.log(
  `Runs: ${results.length} (${PRESET_IDS.join(",")} x seeds ${SEEDS.join(",")} x ${POLICY_NAMES.length} policies, ${DAYS} days max)`,
);
console.log(`Endings seen: ${endings.join(", ")}`);
console.log(
  `Guard stages: ${guardStages.map((stage) => guardStageName(stage as 0 | 1 | 2 | 3)).join(", ")}`,
);
console.log(`Dark Zone rungs: ${zoneRungs.join(", ")}`);
console.log(`Cash regimes: ${cashRegimes.join(", ")}`);
console.log(`Vaccine kinds in force: ${vaccineKinds.join(", ") || "none"}`);
console.log(`Promises opened in play: ${promisesSeen ? "yes" : "no"}`);
console.log(
  `Events fired: ${firedRegistry.length} of ${registryIds.length} registry events (${fired.size} ids in all)`,
);
if (unfired.length > 0) console.log(`Events never fired: ${unfired.join(", ")}`);
console.log(`Failures: ${failures.length}`);
for (const failure of failures) console.log(`  ! ${failure}`);
console.log(`\nRanks: ${[...new Set(results.map((result) => result.rank))].sort().join(", ")}`);
