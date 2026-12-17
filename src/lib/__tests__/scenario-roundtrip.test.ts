import { CURRENT_VERSION, decodeShareCode, encodeShareCode, type Scenario } from "@/lib/scenario";
import { PRESETS } from "@/sim/presets";

function lcg(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

it("share codes round-trip every scenario", () => {
  const random = lcg(7);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const presets = Object.values(PRESETS);
  for (let n = 0; n < 50; n++) {
    const scenario: Scenario = {
      v: CURRENT_VERSION,
      name: `run ${Math.floor(random() * 1e6)}`,
      createdAt: `2026-12-${String(1 + Math.floor(random() * 28)).padStart(2, "0")}`,
      config: {
        ...pick(presets),
        seed: Math.floor(random() * 1e6),
        initialInfections: 1 + Math.floor(random() * 5000),
        responseLagDays: Math.floor(random() * 30),
      },
    };
    const decoded = decodeShareCode(encodeShareCode(scenario));
    expect(decoded.v, scenario.name).toBe(scenario.v);
    expect(decoded.name, scenario.name).toBe(scenario.name);
    expect(decoded.createdAt, scenario.name).toBe(scenario.createdAt);
    expect(decoded.config, scenario.name).toEqual(scenario.config);
  }
});
