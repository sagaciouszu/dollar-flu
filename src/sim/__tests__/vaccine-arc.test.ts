import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { TEST_CONFIG, TEST_PARAMS } from "@/sim/__tests__/helpers";
import { emptyEpi } from "@/sim/aggregate";
import { OutbreakEngine } from "@/sim/engine";
import { DEFAULT_EVENTS, type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { combinedModifier, HORIZON_DAYS, vaccineProtection } from "@/sim/interventions";
import { archiveById } from "@/sim/model/archive";
import { PRESETS } from "@/sim/presets";
import { patchRt } from "@/sim/rt";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention } from "@/sim/types";
import { createSandboxStore } from "@/store/sandbox";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const memory = (fired: string[] = []): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});
const context = (opts: {
  day: number;
  entries?: Intervention[];
  trustPublicHealth?: number;
  vaccineEfficacy?: number;
  vaccineReleased?: boolean;
  deaths?: number;
}): EventContext => ({
  day: opts.day,
  tree,
  aggregate: () => ({ ...emptyEpi(), d: opts.deaths ?? 0 }),
  capacity: () => 1e9,
  interventions: new Set((opts.entries ?? []).map((entry) => entry.kind)),
  entries: opts.entries ?? [],
  trustPublicHealth: opts.trustPublicHealth,
  vaccineEfficacy: opts.vaccineEfficacy,
  vaccineReleased: opts.vaccineReleased,
});
const fired = (ctx: EventContext, mem: EventMemory): string[] =>
  evaluateEvents(DEFAULT_EVENTS, ctx, mem).map((event) => event.id);
const recordOf = (ctx: EventContext, mem: EventMemory, id: string) =>
  evaluateEvents(DEFAULT_EVENTS, ctx, mem).find((event) => event.id === id);

const byId = (id: string) => DEFAULT_EVENTS.find((event) => event.id === id);

it("chains a failed trial to a retrial offer and result", () => {
  expect(byId("vaccine-trial-failure")).toBeDefined();
  expect(byId("vaccine-retrial-offer")?.requires).toContain("vaccine-trial-failure");
  expect(byId("vaccine-retrial-result")?.requires).toContain("vaccine-retrial-offer");
});
it("models failure with a measure pause and a trust cost, never a parameter edit", () => {
  const failure = byId("vaccine-trial-failure");
  expect(failure?.effects?.measure?.kind).toBe("massVax");
  expect(failure?.effects?.measure?.strength).toBe(0);
  expect(failure?.effects?.trustPublicHealth).toBeLessThan(0);
});
it("links the arc to real archive entries", () => {
  for (const id of ["vaccine-trial-failure", "vaccine-retrial-offer", "vaccine-retrial-result"]) {
    const archiveId = byId(id)?.archiveId;
    expect(archiveId).toBeDefined();
    expect(archiveById(archiveId!)).toBeDefined();
  }
});
it("ramps distribution below the player-directed campaign", () => {
  const ramp = byId("vaccine-production-ramp");
  expect(ramp?.effects?.measure?.kind).toBe("massVax");
  expect(ramp?.effects?.measure?.strength).toBeGreaterThan(0);
  expect(ramp?.effects?.measure?.strength).toBeLessThan(0.35);
});

