import { expect, it } from "vitest";
import { darkZoneCellValue, utilityCellValue } from "@/components/period/useSystems";
import { initialUtilities, utilitiesReading } from "@/sim/utilities";

it("names the cause only when a utility is not nominal", () => {
  const fresh = utilitiesReading(initialUtilities());
  expect(utilityCellValue(fresh.systems.power)).toBe("NOMINAL");

  const state = initialUtilities();
  state.systems.power = {
    ...state.systems.power,
    integrity: 0.3,
    pressure: 0.6,
    terms: { demand: 0.45, maintenance: 0.1, distrust: 0.15, relief: 0 },
  };
  const stressed = utilitiesReading(state);
  expect(stressed.systems.power.rung).toBe("failing");
  expect(utilityCellValue(stressed.systems.power)).toBe("FAILING · DEMAND");
});

it("prints the zone's contamination and gate in the strip", () => {
  expect(darkZoneCellValue({ contamination: 62, supplies: 4.5, gateWord: "SEALED" })).toBe(
    "62 · SUP 4.5 · SEALED",
  );
});
