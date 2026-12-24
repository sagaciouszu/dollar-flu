import { appConfig } from "@/config/app";
import {
  CURRENT_VERSION,
  decodeShareCode,
  deleteScenario,
  encodeShareCode,
  listScenarios,
  loadScenario,
  migrateSharePayload,
  type Scenario,
  ShareCodeError,
  saveScenario,
  scenarioFromConfig,
} from "@/lib/scenario";
import { TEST_CONFIG } from "@/sim/__tests__/helpers";
import { directiveById } from "@/sim/directives";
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
  v: CURRENT_VERSION,
  name: "wow",
  createdAt: "2026-12-08",
  config: PRESETS.extrapolated,
};

it("round-trips a scenario through a share code", () => {
  const decoded = decodeShareCode(encodeShareCode(SCENARIO));
  expect(decoded.config).toEqual(SCENARIO.config);
  expect(decoded.name).toBe(SCENARIO.name);
  expect(decoded.createdAt).toBe(SCENARIO.createdAt);
  expect(decoded.v).toBe(CURRENT_VERSION);
  expect(decoded.app).toBe(appConfig.version);
});

it("decodes a legacy code carrying the retired quarantine-arrivals directive", () => {
  const legacy: Scenario = {
    ...SCENARIO,
    config: {
      ...SCENARIO.config,
      script: [
        {
          id: "legacy-beat",
          day: 1,
          level: 2,
          title: "Arrivals held",
          body: "The ports are quiet.",
          severity: "info",
          actions: ["quarantine-arrivals"],
        },
      ],
    },
  };
  const decoded = decodeShareCode(encodeShareCode(legacy));
  expect(decoded.config.script?.[0]?.actions).toEqual(["quarantine-arrivals"]);
  expect(directiveById("quarantine-arrivals").intervention.kind).toBe("travelQuarantine");
});

it("rejects corrupt and stale codes readably", () => {
  expect(() => decodeShareCode("DF1.not-base64!!")).toThrow(/invalid|corrupt/i);
  const stale = btoa(
    JSON.stringify({ v: CURRENT_VERSION + 1, name: "x", createdAt: "2026-12-08", config: {} }),
  );
  expect(() => decodeShareCode(`DF1.${stale}`)).toThrow(/version/i);
});

function shareCodeFor(payload: unknown): string {
  return `DF1.${btoa(JSON.stringify(payload))}`;
}

function payloadOf(code: string): Record<string, unknown> {
  const encoded = code.split(".")[1] ?? "";
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return JSON.parse(atob(padded));
}

it("survives a document that denies storage", () => {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("denied", "SecurityError");
    },
  });
  try {
    expect(listScenarios()).toEqual([]);
    expect(() => saveScenario(SCENARIO)).not.toThrow();
    expect(loadScenario(SCENARIO.name)).toBeNull();
    expect(() => deleteScenario(SCENARIO.name)).not.toThrow();
  } finally {
    if (original) Object.defineProperty(window, "localStorage", original);
  }
});

it("migrates a v1 code carrying an app tag to the current version", () => {
  const tagged = shareCodeFor({
    v: 1,
    app: "0.9.0",
    name: "tagged",
    createdAt: "2026-12-12",
    config: PRESETS.extrapolated,
  });
  const decoded = decodeShareCode(tagged);
  expect(decoded.v).toBe(CURRENT_VERSION);
  expect(decoded.config).toEqual(PRESETS.extrapolated);
});

it("decodes an existing v1 code that predates the app tag", () => {
  const legacy = shareCodeFor({
    v: 1,
    name: "legacy",
    createdAt: "2026-12-08",
    config: PRESETS.extrapolated,
  });
  const decoded = decodeShareCode(legacy);
  expect(decoded.v).toBe(CURRENT_VERSION);
  expect(decoded.name).toBe("legacy");
  expect(decoded.config).toEqual(PRESETS.extrapolated);
  expect(decoded.app).toBeUndefined();
});

it("encodes the schema version and the app version", () => {
  const payload = payloadOf(encodeShareCode(SCENARIO));
  expect(payload.v).toBe(CURRENT_VERSION);
  expect(payload.app).toBe(appConfig.version);
});

