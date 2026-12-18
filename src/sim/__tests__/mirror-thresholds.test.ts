import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, InterventionKind, PatchEpi } from "@/sim/types";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const byId = new Map(MIRROR_EVENTS.map((def) => [def.id, def]));
const def = (id: string) => {
  const found = byId.get(id);
  if (!found) throw new Error("missing mirror event " + id);
  return found;
};

const memory = (fired: string[] = [], cashPressure?: EventMemory["cashPressure"]): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
  cashPressure,
});

interface CtxInput {
  day?: number;
  active?: number;
  deaths?: number;
  hospital?: number;
  capacity?: number;
  rt?: number;
  strain?: number;
  government?: number;
  publicHealth?: number;
  recovered?: number;
  entries?: Intervention[];
  vaccineReleased?: boolean;
  vaccineEfficacy?: number;
  falling?: boolean;
}

const epi = (input: CtxInput): PatchEpi => ({
  ...emptyEpi(),
  i: [input.active ?? 0, 0, 0],
  h: input.hospital ?? 0,
  r: input.recovered ?? 0,
  d: input.deaths ?? 0,
});

const context = (input: CtxInput = {}): EventContext => ({
  day: input.day ?? 40,
  tree,
  aggregate: () => epi(input),
  capacity: () => input.capacity ?? 1_000_000,
  rt: input.rt === undefined ? undefined : () => input.rt as number,
  interventions: new Set((input.entries ?? []).map((entry) => entry.kind)),
  entries: input.entries ?? [],
  strain: input.strain ?? 0,
  trustGovernment: input.government ?? 0.5,
  trustPublicHealth: input.publicHealth ?? 0.5,
  vaccineReleased: input.vaccineReleased ?? false,
  vaccineEfficacy: input.vaccineEfficacy ?? 1,
  worldActiveDelta: input.falling ? -1 : 1,
  worldActiveCasesFalling: input.falling ?? false,
});

const withRequires = (id: string, ctx: EventContext): boolean =>
  evaluateEvents([def(id)], ctx, memory(def(id).requires ?? [])).length === 1;

const withoutRequires = (id: string, ctx: EventContext): boolean =>
  evaluateEvents([def(id)], ctx, memory()).length === 1;

const usPopulation = tree.nodes.get("US")?.population ?? 1;

const entry = (kind: InterventionKind, day = 0): Intervention => ({
  kind,
  startDay: day,
  strength: 1,
});

const vulnerable: Intervention = {
  kind: "lockdown",
  startDay: 0,
  strength: 1,
  severity: { restriction: 5, enforcement: 3, legality: 3, coverage: 1 },
};

const measures = [
  entry("massVax"),
  entry("ringVax"),
  entry("schoolClosure"),
  entry("travelIntl"),
  entry("guardDeployment"),
  entry("curfew"),
  entry("depositGuarantee"),
  entry("bankHoliday"),
  vulnerable,
];

describe("mirror thresholds fire at their value, not before", () => {
  const cases: Array<{ id: string; below: CtxInput; at: CtxInput }> = [
    { id: "us-active-500", below: { active: 499 }, at: { active: 500 } },
    { id: "world-deaths-1k", below: { deaths: 999 }, at: { deaths: 1_000 } },
    {
      id: "us-hospital-load-150",
      below: { hospital: 1_499_999, capacity: 1_000_000 },
      at: { hospital: 1_500_000, capacity: 1_000_000 },
    },
    { id: "rt-below-1-5", below: { rt: 1.5 }, at: { rt: 1.49 } },
    { id: "strain-25", below: { strain: 24.9 }, at: { strain: 25 } },
    { id: "gov-trust-low-20", below: { government: 0.2 }, at: { government: 0.19 } },
    {
      id: "us-recovered-6",
      below: { recovered: usPopulation * 0.059 },
      at: { recovered: usPopulation * 0.06 },
    },
    {
      id: "vaccine-in-hand",
      below: { day: 130, vaccineReleased: false },
      at: { day: 130, vaccineReleased: true },
    },
  ];

  for (const testCase of cases) {
    it(testCase.id, () => {
      expect(withRequires(testCase.id, context(testCase.below)), "below").toBe(false);
      expect(withRequires(testCase.id, context(testCase.at)), "at").toBe(true);
    });
  }
});

describe("mirror thresholds stay caused", () => {
  it("does not fire a high threshold without its prerequisite, however high the value", () => {
    expect(withoutRequires("us-active-1m", context({ active: 1e9 }))).toBe(false);
    expect(withoutRequires("world-deaths-25m", context({ deaths: 1e9 }))).toBe(false);
    expect(withoutRequires("rt-below-1", context({ rt: 0.1 }))).toBe(false);
    expect(withoutRequires("us-hospital-load-300", context({ hospital: 1e9, capacity: 1 }))).toBe(
      false,
    );
  });

  it("keeps a falling Rt beat distinct from a rising one", () => {
    const falling = context({ rt: 0.9 });
    expect(withRequires("rt-below-1", falling)).toBe(true);
    expect(withRequires("rt-rebound-above-1", falling)).toBe(false);
    const rising = context({ day: 60, rt: 1.1 });
    expect(withRequires("rt-rebound-above-1", rising)).toBe(true);
    expect(withRequires("rt-below-1", rising)).toBe(false);
  });

  it("does not read an Rt threshold when the context carries no Rt", () => {
    expect(withRequires("rt-above-3", context())).toBe(false);
    expect(withRequires("rt-below-1", context())).toBe(false);
  });
});

