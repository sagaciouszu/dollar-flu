import { expect, it } from "vitest";
import {
  darkZoneCellValue,
  STRIP_CELL_IDS,
  utilityCellValue,
} from "@/components/period/useSystems";
import { initialUtilities, UTILITY_SYSTEMS, utilitiesReading } from "@/sim/utilities";

it("prints command integrity in the strip and keeps the instrument-line numbers out", () => {
  // Command integrity is computed for the strip and has no other surface.
  expect(STRIP_CELL_IDS.has("command")).toBe(true);
  for (const id of UTILITY_SYSTEMS) expect(STRIP_CELL_IDS.has(id), id).toBe(true);
  for (const id of ["civil", "cash", "dark-zone"]) expect(STRIP_CELL_IDS.has(id), id).toBe(true);
  // These are on the instrument line and must not be repeated.
  for (const id of ["transmission", "wards", "gov", "pub", "strain"]) {
    expect(STRIP_CELL_IDS.has(id), id).toBe(false);
  }
});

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
