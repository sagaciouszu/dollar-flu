import { formatCompact, kpis, toSeries } from "@/lib/series";
import { TEST_PARAMS as P, snapOf } from "@/sim/__tests__/helpers";
import { History } from "@/sim/history";

it("formats compact counts", () => {
  expect(formatCompact(999)).toBe("999");
  expect(formatCompact(1_234)).toBe("1.2K");
  expect(formatCompact(3_450_000)).toBe("3.4M");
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
