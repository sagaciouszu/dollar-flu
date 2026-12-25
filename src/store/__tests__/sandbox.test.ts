import { conditionOf } from "@/lib/condition";
import { eventKey } from "@/lib/event-key";
import { ACT_ZERO_WINDOW } from "@/lib/pacing";
import { CURRENT_VERSION } from "@/lib/scenario";
import { INTERRUPT_BUDGET_KEY } from "@/lib/settings";
import { MAX_ACTIVE_PROMISES, RENEGOTIATION_DAYS, recordChoice } from "@/lib/threads";
import { DEFAULT_INTERRUPT_BUDGET, shouldAutoPause } from "@/lib/triage";
import { combinedModifier } from "@/sim/interventions";
import { castMember, createCast } from "@/sim/model/cast";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import type { EventRecord } from "@/sim/types";
import {
  createSandboxStore,
  handledEventIds,
  ordersOf,
  type SandboxState,
  selectArchiveActivated,
} from "@/store/sandbox";

const orders = (state: SandboxState) => ordersOf(state.resolutions);

const archiveEvent = (archiveId: string): EventRecord => ({
  id: `archive-${archiveId}`,
  day: 0,
  level: 2,
  title: archiveId,
  body: "",
  severity: "info",
  archiveId,
});

it("starts, steps, and clamps seek", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.extrapolated);
  store.getState().stepOnce();
  expect(store.getState().day).toBe(1);
  store.getState().seek(-5);
  expect(store.getState().day).toBe(0);
  store.getState().seek(10_000);
  expect(store.getState().day).toBe(365);
  expect(store.getState().history.at(0)).not.toBeNull();
});

it("cannot lift the inoculation mandate once ordered", () => {
  const store = createSandboxStore({ seed: () => 5 });
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("order-mandatory-vax", { eventId: "evt-mandate", level: 1 });
  expect(store.getState().config.interventions.some((i) => i.kind === "mandatoryVax")).toBe(true);
  store.getState().toggleIntervention("mandatoryVax", 0);
  expect(store.getState().config.interventions.some((i) => i.kind === "mandatoryVax")).toBe(true);
});

it("cannot lift the Dark Zone once declared", () => {
  const store = createSandboxStore({ seed: () => 5 });
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("declare-dark-zone", { eventId: "evt-dark-zone", level: 2 });
  const declared = () => store.getState().config.interventions.some((i) => i.kind === "darkZone");
  expect(declared()).toBe(true);
  store.getState().toggleIntervention("darkZone", 0);
  expect(declared()).toBe(true);
});

it("moves the Dark Zone books when its orders are issued", () => {
  const store = createSandboxStore({ seed: () => 5 });
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("declare-dark-zone", { eventId: "evt-zone", level: 2 });
  store.getState().issueDirective("send-supplies", { eventId: "evt-supplies", level: 2 });
  store.getState().stepOnce();
  const supplied = store.getState().engine.darkZone();
  expect(supplied?.supplies).toBeGreaterThan(0);
  expect(supplied?.gate).toBe("supply");
  store.getState().issueDirective("look-away", { eventId: "evt-away", level: 2 });
  store.getState().stepOnce();
  // Looking away abandons the zone behind its seal; it does not open the gate.
  expect(store.getState().engine.darkZone()?.gate).toBe("supply");
});

