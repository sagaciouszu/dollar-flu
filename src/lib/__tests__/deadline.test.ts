import { responseWindow } from "@/lib/deadline";

it("has no window without a declared deadline", () => {
  expect(responseWindow(10, undefined, 12)).toBeNull();
});

it("counts the days left inside the window", () => {
  expect(responseWindow(10, 3, 11)).toEqual({ deadlineDay: 13, remainingDays: 2, closed: false });
});

it("keeps the last day open at the edge", () => {
  expect(responseWindow(10, 3, 13)).toEqual({ deadlineDay: 13, remainingDays: 0, closed: false });
});

it("closes once the window has passed", () => {
  expect(responseWindow(10, 3, 14)).toEqual({ deadlineDay: 13, remainingDays: 0, closed: true });
});
