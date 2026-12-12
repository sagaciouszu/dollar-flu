import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("sequences the day beat: sweep, callout, report", () => {
  const css = readFileSync("src/index.css", "utf8");
  expect(css).toMatch(/\.beat-callout\s*\{[^}]*animation-delay:\s*120ms/);
  expect(css).toMatch(/\.beat-report\s*\{[^}]*animation-delay:\s*240ms/);
  expect(readFileSync("src/components/command/SystemCallout.tsx", "utf8")).toContain(
    "beat-callout",
  );
  expect(readFileSync("src/components/command/DayReport.tsx", "utf8")).toContain("beat-report");
  // The sweep is keyed by day inside the map, so it restarts with the same beat.
  expect(readFileSync("src/App.tsx", "utf8")).toContain('key={day} className="day-sweep"');
});
