import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { DARK_ZONE } from "@/lib/dark-zone";
import { DARK_ZONE_PATCH, OutbreakEngine } from "@/sim/engine";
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

it("keeps the gate where the last order set it", () => {
  const engine = engineWith(true);
  engine.orderDarkZone({ gate: "open" });
  engine.step();
  expect(engine.darkZone()?.travelLeak).toBe(DARK_ZONE.leak.open);
  engine.step();
  expect(engine.darkZone()?.gate).toBe("open");
  engine.orderDarkZone({ gate: "sealed" });
  engine.step();
  expect(engine.darkZone()?.travelLeak).toBe(0);
});