it("spends three supplies on an extraction and reseals the gate", () => {
  const store = createSandboxStore({ seed: () => 5 });
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("declare-dark-zone", { eventId: "evt-zone", level: 2 });
  for (let run = 0; run < 3; run += 1) {
    store.getState().issueDirective("send-supplies", { eventId: `evt-supplies-${run}`, level: 2 });
    store.getState().stepOnce();
  }
  const supplied = store.getState().engine.darkZone()?.supplies ?? 0;
  expect(supplied).toBeGreaterThanOrEqual(3);
  store.getState().issueDirective("pull-people-out", { eventId: "evt-pull", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().engine.darkZone()?.supplies).toBeLessThan(supplied);
  store.getState().issueDirective("look-away", { eventId: "evt-away", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().engine.darkZone()?.gate).toBe("supply");
  store.getState().issueDirective("tighten-the-seal", { eventId: "evt-seal", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().engine.darkZone()?.gate).toBe("sealed");
});

it("lets the inoculation mandate act for its court window before it can be struck", () => {
  const store = createSandboxStore({ seed: () => 5 });
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("order-mandatory-vax", { eventId: "evt-mandate", level: 1 });
  const start = store
    .getState()
    .config.interventions.find((entry) => entry.kind === "mandatoryVax")?.startDay;
  expect(start).toBeDefined();
  const standing = () =>
    store.getState().config.interventions.some((entry) => entry.kind === "mandatoryVax");
  while (store.getState().day < (start ?? 0) + 14) store.getState().stepOnce();
  expect(store.getState().day).toBe((start ?? 0) + 14);
  expect(standing()).toBe(true);
  store.getState().stepOnce();
  expect(store.getState().day).toBe((start ?? 0) + 15);
  expect(standing()).toBe(false);
});

it("introduces a system once, staged, and never repeats it", () => {
  const store = createSandboxStore({ seed: () => 3 });
  store.getState().start(PRESETS.canon);
  // Strain just above zero: real enough to introduce, too small to change the rung.
  store.getState().engine.setStrain(1);
  store.getState().stepOnce();
  expect(store.getState().introduced.has("strain")).toBe(true);
  expect(store.getState().lastCallout?.text).toMatch(/strain/i);
  const spoken = store.getState().lastCallout;
  store.getState().engine.setStrain(2);
  store.getState().stepOnce();
  // It may speak again only if a rung changed; the intro itself is spent.
  if (store.getState().lastCallout !== spoken) {
    expect(store.getState().lastCallout?.text).not.toMatch(/reassurance lowers it/i);
  }
});

it("mirrors an event-driven parameter change into the live config", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().applyPreset("canon");
  store.getState().engine.setParams({ vaccineEfficacy: 0.45 });
  store.getState().stepOnce();
  expect(store.getState().config.params.vaccineEfficacy).toBe(0.45);
  expect(store.getState().initialConfig.params.vaccineEfficacy).toBe(0);
});

it("keeps the initial config fixed while the live config changes", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().applyPreset("canon");
  const initial = store.getState().initialConfig;
  store.getState().issueDirective("mask-up", { eventId: "evt-1", level: 2 });
  store.getState().stepOnce();
  expect(store.getState().config).not.toEqual(initial);
  expect(store.getState().initialConfig).toEqual(initial);
  expect(store.getState().initialConfig.seed).toBe(7);
});

it("loading a scenario resets the run", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.extrapolated);
  store.getState().stepOnce();
  const scenario = {
    v: CURRENT_VERSION,
    name: "x",
    createdAt: "2026-12-08",
    config: PRESETS.canon,
  };
  store.getState().loadScenario(scenario);
  expect(store.getState().day).toBe(0);
  expect(store.getState().config.params.cfr).toBe(0.85);
});

it("records history as the run advances", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.extrapolated);
  store.getState().stepOnce();
  store.getState().stepOnce();
  const { history, day } = store.getState();
  expect(day).toBe(2);
  expect(history.at(2)).not.toBeNull();
  expect(history.at(1)).not.toBeNull();
});

it("enacts agency measures once the outbreak is detected", () => {
  const store = createSandboxStore();
  store.getState().start({ ...PRESETS.extrapolated, autoResponse: "standard" });
  store.getState().advanceDays(120);
  expect(store.getState().config.interventions.length).toBeGreaterThan(0);
});

it("leaves the response manual when auto-response is off", () => {
  const store = createSandboxStore();
  store.getState().start({ ...PRESETS["no-response"] });
  store.getState().advanceDays(120);
  expect(store.getState().config.interventions).toHaveLength(0);
});

it("applies config updates by restarting", () => {
  const store = createSandboxStore();
  store.getState().updateConfig({ seedLocation: "US-NY-NYC-BX", initialInfections: 100 });
  expect(store.getState().config.seedLocation).toBe("US-NY-NYC-BX");
  expect(store.getState().day).toBe(0);
});

it("restarts the run when the story track changes", () => {
  const store = createSandboxStore();
  store.getState().advanceDays(4);
  store.getState().updateConfig({ story: "containment" });
  expect(store.getState().config.story).toBe("containment");
  expect(store.getState().day).toBe(0);
});

it("updates the strength of an active measure", () => {
  const store = createSandboxStore();
  store.getState().toggleIntervention("masking");
  const kind = store.getState().config.interventions[0].kind;
  store.getState().setInterventionStrength(kind, 0.2);
  expect(store.getState().config.interventions[0].strength).toBe(0.2);
});

it("treats scrubbing back as review: it pauses and Play returns to live", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.extrapolated);
  store.getState().advanceDays(10);
  store.getState().play();
  store.getState().seek(3);
  expect(store.getState().day).toBe(3);
  expect(store.getState().playing).toBe(false);
  store.getState().play();
  expect(store.getState().day).toBe(10);
  expect(store.getState().playing).toBe(true);
});

it("closes the dossier when stepping before its event", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().advanceDays(10);
  const event = store.getState().events.find((entry) => entry.day > 0);
  expect(event).toBeDefined();
  store.getState().openDossier(event!.id);
  store.getState().seek(0);
  expect(store.getState().dossierEvent).toBeNull();
});

it("issues a directive at the live day and logs it", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  expect(store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 })).toBe(true);
  expect(store.getState().config.interventions.some((i) => i.kind === "schoolClosure")).toBe(true);
  expect(orders(store.getState())).toHaveLength(1);
  expect(orders(store.getState())[0]?.eventId).toBe("e1");
});

it("refuses a directive while reviewing a past day", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().advanceDays(5);
  store.getState().seek(2);
  expect(store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 })).toBe(false);
  expect(orders(store.getState())).toHaveLength(0);
});

