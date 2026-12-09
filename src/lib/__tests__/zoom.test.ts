import { clampPan, IDENTITY_ZOOM, viewBoxPoint, zoomAt } from "@/lib/zoom";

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

it("maps client points through the letterboxed fit", () => {
  // A 480x270 element fits the 960x540 frame at half scale, no letterbox.
  expect(viewBoxPoint({ left: 10, top: 20, width: 480, height: 270 }, 250, 155, FRAME)).toEqual([
    480, 270,
  ]);
  // A wider element letterboxes horizontally: content starts at x = 240.
  const point = viewBoxPoint({ left: 0, top: 0, width: 1440, height: 540 }, 240 + 480, 270, FRAME);
  expect(point?.[0]).toBeCloseTo(480, 6);
  expect(point?.[1]).toBeCloseTo(270, 6);
  expect(viewBoxPoint({ left: 0, top: 0, width: 0, height: 0 }, 0, 0, FRAME)).toBeNull();
});
