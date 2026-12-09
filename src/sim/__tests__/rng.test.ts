import { draw } from "@/sim/rng";

it("is stable for the same key", () => {
  expect(draw(42, "US-NY-NYC-MN", 7, 3)).toBe(draw(42, "US-NY-NYC-MN", 7, 3));
});

it("differs across day, patch, slot, and seed", () => {
  const base = draw(42, "US-NY", 7, 0);
  expect(draw(42, "US-NY", 8, 0)).not.toBe(base);
  expect(draw(42, "US-CA", 7, 0)).not.toBe(base);
  expect(draw(42, "US-NY", 7, 1)).not.toBe(base);
  expect(draw(43, "US-NY", 7, 0)).not.toBe(base);
});

it("is roughly uniform", () => {
  const xs = Array.from({ length: 10_000 }, (_, n) => draw(1, `P${n % 97}`, n, 0));
  for (const x of xs) {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
  }
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  expect(mean).toBeGreaterThan(0.45);
  expect(mean).toBeLessThan(0.55);
});