it("refuses a directive past its response window", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  const today = store.getState().engine.day;
  expect(
    store.getState().issueDirective("mask-up", {
      eventId: "e-late",
      level: 2,
      day: today - 3,
      deadlineDays: 2,
    }),
  ).toBe(false);
  expect(orders(store.getState())).toHaveLength(0);
});

it("accepts a directive on the deadline day", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  const today = store.getState().engine.day;
  expect(
    store.getState().issueDirective("mask-up", {
      eventId: "e-edge",
      level: 2,
      day: today - 2,
      deadlineDays: 2,
    }),
  ).toBe(true);
  expect(orders(store.getState())).toHaveLength(1);
});

it("clears the directive log when the run restarts", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 });
  store.getState().start(PRESETS.canon);
  expect(orders(store.getState())).toHaveLength(0);
});

it("allows one directive per event", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  expect(store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 })).toBe(true);
  expect(store.getState().issueDirective("mask-up", { eventId: "e1", level: 2 })).toBe(false);
  expect(orders(store.getState())).toHaveLength(1);
  expect(store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 })).toBe(true);
});

it("pays a directive's cost in government trust", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  const before = resolveTrust(store.getState().config, "contact");
  store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  expect(resolveTrust(store.getState().config, "contact")).toBeLessThan(before);
  expect(orders(store.getState())[0].trustTarget).toBe("government");
});

it("lets a reassuring directive raise government trust", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  const before = resolveTrust(store.getState().config, "contact");
  store.getState().issueDirective("guarantee-deposits", { eventId: "e1", level: 2 });
  expect(resolveTrust(store.getState().config, "contact")).toBeGreaterThan(before);
});

it("pays a medical directive's cost in public-health trust only", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  const govBefore = resolveTrust(store.getState().config, "contact");
  const medBefore = resolveTrust(store.getState().config, "medical");
  store.getState().issueDirective("isolate-cases", { eventId: "e1", level: 2 });
  expect(resolveTrust(store.getState().config, "medical")).toBeLessThan(medBefore);
  // Passive recovery can raise it; what matters is that the medical order
  // never charges the government reservoir.
  expect(resolveTrust(store.getState().config, "contact")).toBeGreaterThanOrEqual(govBefore);
  expect(orders(store.getState())[0].trustTarget).toBe("publicHealth");
});

it("sets a trust reservoir on the engine, clamped", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  store.getState().engine.setTrustReservoir("publicHealth", 2);
  expect(store.getState().engine.configRef.trustPublicHealth).toBe(1);
  store.getState().engine.setTrustReservoir("government", -1);
  expect(store.getState().engine.configRef.trustGovernment).toBe(0);
});

it("slider trust commit drives adherence even when reservoirs were set", () => {
  const store = createSandboxStore();
  store.getState().start({
    ...PRESETS.extrapolated,
    trust: 0.5,
    trustGovernment: 0,
    trustPublicHealth: 0,
    interventions: [
      { kind: "schoolClosure", startDay: 0, strength: 1 },
      { kind: "isolation", startDay: 0, strength: 1 },
    ],
  });
  const before = combinedModifier(store.getState().config, 0);
  // The single public-trust slider commit (Plan 3 interim: one slider writes
  // the legacy scalar and both reservoirs).
  store.getState().updateConfig({ trust: 0.9, trustGovernment: 0.9, trustPublicHealth: 0.9 });
  expect(resolveTrust(store.getState().config, "contact")).toBe(0.9);
  expect(resolveTrust(store.getState().config, "medical")).toBe(0.9);
  expect(combinedModifier(store.getState().config, 0)).toBeLessThan(before);
  // A legacy-only trust write (no reservoirs in the partial) keeps driving
  // both reservoirs in the store, so no caller can strand the slider.
  const raised = combinedModifier(store.getState().config, 0);
  store.getState().updateConfig({ trust: 0.2 });
  expect(resolveTrust(store.getState().config, "contact")).toBe(0.2);
  expect(resolveTrust(store.getState().config, "medical")).toBe(0.2);
  expect(combinedModifier(store.getState().config, 0)).toBeGreaterThan(raised);
});

