import { describe, expect, it } from "vitest";
import { EMPTY_THREADS } from "@/lib/threads";
import {
  absHourOf,
  dayHasActivity,
  nextStop,
  quietLine,
  stopAhead,
  stopsOf,
  windowRange,
} from "@/lib/watch-line";
import type { EventRecord } from "@/sim/types";

const event = (id: string, day: number, hour: number): EventRecord => ({
  id,
  day,
  hour,
  level: 2,
  title: id,
  body: "",
  severity: "info",
});

describe("the watch line model", () => {
  it("reads the head in absolute hours", () => {
    expect(absHourOf(3, 12)).toBe(84);
  });

  it("lists unissued transmissions and promised returns as stops, in order", () => {
    const stops = stopsOf({
      events: [event("a", 1, 4), event("b", 2, 0), event("c", 1, 4)],
      resolutions: [{ eventId: "b" }],
      threads: EMPTY_THREADS,
      day: 0,
      horizon: 365,
    });
    expect(stops.map((stop) => stop.absHour)).toEqual([28, 28, 8760]);
    expect(stops.filter((stop) => stop.kind === "event")).toHaveLength(2);
  });

  it("returns the first stop after an hour", () => {
    const stops = stopsOf({
      events: [event("a", 1, 4), event("b", 2, 0)],
      resolutions: [],
      threads: EMPTY_THREADS,
      day: 0,
      horizon: 365,
    });
    expect(nextStop(stops, 27)?.absHour).toBe(28);
    expect(nextStop(stops, 28)?.absHour).toBe(48);
    expect(nextStop(stops, 48)).toBeNull();
  });

  it("stops at midnight when nothing comes earlier", () => {
    const ahead = stopAhead({ stops: [], from: 5, day: 0, horizon: 365 });
    expect(ahead?.kind).toBe("midnight");
    expect(ahead?.absHour).toBe(24);
  });

  it("prefers a transmission inside the day over midnight", () => {
    const stops = stopsOf({
      events: [event("a", 0, 12)],
      resolutions: [],
      threads: EMPTY_THREADS,
      day: 0,
      horizon: 365,
    });
    const ahead = stopAhead({ stops, from: 5, day: 0, horizon: 365 });
    expect(ahead?.kind).toBe("event");
    expect(ahead?.absHour).toBe(12);
  });

  it("prints no quiet line across one hour and names the span otherwise", () => {
    expect(quietLine(3, 4)).toBeNull();
    expect(quietLine(3, 10)).toMatch(/QUIET D000 · 04:00-09:59 · 6H/);
    expect(quietLine(20, 50)).toMatch(/QUIET D000-D002/);
  });

  it("knows a day with nothing to reconcile", () => {
    expect(
      dayHasActivity({
        day: 4,
        events: [event("a", 4, 2)],
        resolutions: [],
        threads: EMPTY_THREADS,
      }),
    ).toBe(true);
    expect(
      dayHasActivity({
        day: 4,
        events: [event("a", 3, 2)],
        resolutions: [],
        threads: EMPTY_THREADS,
      }),
    ).toBe(false);
  });

  it("keeps the working window inside the year", () => {
    expect(windowRange({ anchor: 0, span: 45, start: null, horizonHours: 8760 }).start).toBe(0);
    const end = windowRange({ anchor: 8760, span: 45, start: null, horizonHours: 8760 });
    expect(end.end).toBe(8760);
    expect(end.start).toBe(8760 - 45 * 24);
  });
});
