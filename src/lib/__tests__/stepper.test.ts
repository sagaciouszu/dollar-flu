import { nextEventDay, previousEventDay } from "@/lib/stepper";
import type { EventRecord } from "@/sim/types";

const event = (day: number, index = 0): EventRecord => ({
  id: `${index}`,
  day,
  level: 0,
  title: "",
  body: "",
  severity: "info",
});

it("finds the next and previous event days", () => {
  const events = [3, 7, 12].map((day, index) => ({
    id: `${index}`,
    day,
    level: 0 as const,
    title: "",
    body: "",
    severity: "info" as const,
  }));
  expect(nextEventDay(events, 4)).toBe(7);
  expect(nextEventDay(events, 12)).toBeNull();
  expect(previousEventDay(events, 8)).toBe(7);
  expect(previousEventDay(events, 1)).toBeNull();
});

it("ignores duplicate and non-finite event days", () => {
  const events = [7, 3, 7, Number.NaN, Number.POSITIVE_INFINITY].map(event);
  expect(nextEventDay(events, 3)).toBe(7);
  expect(previousEventDay(events, 7)).toBe(3);
  expect(nextEventDay(events, 7)).toBeNull();
});