it("reveals queued arrivals one at a time", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const arrival = {
    id: "queue-1",
    day: 1,
    level: 2 as const,
    title: "Queued arrival",
    body: "Body",
    severity: "warning" as const,
    actions: ["mask-up" as const],
  };
  store.setState({ arrivalQueue: [arrival, { ...arrival, id: "queue-2" }] });
  store.getState().revealNext();
  expect(store.getState().arrivalQueue.map((entry) => entry.id)).toEqual(["queue-2"]);
  expect(store.getState().dossierEvent).toContain("queue-1");
  store.getState().dismissArrivals();
  expect(store.getState().arrivalQueue).toHaveLength(0);
});
it("refuses an order for a world-level event", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const before = store.getState().config.interventions.length;
  const issued = store.getState().issueDirective("mask-up", { eventId: "world-1", level: 0 });
  expect(issued).toBe(false);
  expect(store.getState().resolutions).toHaveLength(0);
  expect(store.getState().config.interventions).toHaveLength(before);
});
it("never lifts a guard deployment", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const beforeTrust = store.getState().config.trustGovernment ?? 0.5;
  store.getState().issueDirective("deploy-guard", { eventId: "unrest-1", level: 1 });
  const deployed = () =>
    store.getState().config.interventions.some((entry) => entry.kind === "guardDeployment");
  expect(deployed()).toBe(true);
  expect(store.getState().config.trustGovernment ?? 0.5).toBeLessThan(beforeTrust);
  // The toggle is the ordinary way to lift a measure; for the guard it must do nothing.
  store.getState().toggleIntervention("guardDeployment");
  expect(deployed()).toBe(true);
});
it("the reassurance order restores trust and eases strain", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const event = store.getState().events[0];
  const beforeTrust = store.getState().config.trustGovernment ?? 0.5;
  const beforeStrain = store.getState().config.strain ?? 0;
  store.setState({ config: { ...store.getState().config, strain: beforeStrain + 20 } });
  const ok = store
    .getState()
    .issueDirective("public-address", { eventId: event?.id ?? "e1", level: 1 });
  expect(ok).toBe(true);
  expect(store.getState().config.trustGovernment ?? 0.5).toBeGreaterThan(beforeTrust);
  expect(store.getState().config.strain ?? 0).toBeLessThan(beforeStrain + 20);
});
it("records a deliberate hold and charges it to trust and strain", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const before = store.getState().config;
  store.getState().holdEvent("e1");
  expect(handledEventIds(store.getState().resolutions).has("e1")).toBe(true);
  expect(store.getState().config.trustGovernment).toBeLessThan(
    before.trustGovernment ?? before.trust ?? 0.5,
  );
  expect(store.getState().config.strain ?? 0).toBeGreaterThan(before.strain ?? 0);
});
it("steps exactly one day", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const before = store.getState().day;
  store.getState().stepPrimary();
  expect(store.getState().day).toBe(before + 1);
});

it("clears the post-step report when the player seeks to another day", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().stepPrimary();
  expect(store.getState().lastStep).not.toBeNull();
  store.getState().seek(0);
  expect(store.getState().lastStep).toBeNull();
});

it("pauses autoplay when stepping a day", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().advanceDays(8);
  store.getState().play();
  store.getState().stepPrimary();
  expect(store.getState().playing).toBe(false);
  expect(store.getState().day).toBe(9);
});

it("keeps continuous autoplay off through the act-0 window", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.getState().play();
  expect(store.getState().playing).toBe(false);
  expect(store.getState().lastCallout?.text).toMatch(/autoplay is held through the opening/i);
  store.getState().advanceDays(ACT_ZERO_WINDOW.lastDay + 1);
  store.getState().play();
  expect(store.getState().playing).toBe(true);
  store.getState().pause();
});

it("resolves the post-decision day without leaving autoplay on in act 0", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.setState({ playing: true });
  store.getState().holdEvent("e1");
  expect(store.getState().day).toBe(1);
  expect(store.getState().playing).toBe(false);
});

it("recognises a decision that must stop autoplay", () => {
  const condition = conditionOf({
    hospitalLoad: 0.3,
    trustGovernment: 0.6,
    trustPublicHealth: 0.6,
    strain: 0,
    deaths: 0,
    deathsYesterday: 0,
    loadYesterday: 0.3,
  });
  const decision = {
    id: "e",
    day: 3,
    level: 2 as const,
    title: "T",
    body: "B",
    severity: "warning" as const,
    actions: ["mask-up" as const],
  };
  expect(shouldAutoPause([decision], condition, DEFAULT_INTERRUPT_BUDGET)).toBe(true);
});

it("defaults auto-pause on and lets the player turn it off", () => {
  const store = createSandboxStore({ seed: () => 7 });
  expect(store.getState().autoPause).toBe(true);
  store.getState().setAutoPause(false);
  expect(store.getState().autoPause).toBe(false);
});

it("auto-pauses autoplay when the condition is collapsing", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({ ...PRESETS.canon, trust: 0, trustGovernment: 0, trustPublicHealth: 0 });
  // Days after the opening are quiet, so only the collapsing condition can stop the clock.
  store.getState().advanceDays(8);
  store.getState().play();
  store.getState().advanceDays(1);
  expect(store.getState().playing).toBe(false);
});

it("pauses and opens the verdict on collapse even when auto-pause is off", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({ ...PRESETS.canon, trust: 0, trustGovernment: 0, trustPublicHealth: 0 });
  store.getState().setAutoPause(false);
  store.getState().play();
  store.getState().advanceDays(1);
  expect(store.getState().playing).toBe(false);
  expect(store.getState().runEnd).toBe("collapsed");
  expect(store.getState().verdictOpen).toBe(true);
  // The collapse opens the verdict once; aftermath leaves it closed.
  store.getState().continueAftermath();
  store.getState().advanceDays(1);
  expect(store.getState().verdictOpen).toBe(false);
});

