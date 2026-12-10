import { TEST_CONFIG as C, TEST_PARAMS as P } from "@/sim/__tests__/helpers";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";

it("reads surge strength from active measures only", () => {
  const config = {
    ...C,
    interventions: [{ kind: "surge" as const, startDay: 2, endDay: 5, strength: 0.8 }],
  };
  expect(surgeOf(config, 1)).toBe(0);
  expect(surgeOf(config, 2)).toBe(0.8);
  expect(surgeOf(config, 5)).toBe(0);
});

it("raises capacity by 150% at full surge", () => {
  expect(surgedCapacityPer100k(P, 0)).toBe(P.capacityPer100k);
  expect(surgedCapacityPer100k(P, 1)).toBeCloseTo(P.capacityPer100k * 2.5, 6);
});
