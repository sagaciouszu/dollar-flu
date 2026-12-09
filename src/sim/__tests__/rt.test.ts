import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { TEST_PARAMS as P } from "@/sim/__tests__/helpers";
import { OutbreakEngine } from "@/sim/engine";
import { PRESETS } from "@/sim/presets";
import { patchRt } from "@/sim/rt";
import { buildPatchTree } from "@/sim/tree";

const tree = () => buildPatchTree(POPULATION_ROWS, PATCH_META);

it("pins the presets", () => {
  expect(PRESETS.extrapolated.params.r0).toBe(4.5);
  expect(PRESETS.extrapolated.params.cfr).toBe(0.3);
  expect(PRESETS.extrapolated.responseLagDays).toBe(14);
  expect(PRESETS.extrapolated.panicBehavior).toBe(true);
  expect(PRESETS.canon.params.cfr).toBe(0.85);
  expect(PRESETS["no-response"].autoResponse).toBe("off");
  expect(PRESETS.aggressive.autoResponse).toBe("aggressive");
  const smallpox = PRESETS["smallpox-realistic"].params;
  expect(smallpox.r0).toBe(4.5);
  expect(smallpox.incubationDays).toBe(12);
  expect(smallpox.infectiousDays).toBe(10);
  expect(smallpox.cfr).toBe(0.3);
  expect(smallpox.hospFraction).toBe(0.4);
  expect(smallpox.hospDays).toBe(14);
  expect(smallpox.capacityPer100k).toBe(250);
});

it("Rt falls as susceptibles fall and with stronger contact reduction", () => {
  const state = { s: 500, e: [0, 0, 0], i: [100, 0, 0], h: 0, r: 400, d: 0 };
  expect(patchRt({ ...state, s: 100 }, 1000, P, 1)).toBeLessThan(patchRt(state, 1000, P, 1));
  expect(patchRt(state, 1000, P, 0.5)).toBeLessThan(patchRt(state, 1000, P, 1));
});

it("attributes a negative Rt delta to an active intervention", () => {
  const engine = new OutbreakEngine(tree(), {
    ...PRESETS.extrapolated,
    interventions: [{ kind: "schoolClosure", startDay: 0, strength: 0.5 }],
  });
  engine.runTo(40);
  const school = engine.attribution().find((entry) => entry.kind === "schoolClosure");
  expect(school).toBeDefined();
  expect(school!.deltaRt).toBeLessThan(0);
});
