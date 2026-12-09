import { worldProjection } from "@/components/map/projection";

it("projects known cities into the viewport", () => {
  const project = worldProjection(960, 540);
  const nyc = project([-74.0, 40.7]);
  const london = project([-0.12, 51.5]);
  expect(nyc).not.toBeNull();
  expect(london).not.toBeNull();
  for (const point of [nyc!, london!]) {
    expect(Number.isFinite(point[0])).toBe(true);
    expect(point[0]).toBeGreaterThan(0);
    expect(point[0]).toBeLessThan(960);
  }
  expect(nyc![0]).toBeLessThan(london![0]);
});
