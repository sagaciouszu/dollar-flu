import { describe, expect, it } from "vitest";
import { simplifyLine, simplifyRing, smoothRing } from "@/lib/simplify";

const STRAIGHT: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 0],
];

describe("simplifyLine", () => {
  it("drops collinear points beyond the tolerance", () => {
    expect(simplifyLine(STRAIGHT, 0.001)).toEqual([
      [0, 0],
      [3, 0],
    ]);
  });

  it("keeps every point at zero tolerance", () => {
    expect(simplifyLine(STRAIGHT, 0)).toEqual(STRAIGHT);
  });

  it("keeps a corner that exceeds the tolerance", () => {
    const bent: Array<[number, number]> = [
      [0, 0],
      [1, 0.5],
      [2, 0],
    ];
    expect(simplifyLine(bent, 0.1)).toEqual(bent);
    expect(simplifyLine(bent, 1)).toEqual([
      [0, 0],
      [2, 0],
    ]);
  });

  it("never reorders or invents points", () => {
    const points: Array<[number, number]> = [
      [0, 0],
      [1, 0.01],
      [2, 0.02],
      [3, 0.5],
      [4, 0],
    ];
    const out = simplifyLine(points, 0.05);
    expect(out[0]).toEqual(points[0]);
    expect(out[out.length - 1]).toEqual(points[points.length - 1]);
    for (const p of out) expect(points).toContainEqual(p);
  });
});

describe("simplifyRing", () => {
  const square: Array<[number, number]> = [
    [0, 0],
    [0.5, 0],
    [1, 0],
    [1, 0.5],
    [1, 1],
    [0.5, 1],
    [0, 1],
    [0, 0.5],
    [0, 0],
  ];

  it("keeps the ring closed", () => {
    const out = simplifyRing(square, 0.01);
    expect(out[0]).toEqual(out[out.length - 1]);
  });

  it("preserves the square corners", () => {
    expect(simplifyRing(square, 0.01)).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ]);
  });

  it("never collapses below a closed triangle", () => {
    const tiny: Array<[number, number]> = [
      [0, 0],
      [0.0001, 0],
      [0.0001, 0.0001],
      [0, 0],
    ];
    expect(simplifyRing(tiny, 1).length).toBeGreaterThanOrEqual(4);
  });
});

describe("smoothRing", () => {
  const square: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ];

  it("keeps the ring closed", () => {
    const out = smoothRing(square, 1);
    expect(out[0]).toEqual(out[out.length - 1]);
  });

  it("adds points and stays inside the original bounds", () => {
    const out = smoothRing(square, 2);
    expect(out.length).toBeGreaterThan(square.length);
    for (const [x, y] of out) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
    }
  });
});
