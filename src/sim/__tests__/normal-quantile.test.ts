import { normalQuantile } from "@/sim/disease";

it("matches known inverse-normal values", () => {
  expect(Math.abs(normalQuantile(0.5))).toBeLessThan(1e-5);
  expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 5);
  expect(normalQuantile(0.025)).toBeCloseTo(-1.959964, 5);
  expect(normalQuantile(0.7)).toBeCloseTo(0.524401, 5);
  expect(normalQuantile(0.9)).toBeCloseTo(1.281552, 5);
  expect(normalQuantile(0.1)).toBeCloseTo(-1.281552, 5);
});

it("is symmetric: q(u) = -q(1-u)", () => {
  for (const u of [1e-4, 0.001, 0.1, 0.3, 0.7, 0.9, 0.999]) {
    expect(Math.abs(normalQuantile(u) + normalQuantile(1 - u))).toBeLessThan(1e-5);
  }
});

it("is monotone increasing across a 100-point grid", () => {
  let prev = -Infinity;
  for (let k = 0; k < 100; k++) {
    const u = 1e-6 + (k / 99) * (1 - 2e-6);
    const q = normalQuantile(u);
    expect(q).toBeGreaterThan(prev);
    prev = q;
  }
});

it("is finite at 0 and 1 (clamped)", () => {
  expect(Number.isFinite(normalQuantile(0))).toBe(true);
  expect(Number.isFinite(normalQuantile(1))).toBe(true);
});

it("gives a sane normal approximation to Binomial(100000, 0.5) over evenly spaced u", () => {
  const n = 100000;
  const p = 0.5;
  const mean = n * p;
  const sd = Math.sqrt(n * p * (1 - p));
  let sum = 0;
  for (let k = 0; k < 200; k++) {
    const u = (k + 0.5) / 200;
    const value = Math.min(n, Math.max(0, Math.round(mean + sd * normalQuantile(u))));
    expect(value).toBeGreaterThanOrEqual(mean - 5 * sd);
    expect(value).toBeLessThanOrEqual(mean + 5 * sd);
    sum += value;
  }
  const average = sum / 200;
  expect(Math.abs(average - mean) / mean).toBeLessThan(0.01);
});