it("reads the saved interruption budget when auto-pausing", () => {
  const silenced = Object.fromEntries(
    Object.keys(DEFAULT_INTERRUPT_BUDGET).map((category) => [category, false]),
  );
  window.localStorage.setItem(INTERRUPT_BUDGET_KEY, JSON.stringify(silenced));
  try {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().start(PRESETS.canon);
    store.getState().advanceDays(8);
    store.getState().play();
    store.getState().advanceDays(3);
    // Day 3 carries a decision and an archive-linked warning; with every
    // category silenced nothing may interrupt, so the clock keeps running.
    expect(store.getState().playing).toBe(true);
  } finally {
    window.localStorage.removeItem(INTERRUPT_BUDGET_KEY);
  }
});

it("interrupts for a category the saved budget enables", () => {
  window.localStorage.setItem(
    INTERRUPT_BUDGET_KEY,
    JSON.stringify({ ...DEFAULT_INTERRUPT_BUDGET, decision: false, lore: true }),
  );
  try {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().start(PRESETS.canon);
    store.getState().advanceDays(8);
    store.getState().play();
    // No world-shaking event runs on day zero: walk to the first archive-linked
    // arrival, which is lore-tier. With decisions off, only the lore flag can
    // stop the clock.
    let elapsed = 0;
    while (store.getState().playing && elapsed < 120) {
      store.getState().advanceDays(1);
      elapsed += 1;
    }
    expect(elapsed).toBeLessThan(120);
    expect(store.getState().playing).toBe(false);
    expect(store.getState().events.some((event) => event.archiveId && event.day > 0)).toBe(true);
  } finally {
    window.localStorage.removeItem(INTERRUPT_BUDGET_KEY);
  }
});

it("ends a run at the horizon and opens the verdict", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({
    ...PRESETS.mild,
    autoResponse: "off",
    trust: 1,
    trustGovernment: 1,
    trustPublicHealth: 1,
    interventions: [],
  });
  store.getState().advanceDays(365);
  expect(store.getState().day).toBe(365);
  expect(store.getState().runEnd).toBe("horizon");
  expect(store.getState().verdictOpen).toBe(true);
  // The automatic end reaches the ledger, not only the verdict.
  expect(store.getState().runHistory[0]).toMatchObject({ reason: "horizon", day: 365 });
});

it("offers contained after fourteen zero-active days without forcing the end", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({ ...PRESETS.extrapolated, initialInfections: 0, autoResponse: "off" });
  store.getState().advanceDays(15);
  expect(store.getState().pendingEnd).toBe("contained");
  expect(store.getState().runEnd).toBeNull();
  expect(store.getState().verdictOpen).toBe(false);
  // Declining the offer keeps the run going and does not re-offer every day.
  store.getState().dismissPendingEnd();
  store.getState().advanceDays(1);
  expect(store.getState().pendingEnd).toBe("dismissed");
});

it("offers a protected end above the coverage threshold", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({
    ...PRESETS.extrapolated,
    initialInfections: 0,
    autoResponse: "off",
    params: { ...PRESETS.extrapolated.params, initialImmuneFraction: 0.8 },
  });
  store.getState().advanceDays(1);
  expect(store.getState().pendingEnd).toBe("protected");
});

it("ends on collapse and continues in aftermath", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({ ...PRESETS.canon, trust: 0, trustGovernment: 0, trustPublicHealth: 0 });
  store.getState().advanceDays(5);
  expect(store.getState().runEnd).toBe("collapsed");
  expect(store.getState().verdictOpen).toBe(true);
  expect(store.getState().playing).toBe(false);
  expect(store.getState().runHistory[0]).toMatchObject({ reason: "collapsed" });
  store.getState().continueAftermath();
  expect(store.getState().verdictOpen).toBe(false);
  expect(store.getState().aftermath).toBe(true);
});

it("marks an abandoned run and reopens the verdict from the run menu", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().abandonRun();
  expect(store.getState().runEnd).toBe("abandoned");
  expect(store.getState().verdictOpen).toBe(true);
  store.getState().closeVerdict();
  expect(store.getState().verdictOpen).toBe(false);
  store.getState().openVerdict();
  expect(store.getState().verdictOpen).toBe(true);
  store.getState().start(PRESETS.canon);
  expect(store.getState().runEnd).toBeNull();
  expect(store.getState().verdictOpen).toBe(false);
});

it("opens the horizon verdict even while an early end is offered", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start({
    ...PRESETS.mild,
    autoResponse: "off",
    trust: 1,
    trustGovernment: 1,
    trustPublicHealth: 1,
    interventions: [],
    params: { ...PRESETS.mild.params, initialImmuneFraction: 0.8 },
  });
  // The protected offer is up for the whole run; the horizon still ends it.
  store.getState().advanceDays(365);
  expect(store.getState().day).toBe(365);
  expect(store.getState().pendingEnd).toBeNull();
  expect(store.getState().runEnd).toBe("horizon");
  expect(store.getState().verdictOpen).toBe(true);
});

