import type { Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import { arcCurve, drawPixiEvent, eventFrame } from "@/components/map/pixi/pixi-event";

function fakeContainer() {
  const children: unknown[] = [];
  return {
    children,
    removeChildren: () => children.splice(0),
    addChild: (child: unknown) => {
      children.push(child);
    },
  };
}

const arc = {
  from: [10, 10] as [number, number],
  to: [100, 80] as [number, number],
  severity: "danger" as const,
};

describe("arcCurve", () => {
  it("starts at the source and lands on the patch", () => {
    const points = arcCurve([0, 0], [100, 0], 8);
    expect(points[0]).toEqual([0, 0]);
    expect(points[points.length - 1]).toEqual([100, 0]);
  });

  it("bows off the straight line", () => {
    const mid = arcCurve([0, 0], [100, 0], 8)[4];
    expect(Math.abs(mid[1])).toBeGreaterThan(1);
  });
});

describe("drawPixiEvent", () => {
  it("draws nothing without an open event", () => {
    const container = fakeContainer();
    const ring = drawPixiEvent({
      container: container as unknown as Container,
      arc: null,
      scale: 1,
    });
    expect(ring).toBeNull();
    expect(container.children.length).toBe(0);
  });

  it("draws one arc and one scan ring on the patch", () => {
    const container = fakeContainer();
    const ring = drawPixiEvent({ container: container as unknown as Container, arc, scale: 2 });
    expect(container.children.length).toBe(2);
    expect(ring?.label).toBe("event-scan");
    expect(ring?.position.x).toBe(100);
    expect(ring?.position.y).toBe(80);
  });

  it("replaces the previous event instead of stacking", () => {
    const container = fakeContainer();
    const input = { container: container as unknown as Container, arc, scale: 1 };
    drawPixiEvent(input);
    drawPixiEvent(input);
    expect(container.children.length).toBe(2);
  });
});

describe("eventFrame", () => {
  it("holds a still ring under reduced motion", () => {
    expect(eventFrame(0, 0.5, true, true)).toMatchObject({
      alpha: 1,
      ringScale: 1,
      ringAlpha: 0.8,
      clear: false,
    });
  });

  it("clears instantly under reduced motion when the event resolves", () => {
    expect(eventFrame(1, 0.2, false, true)).toMatchObject({ alpha: 0, ringAlpha: 0, clear: true });
  });

  it("pulses the ring while open", () => {
    const frame = eventFrame(0, 0, true, false);
    expect(frame.ringScale).toBeGreaterThan(1);
    expect(frame.alpha).toBeGreaterThan(0);
  });

  it("fades out after resolve, then clears", () => {
    let frame = eventFrame(1, 0, false, false);
    expect(frame.clear).toBe(false);
    for (let i = 0; i < 60; i++) frame = eventFrame(frame.alpha, frame.phase, false, false);
    expect(frame.clear).toBe(true);
    expect(frame.alpha).toBeLessThan(0.02);
  });
});
