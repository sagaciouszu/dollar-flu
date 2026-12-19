import { applyIntervention, removeIntervention } from "@/lib/interventions";
import {
  activeModifiers,
  adherence,
  BUNDLE_REDUCTION_CAP,
  combinedModifier,
  vaccineProtection,
} from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
import { PRESETS } from "@/sim/presets";
import type { InterventionKind } from "@/sim/types";

it("clamps start days and is idempotent", () => {
  const a = applyIntervention(PRESETS.extrapolated, "masking", -10, 0.5);
  expect(a.interventions).toHaveLength(1);
  expect(a.interventions[0].startDay).toBe(0);
  const b = applyIntervention(a, "masking", 99, 0.5);
  expect(b.interventions).toHaveLength(1);
  expect(b.interventions[0].startDay).toBe(99);
});

it("past-horizon and toggled-off interventions are inert", () => {
  const c = applyIntervention(PRESETS.extrapolated, "travelIntl", 800, 1);
  expect(activeModifiers(c, 100).travelIntl).toBeUndefined();
  expect(activeModifiers(removeIntervention(c, "travelIntl"), 100).travelIntl).toBeUndefined();
});

it("an active intervention reduces the contact modifier", () => {
  const c = applyIntervention(PRESETS.extrapolated, "schoolClosure", 10, 1);
  expect(combinedModifier(c, 20)).toBeLessThan(combinedModifier(c, 5));
});

it("adherence decays for distancing measures but holds for masks", () => {
  // Fresh adherence is the trust curve at the calibrated default (0.35):
  // 0.6 + 0.8 * 0.35 = 0.88.
  const fresh = adherence(0, "schoolClosure");
  const month = adherence(30, "schoolClosure");
  const quarter = adherence(120, "schoolClosure");
  expect(fresh).toBeCloseTo(0.88, 12);
  expect(month).toBeLessThan(fresh);
  expect(quarter).toBeLessThan(month);
  // ~54-day half-life: after 4 weeks ~70% of the effect remains above the floor.
  expect(month).toBeGreaterThan(0.6);
  expect(adherence(120, "masking")).toBeCloseTo(0.88, 12);
});

it("ramps a mask mandate up instead of decaying it", () => {
  // Mask wearing rose while distancing fell (05-civic-response 3.1): the
  // mandate starts imperfect and reaches full adherence in a month, then
  // holds. The trust curve is the calibrated default (0.88).
  expect(adherence(1, "masking")).toBeLessThan(adherence(30, "masking"));
  expect(adherence(30, "masking")).toBeCloseTo(0.88, 12);
});

it("credits a vaccine to protection, not contacts, in the susceptibility channel", () => {
  const base = {
    ...PRESETS.canon,
    adherenceDecay: false,
    params: { ...PRESETS.canon.params, vaccineEfficacy: 0.45 },
    interventions: [{ kind: "massVax" as const, startDay: 0, strength: 1 }],
  };
  // Contact channel (now opt-in): the vaccine cuts contacts, as it used to.
  const contact = { ...base, vaccineChannel: "contact" as const };
  expect(combinedModifier(contact, 10)).toBeCloseTo(1 - 0.35 * 0.45, 6);
  expect(vaccineProtection(contact, 10)).toBe(0);
  // The default susceptibility channel: the same campaign protects people
  // instead, and the protection is NOT inside the bundle cap.
  expect(combinedModifier(base, 10)).toBe(1);
  expect(vaccineProtection(base, 10)).toBeCloseTo(0.35 * 0.45, 6);
});

it("trust scales adherence", () => {
  expect(adherence(120, "workplace", 0.9)).toBeGreaterThan(adherence(120, "workplace", 0.1));
});

it("combinedModifier fades a long-running measure and honours the knob", () => {
  const c = applyIntervention(PRESETS.extrapolated, "schoolClosure", 0, 1);
  const early = combinedModifier(c, 1);
  const late = combinedModifier(c, 120);
  expect(late).toBeGreaterThan(early);
  expect(combinedModifier({ ...c, adherenceDecay: false }, 120)).toBeCloseTo(
    combinedModifier({ ...c, adherenceDecay: false }, 1),
    12,
  );
});

it("endDay retires a temporary measure", () => {
  const c = applyIntervention(PRESETS.extrapolated, "bankHoliday", 10, 1, 20);
  expect(activeModifiers(c, 15).bankHoliday).toBe(1);
  expect(activeModifiers(c, 20).bankHoliday).toBeUndefined();
});

it("preserves severity when replacing an entry, unless explicitly overridden or cleared", () => {
  const profile = {
    restriction: 4 as const,
    enforcement: 2 as const,
    legality: 1 as const,
    coverage: 0.8,
  };
  const withSev = applyIntervention(PRESETS.extrapolated, "workplace", 0, 1, 90, profile);
  expect(withSev.interventions[0]?.severity).toEqual(profile);

  // Edit (strength/endDay supplied by caller): no explicit profile -> inherited.
  const edited = applyIntervention(withSev, "workplace", 0, 0.4, 90);
  expect(edited.interventions[0]?.severity).toEqual(profile);
  expect(edited.interventions[0]?.strength).toBe(0.4);
  expect(edited.interventions[0]?.endDay).toBe(90);

  // Explicit new profile replaces the inherited one.
  const replacement = {
    restriction: 1 as const,
    enforcement: 0 as const,
    legality: 0 as const,
    coverage: 0.5,
  };
  const overridden = applyIntervention(withSev, "workplace", 5, 0.9, undefined, replacement);
  expect(overridden.interventions[0]?.severity).toEqual(replacement);

  // Explicit null clears the profile.
  const cleared = applyIntervention(withSev, "workplace", 5, 0.9, undefined, null);
  expect(cleared.interventions[0]?.severity).toBeUndefined();

  // A kind with no prior severity-bearing entry stays neutral.
  const neutral = applyIntervention(PRESETS.extrapolated, "masking", 0, 0.5);
  expect(neutral.interventions[0]?.severity).toBeUndefined();
});

it("caps the bundle at the observed 77-85% reduction", () => {
  const all = Object.keys(MEASURES).map((kind) => ({
    kind: kind as InterventionKind,
    startDay: 0,
    strength: 1,
  }));
  const config = { ...PRESETS.extrapolated, interventions: all };
  expect(BUNDLE_REDUCTION_CAP).toBe(0.78);
  expect(combinedModifier(config, 1)).toBeCloseTo(0.22, 5);
});
