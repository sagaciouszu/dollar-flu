import { describe, expect, it } from "vitest";
import { tooltipPosition } from "@/components/map/tooltip-position";

const frame = { width: 640, height: 380 };
const tip = { width: 220, height: 170 };

describe("tooltipPosition", () => {
  it("sits beside the pointer when there is room", () => {
    expect(tooltipPosition({ x: 100, y: 100 }, frame, tip)).toEqual({ left: 112, top: 112 });
  });

  it("clamps inside the right and bottom edges", () => {
    const at = tooltipPosition({ x: 630, y: 370 }, frame, tip);
    expect(at.left).toBe(frame.width - tip.width - 4);
    expect(at.top).toBe(frame.height - tip.height - 4);
    expect(at.left + tip.width).toBeLessThanOrEqual(frame.width);
    expect(at.top + tip.height).toBeLessThanOrEqual(frame.height);
  });

  it("clamps inside the left and top edges", () => {
    expect(tooltipPosition({ x: -20, y: -20 }, frame, tip)).toEqual({ left: 4, top: 4 });
  });

  it("never leaves the frame when the tooltip is wider than it", () => {
    const wide = { width: 700, height: 400 };
    expect(tooltipPosition({ x: 300, y: 200 }, frame, wide)).toEqual({ left: 4, top: 4 });
  });
});
