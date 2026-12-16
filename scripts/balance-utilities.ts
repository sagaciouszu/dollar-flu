import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { OutbreakEngine } from "@/sim/engine";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, InterventionKind } from "@/sim/types";
import { UTILITY_SYSTEMS, type UtilityRung, type UtilitySystemId } from "@/sim/utilities";

const SEEDS = [7, 42, 1234];
const DAYS = 365;
const ORDER_DAY = 140;
const SAMPLE_DAYS = [150, 180, 365];
const ORDER_DURATION: Record<string, number> = {
  utilityRepair: 12,
  utilityRequisition: 10,
  mutualAid: 20,
};
const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

interface Sample {
  active: number;
  deaths: number;
  load: number;
  contact: number;
  capacity: number;
  rungs: Record<UtilitySystemId, UtilityRung>;
  integrity: Record<UtilitySystemId, number>;
  pressure: Record<UtilitySystemId, number>;
}

interface RunResult {
  first: Record<UtilitySystemId, Partial<Record<UtilityRung, number>>>;
  samples: Record<number, Sample>;
  events: Record<string, number>;
  peakLoad: number;
  peakActive: number;
}

const UTILITY_EVENT_IDS = [
  "grid-warning",
  "heat-warning",
  "water-warning",
  "power-crisis",
  "heating-crisis",
  "plumbing-crisis",
  "grid-restored",
];

function run(seed: number, kind?: InterventionKind): RunResult {
  const order: Intervention[] = kind
    ? [{ kind, startDay: ORDER_DAY, endDay: ORDER_DAY + ORDER_DURATION[kind], strength: 1 }]
    : [];
  const engine = new OutbreakEngine(tree, {
    ...PRESETS.canon,
    seed,
    interventions: [...PRESETS.canon.interventions, ...order],
  });
  const first = {} as RunResult["first"];
  for (const id of UTILITY_SYSTEMS) first[id] = {};
  const samples: Record<number, Sample> = {};
  let peakLoad = 0;
  let peakActive = 0;
  for (let day = 1; day <= DAYS; day++) {
    engine.runTo(day);
    const reading = engine.utilities();
    const snapshot = engine.snapshot();
    const us = snapshot.aggregates.get("US");
    const world = snapshot.aggregates.get("WORLD");
    const capacity = engine.eventCapacity("US", day);
    const load = capacity > 0 && us ? us.h / capacity : 0;
    const active =
      world === undefined
        ? 0
        : world.e.reduce((a, v) => a + v, 0) + world.i.reduce((a, v) => a + v, 0) + world.h;
    peakLoad = Math.max(peakLoad, load);
    peakActive = Math.max(peakActive, active);
    for (const id of UTILITY_SYSTEMS) {
      const rung = reading.systems[id].rung;
      if (first[id][rung] === undefined) first[id][rung] = day;
    }
    if (SAMPLE_DAYS.includes(day)) {
      const rungs = {} as Record<UtilitySystemId, UtilityRung>;
      const integrity = {} as Record<UtilitySystemId, number>;
      const pressure = {} as Record<UtilitySystemId, number>;
      for (const id of UTILITY_SYSTEMS) {
        rungs[id] = reading.systems[id].rung;
        integrity[id] = reading.systems[id].integrity;
        pressure[id] = reading.systems[id].pressure;
      }
      samples[day] = {
        active,
        deaths: us?.d ?? 0,
        load,
        contact: reading.contactMultiplier,
        capacity: reading.capacityMultiplier,
        rungs,
        integrity,
        pressure,
      };
    }
  }
  const events: Record<string, number> = {};
  for (const record of engine.events()) {
    if (UTILITY_EVENT_IDS.includes(record.id)) events[record.id] = (events[record.id] ?? 0) + 1;
  }
  return { first, samples, events, peakLoad, peakActive };
}

const policies: { name: string; kind?: InterventionKind }[] = [
  { name: "none" },
  { name: "utilityRepair", kind: "utilityRepair" },
  { name: "utilityRequisition", kind: "utilityRequisition" },
  { name: "mutualAid", kind: "mutualAid" },
];

interface Outcome {
  policy: string;
  seed: number;
  result: RunResult;
}

const outcomes: Outcome[] = [];
for (const policy of policies) {
  for (const seed of SEEDS)
    outcomes.push({ policy: policy.name, seed, result: run(seed, policy.kind) });
}

const pct = (value: number): string => (value * 100).toFixed(1) + "%";
const num = (value: number): string => Math.round(value).toLocaleString("en-US");
const mean = (values: number[]): number => values.reduce((a, v) => a + v, 0) / values.length;
const pick = (policy: string, day: number, field: (sample: Sample) => number): number =>
  mean(
    outcomes
      .filter((entry) => entry.policy === policy)
      .map((entry) => field(entry.result.samples[day])),
  );

