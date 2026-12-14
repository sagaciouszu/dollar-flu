import { autoResponseStep } from "@/lib/auto-response";
import { applyIntervention } from "@/lib/interventions";
import { snapOf, snapWithHospitalized } from "@/sim/__tests__/helpers";
import { PRESETS } from "@/sim/presets";

it("enacts the ladder only after detection plus lag", () => {
  const config = { ...PRESETS.extrapolated, autoResponse: "standard" as const };
  const quiet = snapOf(0, "US", 1);
  expect(autoResponseStep(config, 5, quiet, null)).toBeNull();
  const hot = snapWithHospitalized("US", 40);
  expect(autoResponseStep(config, 20, hot, 10)).toBeNull();
  expect(autoResponseStep(config, 40, hot, 10)?.kind).toBe("isolation");
  expect(autoResponseStep({ ...config, autoResponse: "off" }, 40, hot, 10)).toBeNull();
});

it("walks the ladder without repeating steps", () => {
  const hot = snapWithHospitalized("US", 40);
  const base = { ...PRESETS.extrapolated, autoResponse: "standard" as const };
  const withIsolation = applyIntervention(base, "isolation", 24, 0.7);
  expect(autoResponseStep(withIsolation, 40, hot, 10)?.kind).toBe("ringVax");
  const withRing = applyIntervention(withIsolation, "ringVax", 25, 0.7);
  expect(autoResponseStep(withRing, 40, hot, 10)?.kind).toBe("massVax");
});

it("counts only active measures as enacted, so an ended campaign can restart", () => {
  const hot = snapWithHospitalized("US", 40);
  const base = applyIntervention(
    applyIntervention(PRESETS.extrapolated, "isolation", 1, 0.7),
    "ringVax",
    2,
    0.7,
  );
  const ended = applyIntervention(base, "massVax", 3, 0.9, 10);
  expect(autoResponseStep(ended, 30, hot, 10)?.kind).toBe("massVax");
  const paused = applyIntervention(base, "massVax", 25, 0, 40);
  expect(autoResponseStep(paused, 30, hot, 10)?.kind).toBe("travelIntl");
});

it("responds faster when aggressive", () => {
  const hot = snapWithHospitalized("US", 40);
  const standard = {
    ...PRESETS.extrapolated,
    autoResponse: "standard" as const,
  };
  const aggressive = { ...standard, autoResponse: "aggressive" as const };
  expect(autoResponseStep(standard, 17, hot, 10)).toBeNull();
  expect(autoResponseStep(aggressive, 17, hot, 10)?.kind).toBe("isolation");
});
