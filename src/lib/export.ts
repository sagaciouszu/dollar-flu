import type { SeriesPoint } from "@/lib/series";

/** CSV of the day-by-day curve for the current scope. */
export function seriesCsv(points: readonly SeriesPoint[]): string {
  const header = "day,active,hospitalized,deaths,immune_pct";
  const rows = points.map((point) =>
    [
      point.day,
      Math.round(point.active),
      Math.round(point.hospitalized),
      Math.round(point.deaths),
      point.immunePct.toFixed(2),
    ].join(","),
  );
  return [header, ...rows].join("\n");
}

/** Triggers a browser download for a CSV payload. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