it("opens the horizon verdict when an offer is declined at the horizon", () => {
  const store = createSandboxStore({ seed: () => 7 });
  // The state a declined offer can leave behind on the last day: the clock
  // cannot advance, so declining must land the horizon verdict itself.
  store.setState({ day: 365, pendingEnd: "protected" });
  store.getState().dismissPendingEnd();
  expect(store.getState().pendingEnd).toBeNull();
  expect(store.getState().runEnd).toBe("horizon");
  expect(store.getState().verdictOpen).toBe(true);
});

it("activates archive entries as archive-linked events arrive", () => {
  const store = createSandboxStore({ seed: () => 7 });
  // Day zero files only the briefing; more entries arrive with the outbreak.
  const start = selectArchiveActivated(store.getState().events).size;
  let elapsed = 0;
  while (elapsed < 10 && selectArchiveActivated(store.getState().events).size === start) {
    store.getState().advanceDays(1);
    elapsed += 1;
  }
  const linked = store.getState().events.filter((event) => event.archiveId);
  expect(linked.length).toBeGreaterThan(0);
  for (const event of linked) {
    expect(selectArchiveActivated(store.getState().events).has(event.archiveId!)).toBe(true);
  }
});

it("resets activated entries when a new scenario starts", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.setState({ events: [...store.getState().events, archiveEvent("AFT-DOC-004")] });
  expect(selectArchiveActivated(store.getState().events).has("AFT-DOC-004")).toBe(true);
  store.getState().applyPreset("canon");
  expect(selectArchiveActivated(store.getState().events).has("AFT-DOC-004")).toBe(false);
});

it("activates archive entries as their events arrive", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  const before = new Set(selectArchiveActivated(store.getState().events));
  store.getState().advanceDays(5);
  const linked = store
    .getState()
    .events.find((event) => event.day > 0 && event.archiveId && !before.has(event.archiveId));
  expect(linked).toBeDefined();
  expect(selectArchiveActivated(store.getState().events).has(linked!.archiveId!)).toBe(true);
});

it("resets activated entries when the config restarts the run", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.setState({ events: [...store.getState().events, archiveEvent("AFT-DOC-004")] });
  expect(selectArchiveActivated(store.getState().events).has("AFT-DOC-004")).toBe(true);
  store.getState().updateConfig({ initialInfections: 12 });
  expect(selectArchiveActivated(store.getState().events).has("AFT-DOC-004")).toBe(false);
});

it("opens the newest interrupt-tier arrival in the dossier when autoplay pauses", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.setState({ playing: true });
  store.getState().advanceDays(3);
  expect(store.getState().playing).toBe(false);
  const opened = store.getState().dossierEvent;
  expect(opened).not.toBeNull();
  expect(store.getState().focusedEvent).toBe(opened);
  const event = store.getState().events.find((entry) => eventKey(entry) === opened);
  expect(event).toBeDefined();
  expect(event!.day).toBeLessThanOrEqual(store.getState().day);
});

it("leaves an already-open dossier alone when an interrupt pauses autoplay", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  const first = store.getState().events[0];
  expect(first).toBeDefined();
  store.getState().openDossier(eventKey(first!));
  store.setState({ playing: true });
  store.getState().advanceDays(3);
  expect(store.getState().playing).toBe(false);
  expect(store.getState().dossierEvent).toBe(eventKey(first!));
});

it("records a branch thread and schedules its follow-ups when a directive is issued", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  expect(store.getState().issueDirective("close-schools", { eventId: "e-branch", level: 2 })).toBe(
    true,
  );
  const { threads } = store.getState();
  expect(threads.flags.some((flag) => flag.id === "schools-closed")).toBe(true);
  expect(threads.scheduled.length).toBeGreaterThan(0);
  expect(threads.scheduled.every((entry) => entry.flagId === "schools-closed")).toBe(true);
  expect(threads.scheduled.some((entry) => entry.dueDay > store.getState().day)).toBe(true);
});
it("advances one day after an order when auto-advance is on", () => {
  const store = createSandboxStore({ seed: () => 7 });
  expect(store.getState().autoAdvance).toBe(true);
  expect(store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 })).toBe(true);
  expect(store.getState().day).toBe(1);
  expect(store.getState().lastStep?.cause).toEqual({
    kind: "order",
    label: "Shut the schools and universities",
  });
});

it("stays on the day after an order when auto-advance is off", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().setAutoAdvance(false);
  try {
    store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
    expect(store.getState().day).toBe(0);
  } finally {
    store.getState().setAutoAdvance(true);
  }
});

it("advances one day after a hold", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().holdEvent("e1");
  expect(store.getState().day).toBe(1);
  expect(store.getState().lastStep?.cause).toEqual({ kind: "hold", label: "HELD" });
});

