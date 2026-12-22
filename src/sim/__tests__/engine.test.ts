import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { expectEpiClose, runFingerprint, TEST_CONFIG, totalOf } from "@/sim/__tests__/helpers";
import { emptyEpi, sumLeaves } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import { buildPatchTree } from "@/sim/tree";

const makeEngine = (seed = 42) =>
  new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
    ...TEST_CONFIG,
    seed,
  });

it("caps strain at the ceiling every consumer already assumes", () => {
  const engine = makeEngine();
  engine.setStrain(741);
  expect(engine.configRef.strain).toBe(100);
  engine.setStrain(-5);
  expect(engine.configRef.strain).toBe(0);
});
it("travel conserves mass over a run", () => {
  const engine = makeEngine();
  const before = totalOf(engine.snapshot());
  engine.runTo(30);
  expect(Math.abs(totalOf(engine.snapshot()) - before)).toBeLessThan(1);
});

it("aggregates equal the sum of leaves at every day", () => {
  const engine = makeEngine();
  const tree = engine.tree;
  for (let day = 0; day < 120; day++) {
    engine.step();
    const snap = engine.snapshot();
    for (const id of ["US", "US-NY", "US-NY-NYC", "WORLD"]) {
      expectEpiClose(snap.aggregates.get(id) ?? emptyEpi(), sumLeaves(tree, snap.patches, id));
    }
  }
});

it("is deterministic for a seed and varies across seeds", () => {
  const a = runFingerprint(makeEngine(42), 90);
  const b = runFingerprint(makeEngine(42), 90);
  const c = runFingerprint(makeEngine(43), 90);
  expect(a).toBe(b);
  expect(a).not.toBe(c);
});

it("spreads from NYC to other countries via air travel", () => {
  const engine = makeEngine();
  engine.runTo(60);
  const gb = engine.patchState("GB");
  expect(gb.e.reduce((a, b) => a + b, 0) + gb.i.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
});

it("never exceeds a patch's population over a long high-fatality run", () => {
  const engine = new OutbreakEngine(buildPatchTree(POPULATION_ROWS, PATCH_META), {
    ...TEST_CONFIG,
    params: { ...TEST_CONFIG.params, r0: 6, cfr: 0.85, cfrOverwhelmed: 0.95 },
  });
  engine.runTo(200);
  const snap = engine.snapshot();
  for (const [id, state] of snap.patches) {
    const population = engine.tree.nodes.get(id)?.population ?? 0;
    const total =
      state.s +
      state.e.reduce((a, b) => a + b, 0) +
      state.i.reduce((a, b) => a + b, 0) +
      state.h +
      state.r +
      state.d;
    expect(total).toBeLessThanOrEqual(population * (1 + 1e-9) + 1e-3);
  }
});

it("hospital surge reduces deaths at the same seed", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const params = { ...TEST_CONFIG.params, r0: 6, cfr: 0.6, cfrOverwhelmed: 0.85 };
  const base = new OutbreakEngine(tree, { ...TEST_CONFIG, params, interventions: [] });
  const surge = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    params,
    interventions: [{ kind: "surge", startDay: 0, strength: 1 }],
  });
  base.runTo(150);
  surge.runTo(150);
  expect(surge.aggregate("WORLD").d).toBeLessThan(base.aggregate("WORLD").d);
});

it("event capacity reads the surged capacity", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const base = new OutbreakEngine(tree, { ...TEST_CONFIG, interventions: [] });
  const surge = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    interventions: [{ kind: "surge", startDay: 0, strength: 1 }],
  });
  expect(surge.eventCapacity("US-NY-NYC", 10)).toBeGreaterThan(base.eventCapacity("US-NY-NYC", 10));
});

it("seeds the chosen patch", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const engine = new OutbreakEngine(tree, {
    ...TEST_CONFIG,
    initialInfections: 300,
    seedLocation: "US-NY-NYC-BX",
  });
  const bx = engine.patchState("US-NY-NYC-BX");
  expect(bx.i.reduce((a, b) => a + b, 0)).toBe(300);
  const mn = engine.patchState("US-NY-NYC-MN");
  expect(mn.i.reduce((a, b) => a + b, 0)).toBe(0);
});

it("seeds exactly the configured infections across the NYC leaves", () => {
  const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
  const boroughs = ["MN", "BX", "BK", "QN", "SI"] as const;
  for (const initialInfections of [10, 100, 1_000]) {
    const engine = new OutbreakEngine(tree, { ...TEST_CONFIG, initialInfections });
    const total = boroughs.reduce(
      (sum, borough) =>
        sum + engine.patchState(`US-NY-NYC-${borough}`).i.reduce((a, b) => a + b, 0),
      0,
    );
    expect(total).toBe(initialInfections);
  }
});
