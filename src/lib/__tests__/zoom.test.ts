import { clampPan, IDENTITY_ZOOM, zoomAt } from "@/lib/zoom";

const FRAME: [number, number] = [960, 540];

it("zooming at the frame centre keeps the pan", () => {
  expect(zoomAt(IDENTITY_ZOOM, 2, [480, 270], FRAME)).toEqual({ k: 2, x: 0, y: 0 });
});

it("zooming at a point keeps that point fixed", () => {
  const z = zoomAt(IDENTITY_ZOOM, 2, [0, 0], FRAME);
  expect(z.x).toBe(480);
  expect(z.y).toBe(270);
});

it("respects the zoom limits", () => {
  expect(zoomAt({ k: 8, x: 0, y: 0 }, 2, [480, 270], FRAME).k).toBe(8);
  expect(zoomAt(IDENTITY_ZOOM, 0.5, [480, 270], FRAME).k).toBe(1);
});

it("clamps panning to the frame", () => {
  const clamped = clampPan({ k: 2, x: 10_000, y: -10_000 }, FRAME);
  expect(clamped.x).toBe(480);
  expect(clamped.y).toBe(-270);
  expect(clampPan(IDENTITY_ZOOM, FRAME)).toEqual(IDENTITY_ZOOM);
});