describe("vaccine arc behaviour", () => {
  const campaign: Intervention = { kind: "massVax", startDay: 10, strength: 1 };

  it("fires the failed trial only on a 30-day campaign with an ineffective vaccine", () => {
    const at = (opts: { day?: number; entries?: Intervention[]; vaccineEfficacy?: number }) =>
      fired(
        context({
          day: opts.day ?? 40,
          entries: opts.entries ?? [campaign],
          vaccineEfficacy: opts.vaccineEfficacy ?? 0,
        }),
        memory(["vaccine-release"]),
      );
    expect(at({})).toContain("vaccine-trial-failure");
    // Fallout and the retrial offer chain off the failure in the same pass.
    expect(at({})).toContain("vaccine-fallout");
    expect(at({})).toContain("vaccine-retrial-offer");
    expect(at({})).not.toContain("vaccine-retrial-result");
    expect(at({ day: 39 })).not.toContain("vaccine-trial-failure");
    expect(at({ vaccineEfficacy: 0.8 })).not.toContain("vaccine-trial-failure");
    expect(at({ entries: [{ ...campaign, strength: 0 }] })).not.toContain("vaccine-trial-failure");
  });

  it("reads the retrial out after 60 days and branches on public-health trust", () => {
    const reissued: Intervention = { kind: "massVax", startDay: 100, strength: 0.9 };
    const mem = () => memory(["vaccine-trial-failure", "vaccine-retrial-offer"]);
    const early = context({ day: 159, entries: [reissued], trustPublicHealth: 0.5 });
    expect(fired(early, mem())).not.toContain("vaccine-retrial-result");
    expect(fired(early, mem())).not.toContain("vaccine-retrial-success");

    const trusted = context({ day: 160, entries: [reissued], trustPublicHealth: 0.5 });
    const success = recordOf(trusted, mem(), "vaccine-retrial-success");
    expect(fired(trusted, mem())).not.toContain("vaccine-retrial-result");
    expect(success?.effects?.measure?.kind).toBe("massVax");
    expect(success?.effects?.measure?.strength).toBe(0.45);
    expect(success?.effects?.measure?.days).toBe(120);
    expect(success?.effects?.trustPublicHealth).toBeGreaterThan(0);

    const doubted = context({ day: 160, entries: [reissued], trustPublicHealth: 0.2 });
    const setback = recordOf(doubted, mem(), "vaccine-retrial-result");
    expect(fired(doubted, mem())).not.toContain("vaccine-retrial-success");
    expect(setback?.effects?.measure?.kind).toBe("massVax");
    expect(setback?.effects?.measure?.strength).toBe(0);
    expect(setback?.effects?.trustPublicHealth).toBeLessThan(0);
    expect(setback?.effects?.params?.vaccineEfficacy).toBe(0.3);
  });

  it("credits the arc ceiling to the efficacy readouts and gates nothing above it", () => {
    const campaign: Intervention = { kind: "massVax", startDay: 0, strength: 0.45 };
    const at = (vaccineEfficacy: number) =>
      fired(
        context({ day: 130, entries: [campaign], vaccineEfficacy, vaccineReleased: true }),
        memory(["vaccine-in-hand"]),
      );
    expect(at(0.45)).toContain("vaccine-protects");
    expect(at(0.45)).toContain("vaccine-efficacy-high");
    expect(at(0.24)).not.toContain("vaccine-protects");
  });

  it("caps the misinformation wave so it cannot keep suspending the retrial", () => {
    expect(byId("misinformation-wave")?.repeat?.max).toBe(1);
  });

  it("quotes the arc ceiling in the booster question, not the bundle cap", () => {
    const body = byId("booster-question")?.body ?? "";
    expect(body).not.toContain("78%");
    expect(body).toContain("45%");
  });

  it("reaches a credited efficacy on a canon run to the horizon", () => {
    const store = createSandboxStore({ seed: () => 42 });
    store.getState().start(PRESETS.canon);
    for (let day = 0; day < HORIZON_DAYS; day++) store.getState().stepOnce();
    const efficacy = store.getState().config.params.vaccineEfficacy ?? 0;
    expect(efficacy).toBeGreaterThan(0);
    expect(efficacy).toBeLessThanOrEqual(0.45);
    const ids = new Set(store.getState().events.map((event) => event.id));
    expect(ids.has("vaccine-retrial-offer")).toBe(true);
    expect(ids.has("vaccine-retrial-result") || ids.has("vaccine-retrial-success")).toBe(true);
  }, 120000);

  it("credits a real efficacy on retrial success and keeps it low on failure", () => {
    const success = byId("vaccine-retrial-success");
    const failure = byId("vaccine-retrial-result");
    expect(success?.effects?.params?.vaccineEfficacy).toBe(0.45);
    expect(failure?.effects?.params?.vaccineEfficacy).toBe(0.3);
  });

  it("makes mass vaccination move Rt once the retrial succeeds", () => {
    const efficacy = byId("vaccine-retrial-success")?.effects?.params?.vaccineEfficacy ?? 0;
    const config = {
      ...TEST_CONFIG,
      adherenceDecay: false,
      interventions: [{ kind: "massVax" as const, startDay: 0, strength: 1 }],
      params: { ...TEST_PARAMS, vaccineEfficacy: 0 },
    };
    const state = { ...emptyEpi(), s: 500_000, i: [1_000, 0, 0] };
    // Rt now carries the vaccine's protection on the default channel.
    const before = patchRt(
      state,
      1_000_000,
      config.params,
      combinedModifier(config, 10),
      vaccineProtection(config, 10),
    );
    const afterConfig = {
      ...config,
      params: { ...config.params, vaccineEfficacy: efficacy },
    };
    const after = patchRt(
      state,
      1_000_000,
      afterConfig.params,
      combinedModifier(afterConfig, 10),
      vaccineProtection(afterConfig, 10),
    );
    expect(after).toBeLessThan(before);
    expect(after / before).toBeCloseTo(1 - 0.35 * efficacy, 10);
  });

  it("applies the retrial efficacy to a running campaign", () => {
    const engine = new OutbreakEngine(tree, {
      ...TEST_CONFIG,
      params: { ...TEST_PARAMS, vaccineEfficacy: 0 },
      interventions: [{ kind: "massVax", startDay: 0, strength: 1 }],
      trustPublicHealth: 1,
    });
    engine.runTo(60);
    expect(
      engine.attribution().find((entry) => entry.kind === "massVax")?.deltaRt ?? 0,
    ).toBeCloseTo(0, 10);
    engine.runTo(110);
    expect(engine.events().some((event) => event.id === "vaccine-retrial-success")).toBe(true);
    expect(engine.configRef.params.vaccineEfficacy).toBe(0.45);
    expect(
      engine.attribution().find((entry) => entry.kind === "massVax")?.deltaRt ?? 0,
    ).toBeLessThan(0);
  });

  it("offers the mandate only once the vaccine can protect someone", () => {
    const campaign: Intervention = { kind: "massVax", startDay: 100, strength: 0.45 };
    const at = (vaccineEfficacy: number) =>
      fired(
        context({ day: 120, entries: [campaign], vaccineEfficacy, deaths: 20_000 }),
        memory(["vaccine-release"]),
      );
    expect(at(0)).not.toContain("inoculation-mandate");
    expect(at(0.45)).toContain("inoculation-mandate");
  });

  it("caps the arc at two retrials across both outcome branches", () => {
    // One readout per branch is the most the arc may produce (1 + 1 = 2);
    // repeat counts are per event id, so neither branch may allow a second.
    for (const id of ["vaccine-retrial-result", "vaccine-retrial-success"]) {
      expect(byId(id)?.repeat?.max, id).toBe(1);
    }
    // Two readouts already happened, one in each branch.
    const mem = memory(["vaccine-trial-failure", "vaccine-retrial-offer"]);
    mem.counts.set("vaccine-retrial-result", 1);
    mem.counts.set("vaccine-retrial-success", 1);
    for (const trustPublicHealth of [0.5, 0.2]) {
      const ctx = context({
        day: 300,
        entries: [{ kind: "massVax", startDay: 200, strength: 0.9 }],
        trustPublicHealth,
      });
      const ids = fired(ctx, mem);
      expect(ids, String(trustPublicHealth)).not.toContain("vaccine-retrial-result");
      expect(ids, String(trustPublicHealth)).not.toContain("vaccine-retrial-success");
    }
  });

  it("does not replace a stronger directed campaign with the distribution ramp", () => {
    const strong = context({
      day: 130,
      entries: [{ kind: "massVax", startDay: 120, strength: 0.9 }],
    });
    expect(fired(strong, memory(["global-vaccine-race"]))).not.toContain("vaccine-production-ramp");
    const open = context({ day: 130 });
    expect(fired(open, memory(["global-vaccine-race"]))).toContain("vaccine-production-ramp");
  });

  it("links every new arc entry back to its event", () => {
    for (const id of [
      "vaccine-trial-failure",
      "vaccine-fallout",
      "vaccine-retrial-offer",
      "vaccine-retrial-result",
      "vaccine-retrial-success",
    ]) {
      const archiveId = byId(id)?.archiveId;
      expect(archiveId, id).toBeDefined();
      expect(archiveById(archiveId!)?.unlocks.eventIds ?? [], id).toContain(id);
    }
  });
});
