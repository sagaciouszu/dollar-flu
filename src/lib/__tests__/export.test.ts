import { describe, expect, it } from "vitest";
import { seriesCsv } from "@/lib/export";
import type { SeriesPoint } from "@/lib/series";

const POINTS: SeriesPoint[] = [
  { day: 0, active: 12.4, hospitalized: 0.2, deaths: 0, immunePct: 0 },
  { day: 1, active: 18.9, hospitalized: 1.6, deaths: 0.4, immunePct: 0.123 },
];

describe("seriesCsv", () => {
  it("writes a header and one row per day", () => {
    const lines = seriesCsv(POINTS).split("\n");
    expect(lines[0]).toBe("day,active,hospitalized,deaths,immune_pct");
    expect(lines).toHaveLength(3);
  });

  it("rounds counts and keeps two decimals on percentages", () => {
    const [, , second] = seriesCsv(POINTS).split("\n");
    expect(second).toBe("1,19,2,0,0.12");
  });

  it("handles an empty history", () => {
    expect(seriesCsv([])).toBe("day,active,hospitalized,deaths,immune_pct");
  });
});
