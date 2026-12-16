import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { OutbreakEngine } from "@/sim/engine";
import { PRESETS } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, InterventionKind } from "@/sim/types";
import { UTILITY_SYSTEMS, type UtilityRung, type UtilitySystemId } from "@/sim/utilities";

const SEEDS = (process.env.SWEEP_SEEDS ?? "7,42,1234").split(",").map(Number);
const DAYS = 365;
const ORDER_DAY = Number(process.env.SWEEP_ORDER_DAY ?? 140);
const ORDER_DURATION: Record<string, number> = {
  utilityRepair: 12,
  utilityRequisition: 10,
  mutualAid: 20,
};
const RUNGS: UtilityRung[] = ["nominal", "strained", "failing", "down"];
const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

interface DaySample {
  active: number;
  deaths: number;
  contact: number;
  capacity: number;
  integrity: Record<UtilitySystemId, number>;
  rung: Record<UtilitySystemId, UtilityRung>;
}

interface Run {
  days: DaySample[];
  events: Record<string, number>;
}

function run(seed: number, kind?: InterventionKind): Run {
  const order: Intervention[] = kind
    ? [{ kind, startDay: ORDER_DAY, endDay: ORDER_DAY + ORDER_DURATION[kind], strength: 1 }]
    : [];
  const engine = new OutbreakEngine(tree, {
    ...PRESETS.canon,
    seed,
    interventions: [...PRESETS.canon.interventions, ...order],
  });
  const days: DaySample[] = [];
  for (let day = 1; day <= DAYS; day++) {
    engine.runTo(day);
    const reading = engine.utilities();
    const snapshot = engine.snapshot();
    const us = snapshot.aggregates.get("US");
    const world = snapshot.aggregates.get("WORLD");
    const active =
      world === undefined
        ? 0
        : world.e.reduce((a, v) => a + v, 0) + world.i.reduce((a, v) => a + v, 0) + world.h;
    const integrity = {} as Record<UtilitySystemId, number>;
    const rung = {} as Record<UtilitySystemId, UtilityRung>;
    for (const id of UTILITY_SYSTEMS) {
      integrity[id] = reading.systems[id].integrity;
      rung[id] = reading.systems[id].rung;
    }
    days.push({
      active,
      deaths: us?.d ?? 0,
      contact: reading.contactMultiplier,
      capacity: reading.capacityMultiplier,
      integrity,
      rung,
    });
  }
  const events: Record<string, number> = {};
  for (const record of engine.events()) events[record.id] = (events[record.id] ?? 0) + 1;
  return { days, events };
}

const rungIndex = (rung: UtilityRung): number => RUNGS.indexOf(rung);
const atLeast = (rung: UtilityRung, target: UtilityRung): boolean =>
  rungIndex(rung) >= rungIndex(target);
const mean = (values: number[]): number => values.reduce((a, v) => a + v, 0) / values.length;
const pct = (value: number): string => (value * 100).toFixed(1) + "%";

function firstDay(runResult: Run, id: UtilitySystemId, target: UtilityRung): number | undefined {
  const index = runResult.days.findIndex((sample) => atLeast(sample.rung[id], target));
  return index === -1 ? undefined : index + 1;
}

function longestDown(runResult: Run, id: UtilitySystemId): number {
  let longest = 0;
  let current = 0;
  for (const sample of runResult.days) {
    if (sample.rung[id] === "down") {
      current += 1;
      longest = Math.max(longest, current);
    } else current = 0;
  }
  return longest;
}

function daysIn(runResult: Run, id: UtilitySystemId, rung: UtilityRung): number {
  return runResult.days.filter((sample) => sample.rung[id] === rung).length;
}

const policies: { name: string; kind?: InterventionKind }[] = [
  { name: "none" },
  { name: "utilityRepair", kind: "utilityRepair" },
  { name: "utilityRequisition", kind: "utilityRequisition" },
  { name: "mutualAid", kind: "mutualAid" },
];

const runs = new Map<string, Run>();
for (const seed of SEEDS) {
  for (const policy of policies) runs.set(policy.name + ":" + seed, run(seed, policy.kind));
}

console.log("## Passive ladder (mean over seeds " + SEEDS.join(", ") + ")");
console.log(
  "| system | strained | failing | down | days nominal | days strained | days failing | days down | longest down | integrity d180 | integrity d365 |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const id of UTILITY_SYSTEMS) {
  const passive = SEEDS.map((seed) => runs.get("none:" + seed) as Run);
  const first = (target: UtilityRung): string => {
    const days = passive
      .map((entry) => firstDay(entry, id, target))
      .filter((day): day is number => day !== undefined);
    return days.length === 0
      ? "never"
      : String(Math.round(mean(days))) + " (" + days.length + "/" + SEEDS.length + ")";
  };
  const daysFor = (rung: UtilityRung): string =>
    mean(passive.map((entry) => daysIn(entry, id, rung))).toFixed(0);
  console.log(
    "| " +
      id +
      " | " +
      first("strained") +
      " | " +
      first("failing") +
      " | " +
      first("down") +
      " | " +
      daysFor("nominal") +
      " | " +
      daysFor("strained") +
      " | " +
      daysFor("failing") +
      " | " +
      daysFor("down") +
      " | " +
      mean(passive.map((entry) => longestDown(entry, id))).toFixed(0) +
      " | " +
      mean(passive.map((entry) => entry.days[179].integrity[id])).toFixed(3) +
      " | " +
      mean(passive.map((entry) => entry.days[364].integrity[id])).toFixed(3) +
      " |",
  );
}

