import { STATUS, statusOfLoad, statusOfSeverity } from "@/lib/status";

it("maps severities to one status language", () => {
  expect(statusOfSeverity("danger")).toBe("critical");
  expect(statusOfSeverity("warning")).toBe("alert");
  expect(statusOfSeverity("info")).toBe("nominal");
  expect(statusOfSeverity("success")).toBe("nominal");
});

it("grades hospital load", () => {
  expect(statusOfLoad(1.2)).toBe("critical");
  expect(statusOfLoad(0.85)).toBe("alert");
  expect(statusOfLoad(0.2)).toBe("nominal");
});

it("gives every status a label, glyph and color", () => {
  for (const entry of Object.values(STATUS)) {
    expect(entry.label.length).toBeGreaterThan(0);
    expect(entry.glyph.length).toBeGreaterThan(0);
    expect(entry.color).toMatch(/^var\(--/);
  }
});
