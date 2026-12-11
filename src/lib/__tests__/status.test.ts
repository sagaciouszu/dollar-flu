import { LOAD_STATUS, STATUS, statusOfLoad, statusOfSeverity } from "@/lib/status";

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

it("gives every load status a tone and label, with no standby entry", () => {
  expect(LOAD_STATUS).toEqual({
    nominal: { tone: "default", label: "Within capacity" },
    alert: { tone: "warning", label: "Near capacity" },
    critical: { tone: "danger", label: "Over capacity" },
  });
  expect(Object.keys(LOAD_STATUS).sort()).toEqual(["alert", "critical", "nominal"]);
  for (const load of [0.2, 0.85, 1.2]) {
    expect(LOAD_STATUS[statusOfLoad(load)].label.length).toBeGreaterThan(0);
  }
});

it("gives every status a label, glyph and color", () => {
  for (const entry of Object.values(STATUS)) {
    expect(entry.label.length).toBeGreaterThan(0);
    expect(entry.glyph.length).toBeGreaterThan(0);
    expect(entry.color).toMatch(/^var\(--/);
  }
});