describe("mirror reachability", () => {
  const contexts: EventContext[] = [
    context({
      day: 400,
      active: 1e9,
      deaths: 1e9,
      hospital: 1e9,
      capacity: 1,
      rt: 0.5,
      strain: 100,
      government: 0,
      publicHealth: 0,
      recovered: usPopulation,
      entries: measures,
      vaccineReleased: true,
      vaccineEfficacy: 1,
      falling: true,
    }),
    context({
      day: 400,
      active: 1e9,
      deaths: 1e9,
      hospital: 1e9,
      capacity: 1,
      rt: 4,
      strain: 90,
      government: 0.1,
      publicHealth: 0.1,
      recovered: usPopulation,
      entries: [],
      vaccineReleased: true,
      vaccineEfficacy: 0.3,
    }),
    context({
      day: 60,
      active: 1e5,
      deaths: 1e5,
      hospital: 5e5,
      capacity: 1e6,
      rt: 1.2,
      strain: 40,
      government: 0.35,
      publicHealth: 0.45,
      recovered: usPopulation * 0.06,
      entries: [],
      vaccineReleased: true,
      vaccineEfficacy: 0.3,
    }),
    context({
      day: 130,
      active: 1e5,
      deaths: 1e5,
      hospital: 5e5,
      capacity: 1e6,
      rt: 1.2,
      strain: 40,
      government: 0.35,
      publicHealth: 0.45,
      recovered: usPopulation * 0.06,
      entries: [],
      vaccineReleased: true,
      vaccineEfficacy: 0.1,
    }),
    context({
      day: 100,
      active: 0,
      deaths: 1e5,
      hospital: 0,
      capacity: 1e6,
      rt: 0.5,
      strain: 0,
      government: 1,
      publicHealth: 1,
      recovered: 0,
      entries: [entry("guardDeployment")],
      falling: true,
    }),
    context({
      day: 20,
      active: 1_000,
      deaths: 100,
      hospital: 1_000,
      capacity: 1e6,
      rt: 2.5,
      strain: 10,
      government: 0.5,
      publicHealth: 0.5,
      recovered: usPopulation * 0.055,
    }),
    context({
      day: 50,
      active: 1e6,
      deaths: 1e5,
      hospital: 2e6,
      capacity: 1e6,
      rt: 1.1,
      strain: 60,
      government: 0.25,
      publicHealth: 0.35,
      recovered: usPopulation * 0.07,
      entries: [entry("guardDeployment"), entry("curfew"), entry("massVax")],
      vaccineReleased: true,
      vaccineEfficacy: 0.6,
    }),
    context({
      day: 45,
      active: 1e5,
      deaths: 1e5,
      hospital: 1e6,
      capacity: 1e6,
      rt: 1.4,
      strain: 30,
      government: 0.15,
      publicHealth: 0.4,
      recovered: usPopulation * 0.065,
      entries: [],
      vaccineReleased: true,
      vaccineEfficacy: 0.4,
    }),
    context({
      day: 55,
      active: 1e6,
      deaths: 1e5,
      hospital: 1e6,
      capacity: 1e6,
      rt: 1.5,
      strain: 100,
      government: 0.05,
      publicHealth: 0.2,
      recovered: usPopulation * 0.07,
      entries: [entry("massVax")],
      vaccineReleased: true,
      vaccineEfficacy: 0.05,
    }),
    context({
      day: 320,
      active: 1e5,
      deaths: 2e6,
      hospital: 2e5,
      capacity: 1e6,
      rt: 0.2,
      strain: 10,
      government: 0.6,
      publicHealth: 0.7,
      recovered: usPopulation * 0.6,
      entries: [entry("massVax")],
      vaccineReleased: true,
      vaccineEfficacy: 0.5,
      falling: true,
    }),
  ];

  it("can fire every mirror event from a plausible context", () => {
    const cold = MIRROR_EVENTS.filter((event) => event.cashTransition === undefined);
    for (const event of cold)
      expect(
        contexts.some((ctx) => withRequires(event.id, ctx)),
        event.id,
      ).toBe(true);
  });

  it("can fire every cash-regime transition from its previous regime", () => {
    const cash = MIRROR_EVENTS.filter((event) => event.cashTransition !== undefined);
    expect(cash.length).toBeGreaterThanOrEqual(3);
    const previous: Record<string, EventMemory["cashPressure"]> = {
      hoarding: "normal",
      run: "hoarding",
      normal: "run",
    };
    const contextsFor = (regime: string): EventContext[] =>
      regime === "normal"
        ? [
            context({
              day: 20,
              deaths: 0,
              government: 0.9,
              strain: 0,
              entries: [entry("depositGuarantee")],
            }),
          ]
        : regime === "run"
          ? [context({ day: 20, deaths: 1e6, government: 0.05, strain: 90 })]
          : [context({ day: 20, deaths: 1e4, government: 0.3, strain: 20 })];
    for (const event of cash) {
      const regime = event.cashTransition as string;
      const fired = contextsFor(regime).some(
        (ctx) =>
          evaluateEvents([event], ctx, memory(event.requires ?? [], previous[regime])).length === 1,
      );
      expect(fired, event.id + ":" + regime).toBe(true);
    }
  });
});
