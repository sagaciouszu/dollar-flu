import { daysToAdvance } from "@/lib/playback";

it("accumulates whole days at the requested speed", () => {
  expect(daysToAdvance(1000, 4, 0)).toEqual({ days: 4, carry: 0 });
  expect(daysToAdvance(250, 4, 0)).toEqual({ days: 1, carry: 0 });
  expect(daysToAdvance(100, 4, 0.6).days).toBe(1);
});

it("carries the fraction to the next frame", () => {
  const first = daysToAdvance(100, 1, 0);
  expect(first.days).toBe(0);
  const second = daysToAdvance(100, 1, first.carry);
  expect(second.days).toBe(0);
  const third = daysToAdvance(100, 1, second.carry);
  expect(third.days).toBe(0);
  const fourth = daysToAdvance(100, 1, third.carry);
  expect(fourth.days).toBe(0);
  const fifth = daysToAdvance(100, 1, fourth.carry);
  expect(fifth.days).toBe(0);
  expect(daysToAdvance(1000, 1, 0).days).toBe(1);
});