console.log("## Baseline rung crossings (canon, passive, mean day over seeds)");
console.log("| system | strained | failing | down |");
console.log("| --- | --- | --- | --- |");
for (const id of UTILITY_SYSTEMS) {
  const cells = (["strained", "failing", "down"] as UtilityRung[]).map((rung) => {
    const days = outcomes
      .filter((entry) => entry.policy === "none")
      .map((entry) => entry.result.first[id][rung])
      .filter((day): day is number => day !== undefined);
    return days.length === 0 ? "-" : String(Math.round(mean(days))) + " (" + days.length + "/3)";
  });
  console.log("| " + id + " | " + cells.join(" | ") + " |");
}

for (const day of SAMPLE_DAYS) {
  console.log("\n## Day " + day + " (mean over seeds)");
  console.log(
    "| policy | active | US deaths | contact x | capacity x | power | heating | plumbing | peak load |",
  );
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const policy of policies) {
    const rung = (id: UtilitySystemId): string => {
      const counts = new Map<UtilityRung, number>();
      for (const entry of outcomes.filter((item) => item.policy === policy.name)) {
        const value = entry.result.samples[day].rungs[id];
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      return [...counts.entries()].map(([rungId, count]) => rungId + " " + count).join(", ");
    };
    console.log(
      "| " +
        [
          policy.name,
          num(pick(policy.name, day, (s) => s.active)),
          num(pick(policy.name, day, (s) => s.deaths)),
          pick(policy.name, day, (s) => s.contact).toFixed(3),
          pick(policy.name, day, (s) => s.capacity).toFixed(3),
          rung("power"),
          rung("heating"),
          rung("plumbing"),
          pct(
            mean(
              outcomes
                .filter((entry) => entry.policy === policy.name)
                .map((entry) => entry.result.peakLoad),
            ),
          ),
        ].join(" | ") +
        " |",
    );
  }
}

console.log("\n## One lever at a time: delta against the passive run (mean over seeds)");
console.log(
  "| order | day | active delta | deaths delta | contact delta | power integrity delta | heating integrity delta | plumbing integrity delta |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const policy of policies.slice(1)) {
  for (const day of SAMPLE_DAYS) {
    const activeDelta =
      pick(policy.name, day, (s) => s.active) - pick("none", day, (s) => s.active);
    const deathsDelta =
      pick(policy.name, day, (s) => s.deaths) - pick("none", day, (s) => s.deaths);
    const contactDelta =
      pick(policy.name, day, (s) => s.contact) - pick("none", day, (s) => s.contact);
    const integrity = (id: UtilitySystemId): string =>
      (
        pick(policy.name, day, (s) => s.integrity[id]) - pick("none", day, (s) => s.integrity[id])
      ).toFixed(3);
    console.log(
      "| " +
        [
          policy.name,
          day,
          num(activeDelta),
          num(deathsDelta),
          contactDelta.toFixed(4),
          integrity("power"),
          integrity("heating"),
          integrity("plumbing"),
        ].join(" | ") +
        " |",
    );
  }
}

console.log("\n## Guardrails");
const worstContact = Math.max(...outcomes.map((entry) => entry.result.samples[365].contact));
const worstCapacity = Math.min(...outcomes.map((entry) => entry.result.samples[365].capacity));
const earliestDown = Math.min(
  ...outcomes.flatMap((entry) =>
    UTILITY_SYSTEMS.map((id) => entry.result.first[id].down).filter(
      (day): day is number => day !== undefined,
    ),
  ),
);
console.log("| metric | value |");
console.log("| --- | --- |");
console.log("| worst contact multiplier at day 365 | " + worstContact.toFixed(3) + " |");
console.log("| worst capacity multiplier at day 365 | " + worstCapacity.toFixed(3) + " |");
console.log(
  "| earliest down crossing | " + (Number.isFinite(earliestDown) ? earliestDown : "never") + " |",
);

console.log("\n## Utility events fired over 365 days (sum over three seeds)");
console.log("| policy | " + UTILITY_EVENT_IDS.join(" | ") + " |");
console.log("| --- |" + UTILITY_EVENT_IDS.map(() => " --- |").join(""));
for (const policy of policies) {
  const counts = UTILITY_EVENT_IDS.map((id) =>
    String(
      outcomes
        .filter((entry) => entry.policy === policy.name)
        .reduce((sum, entry) => sum + (entry.result.events[id] ?? 0), 0),
    ),
  );
  console.log("| " + policy.name + " | " + counts.join(" | ") + " |");
}