it("rejects a future schema version with a typed, helpful error", () => {
  const future = shareCodeFor({ v: 99, name: "future", createdAt: "2026-12-08", config: {} });
  expect(() => decodeShareCode(future)).toThrow(ShareCodeError);
  expect(() => decodeShareCode(future)).toThrow(/version/i);
  expect(() => decodeShareCode(future)).toThrow(/99/);
  expect(() => decodeShareCode(future)).toThrow(/update the terminal/i);
});

it("rejects corrupt payloads without crashing", () => {
  for (const code of [
    "DF1.",
    "DF1.not-base64!!",
    shareCodeFor(null),
    shareCodeFor([]),
    shareCodeFor("nope"),
    shareCodeFor({ name: "missing version" }),
    shareCodeFor({ v: CURRENT_VERSION, name: "x", createdAt: "2026-12-08", config: {} }),
  ]) {
    expect(() => decodeShareCode(code), code).toThrow(ShareCodeError);
  }
});

it("reports a schema-invalid payload as a readable share code error", () => {
  const invalid = shareCodeFor({
    v: CURRENT_VERSION,
    name: "x",
    createdAt: "2026-12-08",
    config: {},
  });
  expect(() => decodeShareCode(invalid)).toThrow(ShareCodeError);
  expect(() => decodeShareCode(invalid)).toThrow(/invalid share code payload/i);
});

it("migrates an older payload through the registry before parsing", () => {
  const steps: number[] = [];
  const migrations = {
    1: (payload: Record<string, unknown>) => {
      steps.push(1);
      return { ...payload, name: String(payload.legacyName), v: 2 };
    },
    2: (payload: Record<string, unknown>) => {
      steps.push(2);
      return { ...payload, createdAt: "2026-12-08", v: 3 };
    },
  };
  const migrated = migrateSharePayload({ v: 1, legacyName: "old" }, 3, migrations);
  expect(steps).toEqual([1, 2]);
  expect(migrated).toMatchObject({ v: 3, name: "old", createdAt: "2026-12-08" });
});

it("keeps readable saved scenarios when a stored entry is corrupt", () => {
  const storage = memoryStorage();
  storage.setItem(
    "dollar-flu.scenarios",
    JSON.stringify([
      { v: CURRENT_VERSION, name: "good", createdAt: "2026-12-08", config: PRESETS.extrapolated },
      {
        v: CURRENT_VERSION + 1,
        name: "future",
        createdAt: "2026-12-08",
        config: PRESETS.extrapolated,
      },
      { name: "broken" },
    ]),
  );
  expect(listScenarios(storage).map((s) => s.name)).toEqual(["good"]);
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

it("pins the script beat horizon to 365 days", () => {
  const roundTrip = (day: number) =>
    decodeShareCode(
      encodeShareCode({ ...SCENARIO, config: { ...TEST_CONFIG, script: [{ ...beat, day }] } }),
    ).config.script?.[0].day;
  expect(roundTrip(365)).toBe(365);
  expect(() => roundTrip(366)).toThrow();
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
      encodeShareCode({
        v: CURRENT_VERSION,
        name: "p",
        createdAt: "2026-12-10",
        config: preset,
      }),
    );
    expect(decoded.config.params).toEqual(preset.params);
    expect(decoded.config.story).toBe(preset.story);
  }
});

it("keeps unreadable entries from a newer version when saving or deleting", () => {
  const future = { v: 99, name: "future run", createdAt: "2027-01-01", config: {} };
  localStorage.setItem(
    "dollar-flu.scenarios",
    JSON.stringify([
      future,
      { v: CURRENT_VERSION, name: "old", createdAt: "2026-12-12", config: PRESETS.canon },
    ]),
  );
  saveScenario({ v: CURRENT_VERSION, name: "new", createdAt: "2026-12-12", config: PRESETS.canon });
  let stored = JSON.parse(localStorage.getItem("dollar-flu.scenarios") ?? "[]") as {
    name: string;
  }[];
  expect(stored.map((entry) => entry.name)).toContain("future run");
  deleteScenario("new");
  stored = JSON.parse(localStorage.getItem("dollar-flu.scenarios") ?? "[]") as { name: string }[];
  expect(stored.map((entry) => entry.name)).toContain("future run");
  expect(stored.map((entry) => entry.name)).not.toContain("new");
  expect(listScenarios().map((entry) => entry.name)).toEqual(["old"]);
});
