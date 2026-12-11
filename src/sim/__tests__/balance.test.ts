import { describe, expect, it } from "vitest";
import { balanceRows, placeholderRows } from "@/sim/model/balance";
import { MEASURES } from "@/sim/model/measures";

describe("balance table", () => {
  it("lists every measure with contact and fatigue", () => {
    const rows = balanceRows();
    expect(rows.length).toBeGreaterThanOrEqual(Object.keys(MEASURES).length);
    for (const kind of Object.keys(MEASURES)) {
      expect(rows.some((row) => row.id === `measure.${kind}.contact`)).toBe(true);
      expect(rows.some((row) => row.id === `measure.${kind}.fatigue`)).toBe(true);
    }
  });

  it("flags placeholders", () => {
    const placeholders = placeholderRows();
    expect(placeholders.length).toBeGreaterThan(0);
    for (const row of placeholders) expect(row.evidence.provenance).toBe("placeholder");
  });

  it("keeps canon and research anchors out of the placeholder list", () => {
    const ids = placeholderRows().map((row) => row.id);
    expect(ids).not.toContain("preset.canon.cfr");
    expect(ids).not.toContain("measure.masking.contact");
    expect(ids).not.toContain("preset.smallpox-realistic.r0");
  });
});
