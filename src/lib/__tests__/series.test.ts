import { formatCompact, formatStat, kpis, toSeries } from "@/lib/series";
import { TEST_PARAMS as P, snapOf } from "@/sim/__tests__/helpers";
import { History } from "@/sim/history";
import { buildPatchTree } from "@/sim/tree";

it("formats compact counts", () => {
  expect(formatCompact(999)).toBe("999");
  expect(formatCompact(1_234)).toBe("1.2K");
  expect(formatCompact(3_450_000)).toBe("3.4M");
});

it("cuts stats to two decimals instead of rounding", () => {
  expect(formatStat(0.9999999999)).toBe("0.99");
  expect(formatStat(13.11737967934349)).toBe("13.11");
  expect(formatStat(21.000000000000004)).toBe("21");
  expect(formatStat(-0.9999999)).toBe("-0.99");
  expect(formatStat(7)).toBe("7");
});

it("derives KPIs from a snapshot", () => {
  const k = kpis(snapOf(3, "US-NY-NYC", 100), "US-NY-NYC", P);
  expect(k.active).toBeGreaterThan(0);
  expect(k.rt).toBeGreaterThan(0);
  expect(k.immunePct).toBeGreaterThanOrEqual(0);
  expect(k.immunePct).toBeLessThanOrEqual(100);
  // The four composition buckets partition the population exactly.
  expect(k.susceptible + k.active + k.recovered + k.deaths).toBeCloseTo(k.population, 5);
  expect(k.recovered).toBeGreaterThanOrEqual(0);
});

it("reflects interventions in Rt", () => {
  const snap = snapOf(3, "US-NY-NYC", 100);
  expect(kpis(snap, "US-NY-NYC", P, 0.5).rt).toBeLessThan(kpis(snap, "US-NY-NYC", P, 1).rt);
});

it("builds one series point per recorded day", () => {
  const history = new History(["A"]);
  for (let day = 0; day < 5; day++) history.record(day, snapOf(day, "A", day * 10));
  expect(toSeries(history, "A").map((point) => point.day)).toEqual([0, 1, 2, 3, 4]);
});

it("falls back to aggregates when the id is not a leaf", () => {
  const history = new History(["A"]);
  const snap = snapOf(1, "A", 10);
  history.record(1, {
    ...snap,
    aggregates: new Map([["US", snap.patches.get("A")!]]),
  });
  expect(toSeries(history, "US")[0].active).toBe(10);
});

it("sums leaves for an interior id the snapshot does not store", () => {
  const tree = buildPatchTree([
    { id: "P-A", name: "A", population: 100 },
    { id: "P-B", name: "B", population: 100 },
  ]);
  const history = new History(["P-A", "P-B"]);
  const a = snapOf(1, "P-A", 10);
  const b = snapOf(1, "P-B", 5);
  history.record(1, {
    day: 1,
    patches: new Map([...a.patches, ...b.patches]),
    aggregates: new Map(),
  });
  // Without the tree an interior id reads as zero; with it, its leaves sum.
  expect(toSeries(history, "P")[0].active).toBe(0);
  expect(toSeries(history, "P", tree)[0].active).toBe(15);
});
