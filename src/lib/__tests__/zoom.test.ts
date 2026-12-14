import {
  clampPan,
  IDENTITY_ZOOM,
  panToInclude,
  viewBoxPoint,
  viewToFrame,
  visibleFrame,
  zoomAt,
} from "@/lib/zoom";

const FRAME: [number, number] = [960, 540];

it("visibleFrame is the whole frame at rest and shrinks as it zooms", () => {
  expect(visibleFrame(IDENTITY_ZOOM, FRAME)).toEqual({ minX: 0, minY: 0, maxX: 960, maxY: 540 });
  expect(visibleFrame({ k: 2, x: 0, y: 0 }, FRAME)).toEqual({
    minX: 240,
    minY: 135,
    maxX: 720,
    maxY: 405,
  });
  expect(visibleFrame({ k: 2, x: 0, y: 0 }, FRAME, 10)).toMatchObject({ minX: 230, maxY: 415 });
});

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

it("keeps the point under the cursor fixed after a pan", () => {
  // The view maps p to k(p - c) + c + x. Zooming must leave that mapping
  // unchanged for the point currently under the cursor.
  const view = { k: 2, x: 100, y: -60 };
  const cursor: [number, number] = [580, 300];
  const c: [number, number] = [FRAME[0] / 2, FRAME[1] / 2];
  const under = [
    (cursor[0] - c[0] - view.x) / view.k + c[0],
    (cursor[1] - c[1] - view.y) / view.k + c[1],
  ];
  const zoomed = zoomAt(view, 2, cursor, FRAME);
  expect(zoomed.k * (under[0] - c[0]) + c[0] + zoomed.x).toBeCloseTo(cursor[0], 6);
  expect(zoomed.k * (under[1] - c[1]) + c[1] + zoomed.y).toBeCloseTo(cursor[1], 6);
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

it("leaves the view alone when the point is already in the window", () => {
  const view = { k: 2, x: 0, y: 0 };
  expect(panToInclude(view, [480, 270], FRAME, 40)).toEqual(view);
});

it("pans the shortest distance that brings an off-window point inside the margin", () => {
  // At zoom 2 about the centre, x = 900 lands at 1320: far past the right edge.
  const target = panToInclude({ k: 2, x: 0, y: 0 }, [900, 270], FRAME, 40);
  expect(viewToFrame(target, FRAME, [900, 270])).toEqual([FRAME[0] - 40, 270]);
});

it("brings a point in from the top-left corner", () => {
  const target = panToInclude({ k: 3, x: 0, y: 0 }, [300, 150], FRAME, 40);
  expect(viewToFrame(target, FRAME, [300, 150])).toEqual([40, 40]);
});

it("clamps the pan when the margin cannot be honoured", () => {
  const target = panToInclude({ k: 2, x: 0, y: 0 }, [0, 0], FRAME, 40);
  expect(target).toEqual({ k: 2, x: 480, y: 270 });
});

it("maps a point through the zoom view", () => {
  expect(viewToFrame(IDENTITY_ZOOM, FRAME, [100, 50])).toEqual([100, 50]);
  expect(viewToFrame({ k: 1, x: 10, y: 0 }, FRAME, [100, 50])).toEqual([110, 50]);
  // Zoom 2 about the frame centre: 380 is 100 left of centre, so it doubles.
  expect(viewToFrame({ k: 2, x: 0, y: 0 }, FRAME, [380, 270])).toEqual([280, 270]);
});