it("holds the post-decision step until the clock is released", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().hold();
  expect(store.getState().held).toBe(true);
  store.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  expect(store.getState().day).toBe(0);
  expect(store.getState().lastStep).toBeNull();
  store.getState().play();
  expect(store.getState().held).toBe(false);
  store.getState().issueDirective("mask-up", { eventId: "e2", level: 2 });
  expect(store.getState().day).toBe(1);
});

it("stops a horizon jump on an interrupting arrival and opens it", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.getState().advanceToHorizon(30);
  expect(store.getState().day).toBeLessThan(30);
  expect(store.getState().dossierEvent).not.toBeNull();
  expect(store.getState().arrivalQueue.length).toBeGreaterThan(0);
});

it("jumps the whole way when nothing interrupts", () => {
  const silenced = Object.fromEntries(
    Object.keys(DEFAULT_INTERRUPT_BUDGET).map((category) => [category, false]),
  );
  window.localStorage.setItem(INTERRUPT_BUDGET_KEY, JSON.stringify(silenced));
  try {
    const store = createSandboxStore({ seed: () => 7 });
    store.getState().start(PRESETS.canon);
    store.getState().advanceToHorizon(3);
    expect(store.getState().day).toBe(3);
    expect(store.getState().playing).toBe(false);
  } finally {
    window.localStorage.removeItem(INTERRUPT_BUDGET_KEY);
  }
});

it("delivers a scheduled follow-up on its due day, names the choice, and never repeats it", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.setState({
    threads: recordChoice(store.getState().threads, {
      flagId: "test-measure",
      label: "Test measure",
      day: 0,
      duration: { kind: "days", days: 30 },
      sourceEventId: "e-test",
      followUps: [
        {
          id: "test-follow-up",
          afterDays: 1,
          title: "The measure comes back",
          body: "The desk wants an answer.",
          severity: "warning",
          level: 2,
        },
      ],
    }),
  });
  store.getState().advanceDays(1);
  const delivered = store.getState().events.filter((entry) => entry.id === "thread-test-follow-up");
  expect(delivered).toHaveLength(1);
  expect(delivered[0]?.attribution).toMatch(/Test measure/);
  expect(store.getState().arrivalQueue.some((entry) => entry.id === "thread-test-follow-up")).toBe(
    true,
  );
  expect(store.getState().threads.scheduled).toHaveLength(0);
  store.getState().advanceDays(1);
  expect(
    store.getState().events.filter((entry) => entry.id === "thread-test-follow-up"),
  ).toHaveLength(1);
});

it("keeps the event log in arrival order across delivered follow-ups", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.extrapolated);
  store.setState({
    threads: recordChoice(store.getState().threads, {
      flagId: "ordered-measure",
      label: "Ordered measure",
      day: 0,
      duration: { kind: "permanent" },
      sourceEventId: "e-ordered",
      followUps: [
        {
          id: "ordered-follow-up",
          afterDays: 1,
          title: "Filed on time",
          body: "",
          severity: "info",
          level: 2,
        },
      ],
    }),
  });
  store.getState().advanceDays(5);
  const days = store.getState().events.map((entry) => entry.day);
  expect(days).toEqual([...days].sort((a, b) => a - b));
});

it("unlocks the archive entry of a delivered follow-up", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  const before = selectArchiveActivated(store.getState().events).size;
  store.setState({
    threads: recordChoice(store.getState().threads, {
      flagId: "archive-measure",
      label: "Archive measure",
      day: 0,
      duration: { kind: "permanent" },
      sourceEventId: "e-archive",
      followUps: [
        {
          id: "archive-follow-up",
          afterDays: 1,
          title: "Filed later",
          body: "",
          severity: "info",
          level: 2,
          archiveId: "RSP-ANL-004",
        },
      ],
    }),
  });
  store.getState().advanceDays(1);
  const activated = selectArchiveActivated(store.getState().events);
  expect(activated.size).toBeGreaterThan(before);
  expect(activated.has("RSP-ANL-004")).toBe(true);
});

it("counts a delivered follow-up in the day report", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.setState({
    threads: recordChoice(store.getState().threads, {
      flagId: "counted-measure",
      label: "Counted measure",
      day: 0,
      duration: { kind: "permanent" },
      sourceEventId: "e-count",
      followUps: [
        {
          id: "counted-follow-up",
          afterDays: 1,
          title: "Counted",
          body: "",
          severity: "info",
          level: 2,
        },
      ],
    }),
  });
  const before = store.getState().events.length;
  store.getState().advanceDays(1);
  expect(store.getState().lastStep?.newEvents).toBe(store.getState().events.length - before);
});

it("drops an arrival from the queue when its event is opened", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const arrival = {
    id: "queued-event",
    day: 0,
    level: 2 as const,
    title: "Queued",
    body: "",
    severity: "info" as const,
  };
  store.setState({ events: [arrival], arrivalQueue: [arrival] });
  store.getState().openDossier("queued-event");
  expect(store.getState().arrivalQueue).toHaveLength(0);
});

