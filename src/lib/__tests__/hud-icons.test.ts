import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Frame {
  frame: { x: number; y: number; w: number; h: number };
}
const sheet = JSON.parse(readFileSync("public/sprites/td2-hud.json", "utf8")) as {
  frames: Record<string, Frame>;
  meta: { image: string; size: { w: number; h: number }; scale: string };
};

describe("the TD2 HUD icon sheet", () => {
  it("has unique frames that fit inside its image", () => {
    const names = Object.keys(sheet.frames);
    expect(names.length).toBeGreaterThan(200);
    expect(new Set(names).size).toBe(names.length);
    for (const { frame } of Object.values(sheet.frames)) {
      expect(frame.x + frame.w).toBeLessThanOrEqual(sheet.meta.size.w);
      expect(frame.y + frame.h).toBeLessThanOrEqual(sheet.meta.size.h);
    }
  });
  it("names its image for the runtime loader", () => {
    expect(sheet.meta.image).toBe("td2-hud.png");
    expect(sheet.meta.scale).toBe("1");
  });
});