console.log(
  "\n## Order effects (mean over seeds, paired against the passive run of the same seed)",
);
console.log(
  "| order | peak active cut (day) | window | day-180 active cut | day-180 deaths cut | day-180 contact delta | day-365 active cut | day-365 deaths cut | down days saved | grid-restored |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const policy of policies.slice(1)) {
  const pairs = SEEDS.map((seed) => ({
    passive: runs.get("none:" + seed) as Run,
    ordered: runs.get(policy.name + ":" + seed) as Run,
  }));
  let peak = 0;
  let peakDay = 0;
  for (const pair of pairs) {
    for (let index = ORDER_DAY - 1; index < ORDER_DAY + 21; index++) {
      const cut =
        (pair.passive.days[index].active - pair.ordered.days[index].active) /
        Math.max(1, pair.passive.days[index].active);
      if (cut > peak) {
        peak = cut;
        peakDay = index + 1;
      }
    }
  }
  const activeCut = (day: number): string =>
    pct(
      mean(
        pairs.map(
          (pair) =>
            (pair.ordered.days[day - 1].active - pair.passive.days[day - 1].active) /
            Math.max(1, pair.passive.days[day - 1].active),
        ),
      ),
    );
  const deathsCut = (day: number): string =>
    pct(
      mean(
        pairs.map(
          (pair) =>
            (pair.ordered.days[day - 1].deaths - pair.passive.days[day - 1].deaths) /
            Math.max(1, pair.passive.days[day - 1].deaths),
        ),
      ),
    );
  const contact = (day: number): string =>
    mean(
      pairs.map((pair) => pair.ordered.days[day - 1].contact - pair.passive.days[day - 1].contact),
    ).toFixed(3);
  const downDaysSaved = mean(
    pairs.map((pair) =>
      UTILITY_SYSTEMS.reduce(
        (sum, id) => sum + daysIn(pair.passive, id, "down") - daysIn(pair.ordered, id, "down"),
        0,
      ),
    ),
  );
  console.log(
    "| " +
      policy.name +
      " | " +
      pct(peak) +
      " (" +
      peakDay +
      ") | days " +
      ORDER_DAY +
      "-" +
      (ORDER_DAY + 21) +
      " | " +
      activeCut(180) +
      " | " +
      deathsCut(180) +
      " | " +
      contact(180) +
      " | " +
      activeCut(365) +
      " | " +
      deathsCut(365) +
      " | " +
      downDaysSaved.toFixed(1) +
      " | " +
      mean(pairs.map((pair) => pair.ordered.events["grid-restored"] ?? 0)).toFixed(1) +
      " |",
  );
}

console.log("\n## Window detail (mean over seeds; window = the order's own active days)");
console.log(
  "| order | window | mean active cut in window | contact delta at window end | power integrity delta | heating integrity delta | plumbing integrity delta |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const policy of policies.slice(1)) {
  const pairs = SEEDS.map((seed) => ({
    passive: runs.get("none:" + seed) as Run,
    ordered: runs.get(policy.name + ":" + seed) as Run,
  }));
  const length = ORDER_DURATION[policy.name];
  const start = ORDER_DAY;
  const end = ORDER_DAY + length - 1;
  const windowCut = mean(
    pairs.map((pair) => {
      let sum = 0;
      for (let day = start; day <= end; day++) {
        sum +=
          (pair.passive.days[day - 1].active - pair.ordered.days[day - 1].active) /
          Math.max(1, pair.passive.days[day - 1].active);
      }
      return sum / length;
    }),
  );
  const integrity = (id: UtilitySystemId): string =>
    mean(
      pairs.map(
        (pair) =>
          pair.ordered.days[end - 1].integrity[id] - pair.passive.days[end - 1].integrity[id],
      ),
    ).toFixed(3);
  console.log(
    "| " +
      policy.name +
      " | " +
      start +
      "-" +
      end +
      " | " +
      pct(windowCut) +
      " | " +
      mean(
        pairs.map(
          (pair) => pair.ordered.days[end - 1].contact - pair.passive.days[end - 1].contact,
        ),
      ).toFixed(3) +
      " | " +
      integrity("power") +
      " | " +
      integrity("heating") +
      " | " +
      integrity("plumbing") +
      " |",
  );
}

console.log("\n## Down days per system per order (mean over seeds)");
console.log("| policy | power | heating | plumbing |");
console.log("| --- | --- | --- | --- |");
for (const policy of policies) {
  console.log(
    "| " +
      policy.name +
      " | " +
      UTILITY_SYSTEMS.map((id) =>
        mean(
          SEEDS.map((seed) => daysIn(runs.get(policy.name + ":" + seed) as Run, id, "down")),
        ).toFixed(0),
      ).join(" | ") +
      " |",
  );
}

console.log("\n## Utility events (sum over seeds)");
const eventIds = [
  "grid-warning",
  "heat-warning",
  "water-warning",
  "power-crisis",
  "heating-crisis",
  "plumbing-crisis",
  "grid-restored",
];
console.log("| policy | " + eventIds.join(" | ") + " |");
console.log("| --- |" + eventIds.map(() => " --- |").join(""));
for (const policy of policies) {
  console.log(
    "| " +
      policy.name +
      " | " +
      eventIds
        .map((id) =>
          String(
            SEEDS.reduce(
              (sum, seed) => sum + ((runs.get(policy.name + ":" + seed) as Run).events[id] ?? 0),
              0,
            ),
          ),
        )
        .join(" | ") +
      " |",
  );
}