it("charges a hold once and advances one day even when repeated", () => {
  const store = createSandboxStore({ seed: () => 7 });
  const previous = store.getState().autoAdvance;
  store.getState().setAutoAdvance(true);
  try {
    store.getState().holdEvent("e1");
    const once = {
      day: store.getState().day,
      trust: store.getState().config.trustGovernment,
      strain: store.getState().config.strain,
    };
    store.getState().holdEvent("e1");
    expect(store.getState().day).toBe(once.day);
    expect(store.getState().config.trustGovernment).toBe(once.trust);
    expect(store.getState().config.strain).toBe(once.strain);
  } finally {
    store.getState().setAutoAdvance(previous);
  }
});

it("opens promises with owner and deadline, caps the count, and renegotiates", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  for (let index = 0; index < MAX_ACTIVE_PROMISES + 1; index += 1) {
    store.setState({
      threads: recordChoice(store.getState().threads, {
        flagId: `flag-${index}`,
        label: `Measure ${index}`,
        day: 0,
        duration: { kind: "days", days: 30 },
        sourceEventId: `e-${index}`,
        followUps: [
          {
            id: `promise-${index}`,
            afterDays: 1,
            title: `Promise ${index}`,
            body: "Answer due.",
            severity: "warning",
            level: 2,
            expects: { owner: "Department of Health", deadlineDays: 5 },
          },
        ],
      }),
    });
  }
  store.getState().advanceDays(1);
  const promises = store.getState().threads.promises;
  expect(promises).toHaveLength(MAX_ACTIVE_PROMISES);
  const oldest = promises[0];
  expect(oldest?.owner).toBe("Department of Health");
  expect(oldest?.deadlineDay).toBe(6);
  const event = store.getState().events.find((entry) => entry.id === `thread-${oldest?.id}`);
  expect(event?.stats).toEqual(
    expect.arrayContaining([
      { label: "OWNER", value: "Department of Health" },
      { label: "DEADLINE", value: `D${oldest?.deadlineDay}` },
    ]),
  );
  store.getState().renegotiatePromise(oldest!.id);
  expect(store.getState().threads.promises[0]?.deadlineDay).toBe(6 + RENEGOTIATION_DAYS);
  expect(store.getState().threads.promises[0]?.renegotiations).toBe(1);
  store.getState().settlePromise(oldest!.id);
  expect(store.getState().threads.promises).toHaveLength(MAX_ACTIVE_PROMISES - 1);
});

it("never auto-opens a delivered follow-up over an interrupting event", () => {
  const store = createSandboxStore({ seed: () => 7 });
  store.getState().start(PRESETS.canon);
  store.setState({
    threads: recordChoice(store.getState().threads, {
      flagId: "test-decision",
      label: "Test decision",
      day: 0,
      duration: { kind: "days", days: 30 },
      sourceEventId: "e-decision",
      followUps: [
        {
          id: "test-decision-follow-up",
          afterDays: 1,
          title: "The decision comes back",
          body: "Answer the desk.",
          severity: "danger",
          level: 2,
          actions: ["public-address"],
        },
      ],
    }),
  });
  store.getState().advanceToHorizon(2);
  expect(store.getState().dossierEvent).not.toBe("thread-test-decision-follow-up");
  expect(
    store.getState().arrivalQueue.some((entry) => entry.id === "thread-test-decision-follow-up"),
  ).toBe(true);
});

it("seeds the cast with the run and keeps it across a seek", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  expect(store.getState().cast.members).toHaveLength(24);
  expect(store.getState().cast).toEqual(createCast(PRESETS.canon.seed));
  const seeded = store.getState().cast;
  store.getState().stepOnce();
  store.getState().seek(0);
  expect(store.getState().cast).toBe(seeded);
});

it("keeps a dead cast member dead when the clock is sought back", () => {
  const store = createSandboxStore();
  store.getState().start(PRESETS.canon);
  while (store.getState().day < 25) store.getState().stepOnce();
  const cast = store.getState().cast;
  const death = castMember(cast, "er-nurse").death;
  expect(death).toBeDefined();
  const reported = store.getState().events.find((event) => event.castDeath?.voice === "er-nurse");
  expect(reported).toBeDefined();
  expect(reported?.body).not.toContain("{{cast:");
  expect(reported?.body).toContain(castMember(cast, "er-nurse").name.display);
  expect(reported?.attribution?.startsWith(castMember(cast, "security-guard").name.display)).toBe(
    true,
  );
  store.getState().seek(0);
  expect(store.getState().day).toBe(0);
  expect(castMember(store.getState().cast, "er-nurse").death).toEqual(death);
  store.getState().seek(8);
  expect(castMember(store.getState().cast, "er-nurse").death).toEqual(death);
  store.getState().seek(death?.day ?? 0);
  expect(castMember(store.getState().cast, "er-nurse").death).toEqual(death);
});
