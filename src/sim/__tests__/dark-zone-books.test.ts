import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { DARK_ZONE } from "@/lib/dark-zone";
import { DARK_ZONE_PATCH, OutbreakEngine } from "@/sim/engine";
import { STRAIN_DECAY_PER_DAY, strainPerDay } from "@/sim/severity";
import { buildPatchTree } from "@/sim/tree";
import { TEST_CONFIG } from "./helpers";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

const engineWith = (cordon: boolean): OutbreakEngine =>
  new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    seedLocation: DARK_ZONE_PATCH,
    initialInfections: 50_000,
    interventions: cordon ? [{ kind: "darkZone", startDay: 0, strength: 1 }] : [],
  });

it("has no books before the cordon", () => {
  const engine = engineWith(false);
  expect(engine.darkZone()).toBeNull();
  engine.step();
  expect(engine.darkZone()).toBeNull();
});

it("reads the cases in the zone's own patch, not the world", () => {
  const engine = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    seedLocation: "US-NY-NYC-BK",
    initialInfections: 300_000,
    interventions: [{ kind: "darkZone", startDay: 0, strength: 1 }],
  });
  engine.step();
  // 300k in Brooklyn must not fill Manhattan's books: only the day's floor.
  expect(engine.darkZone()?.contamination).toBeLessThan(5);
});

it("advances the books from the cases inside the line once the cordon stands", () => {
  const engine = engineWith(true);
  expect(engine.darkZone()).not.toBeNull();
  const before = engine.darkZone()?.contamination ?? 0;
  engine.runTo(5);
  const after = engine.darkZone()?.contamination ?? 0;
  // 50k seeded in Manhattan: the rise is real, not the floor.
  expect(after).toBeGreaterThan(before + 10);
  expect(engine.darkZone()?.line).toMatch(/^DARK ZONE · CONTAMINATION \d+ · SUPPLIES/);
});

it("lands a queued order on the next step, once", () => {
  const baseline = engineWith(true);
  const ordered = engineWith(true);
  ordered.orderDarkZone({ sendSupplies: true });
  baseline.step();
  ordered.step();
  expect(ordered.darkZone()?.supplies).toBeCloseTo(1, 6);
  expect(ordered.darkZone()?.contamination).toBeLessThan(
    (baseline.darkZone()?.contamination ?? 0) - 3,
  );
  // The order is consumed: the next quiet step does not deliver again.
  baseline.step();
  ordered.step();
  expect(ordered.darkZone()?.supplies).toBeLessThan(1.1);
});

it("halves the cordon's strain once the zone stabilises", () => {
  const cordon = {
    kind: "darkZone" as const,
    startDay: 0,
    strength: 1,
    severity: {
      restriction: 4 as const,
      enforcement: 2 as const,
      legality: 2 as const,
      coverage: 1,
    },
  };
  const engine = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    initialInfections: 0,
    interventions: [cordon],
  });
  engine.runTo(11);
  expect(engine.darkZone()?.rung).toBe("stable");
  expect(engine.events().some((event) => event.id === "dark-zone-books-stable")).toBe(true);
  const before = engine.configRef.strain ?? 0;
  engine.step();
  const after = engine.configRef.strain ?? 0;
  expect(after - before).toBeCloseTo(strainPerDay(cordon) * 0.5 - STRAIN_DECAY_PER_DAY, 6);
});

it("loses the zone when the pressure inside fills the books", () => {
  const engine = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    seedLocation: DARK_ZONE_PATCH,
    initialInfections: 300_000,
    interventions: [{ kind: "darkZone", startDay: 0, strength: 1 }],
  });
  engine.runTo(10);
  expect(engine.darkZone()?.rung).toBe("lost");
  expect(engine.events().some((event) => event.id === "dark-zone-books-lost")).toBe(true);
});

it("keeps the gate where the last order set it", () => {
  const engine = engineWith(true);
  engine.orderDarkZone({ gate: "supply" });
  engine.step();
  expect(engine.darkZone()?.travelLeak).toBe(DARK_ZONE.leak.supply);
  engine.step();
  expect(engine.darkZone()?.gate).toBe("supply");
  engine.orderDarkZone({ gate: "sealed" });
  engine.step();
  expect(engine.darkZone()?.travelLeak).toBe(0);
});
