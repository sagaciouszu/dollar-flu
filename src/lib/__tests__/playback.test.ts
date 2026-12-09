import { daysToAdvance, PlaybackLoop } from "@/lib/playback";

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

it("reports completion instead of silently stopping at the horizon", () => {
  let frame: FrameRequestCallback | null = null;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const advance = vi.fn();
  const onComplete = vi.fn();
  const loop = new PlaybackLoop({
    advance,
    getSpeed: () => 4,
    getDay: () => 720,
    maxDays: 720,
    onComplete,
  });
  loop.start();
  (frame as unknown as FrameRequestCallback)(1000); // first frame: no elapsed time
  (frame as unknown as FrameRequestCallback)(2000); // one second at 4x: past the horizon
  expect(advance).not.toHaveBeenCalled();
  expect(onComplete).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});
