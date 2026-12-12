import {
  decodeShareCode,
  encodeShareCode,
  listScenarios,
  loadScenario,
  type Scenario,
  saveScenario,
  scenarioFromConfig,
} from "@/lib/scenario";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, value),
  };
}

const SCENARIO: Scenario = {
  v: 1,
  name: "wow",
  createdAt: "2026-12-08",
  config: PRESETS.extrapolated,
};

it("round-trips a scenario through a share code", () => {
  expect(decodeShareCode(encodeShareCode(SCENARIO))).toEqual(SCENARIO);
});

it("rejects corrupt and stale codes readably", () => {
  expect(() => decodeShareCode("DF1.not-base64!!")).toThrow(/invalid|corrupt/i);
  const stale = btoa(JSON.stringify({ v: 2, name: "x", createdAt: "2026-12-08", config: {} }));
  expect(() => decodeShareCode(`DF1.${stale}`)).toThrow(/version/i);
});

it("never persists results", () => {
  const storage = memoryStorage();
  saveScenario(SCENARIO, storage);
  const raw = JSON.parse(storage.getItem("dollar-flu.scenarios") ?? "[]")[0];
  expect(Object.keys(raw).sort()).toEqual(["config", "createdAt", "name", "v"]);
  expect(listScenarios(storage).map((s) => s.name)).toEqual(["wow"]);
  expect(loadScenario("wow", storage)?.config.seed).toBe(SCENARIO.config.seed);
  expect(loadScenario("nope", storage)).toBeNull();
});

const beat = {
  id: "x",
  day: 2,
  level: 0 as const,
  title: "X",
  body: "Y",
  severity: "info" as const,
};

it("round-trips an authored script through a share code", () => {
  const config = { ...TEST_CONFIG, script: [beat] };
  const decoded = decodeShareCode(encodeShareCode({ ...SCENARIO, config }));
  expect(decoded.config.script).toEqual(config.script);
});

it("rejects a script beat outside the horizon", () => {
  const config = { ...TEST_CONFIG, script: [{ ...beat, day: 9999 }] };
  expect(() => decodeShareCode(encodeShareCode({ ...SCENARIO, config }))).toThrow();
});

it("clamps severity coverage to 0..1 in the schema", () => {
  const withCoverage = (coverage: number) => ({
    ...SCENARIO,
    config: {
      ...TEST_CONFIG,
      interventions: [
        {
          kind: "lockdown" as const,
          startDay: 0,
          strength: 1,
          severity: {
            restriction: 3 as const,
            enforcement: 1 as const,
            legality: 0 as const,
            coverage,
          },
        },
      ],
    },
  });
  expect(
    decodeShareCode(encodeShareCode(withCoverage(0.5))).config.interventions[0].severity?.coverage,
  ).toBe(0.5);
  expect(
    decodeShareCode(encodeShareCode(withCoverage(0))).config.interventions[0].severity?.coverage,
  ).toBe(0);
  expect(
    decodeShareCode(encodeShareCode(withCoverage(1))).config.interventions[0].severity?.coverage,
  ).toBe(1);
  expect(() => decodeShareCode(encodeShareCode(withCoverage(1.5)))).toThrow();
  expect(() => decodeShareCode(encodeShareCode(withCoverage(-0.1)))).toThrow();
});

it("shares a run's start state, not the live config", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().applyPreset("canon");
  const initial = store.getState().initialConfig;
  store.getState().issueDirective("mask-up", { eventId: "evt-1", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().config).not.toEqual(initial);
  const shared = decodeShareCode(
    encodeShareCode(scenarioFromConfig("current run", store.getState().initialConfig)),
  );
  expect(shared.config).toEqual(initial);
  expect(shared.config.seed).toBe(7);
});

it("round-trips every preset through a share code", () => {
  for (const preset of Object.values(PRESETS)) {
    const decoded = decodeShareCode(
      encodeShareCode({ v: 1, name: "p", createdAt: "2026-12-10", config: preset }),
    );
    expect(decoded.config.params).toEqual(preset.params);
    expect(decoded.config.story).toBe(preset.story);
  }
});
