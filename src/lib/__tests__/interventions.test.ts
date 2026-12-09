import { applyIntervention, removeIntervention } from "@/lib/interventions";
import { activeModifiers, adherence, combinedModifier } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";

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
  const fresh = adherence(0, "schoolClosure");
  const month = adherence(30, "schoolClosure");
  const quarter = adherence(120, "schoolClosure");
  expect(fresh).toBeCloseTo(1, 12);
  expect(month).toBeLessThan(fresh);
  expect(quarter).toBeLessThan(month);
  // ~54-day half-life: after 4 weeks ~70% of the effect remains above the floor.
  expect(month).toBeGreaterThan(0.6);
  expect(adherence(120, "masking")).toBe(1);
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
