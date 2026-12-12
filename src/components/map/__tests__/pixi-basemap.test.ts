import type { Container } from "pixi.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawPixiBasemap, pathToCommands } from "@/components/map/pixi/pixi-basemap";
import type { MapData } from "@/components/map/useMapData";

interface Drawn {
  commands: string[];
  fillStyles: unknown[];
  strokeStyles: unknown[];
  fills: number;
  strokes: number;
}

const drawn = vi.hoisted(() => [] as Drawn[]);

vi.mock("pixi.js", () => {
  class Graphics {
    private state: Drawn = { commands: [], fillStyles: [], strokeStyles: [], fills: 0, strokes: 0 };
    constructor() {
      drawn.push(this.state);
    }
    moveTo(x: number, y: number) {
      this.state.commands.push(`M ${x} ${y}`);
    }
    lineTo(x: number, y: number) {
      this.state.commands.push(`L ${x} ${y}`);
    }
    closePath() {
      this.state.commands.push("Z");
    }
    setFillStyle(style: unknown) {
      this.state.fillStyles.push(style);
    }
    setStrokeStyle(style: unknown) {
      this.state.strokeStyles.push(style);
    }
    fill() {
      this.state.fills += 1;
    }
    stroke() {
      this.state.strokes += 1;
    }
  }
  return { Graphics };
});

describe("pathToCommands", () => {
  it("parses absolute M, L and Z", () => {
    expect(pathToCommands("M10,20L30,40Z")).toEqual([
      { type: "M", x: 10, y: 20 },
      { type: "L", x: 30, y: 40 },
      { type: "Z" },
    ]);
  });

  it("parses relative m, l and z", () => {
    expect(pathToCommands("m10 20 l5 5 z")).toEqual([
      { type: "M", x: 10, y: 20 },
      { type: "L", x: 15, y: 25 },
      { type: "Z" },
    ]);
  });

  it("treats extra pairs after a moveto as linetos", () => {
    expect(pathToCommands("M0,0 10,10 20,20")).toEqual([
      { type: "M", x: 0, y: 0 },
      { type: "L", x: 10, y: 10 },
      { type: "L", x: 20, y: 20 },
    ]);
    expect(pathToCommands("m1,1 2,2")).toEqual([
      { type: "M", x: 1, y: 1 },
      { type: "L", x: 3, y: 3 },
    ]);
  });

  it("parses absolute H and V as linetos", () => {
    expect(pathToCommands("M10,10H50V30")).toEqual([
      { type: "M", x: 10, y: 10 },
      { type: "L", x: 50, y: 10 },
      { type: "L", x: 50, y: 30 },
    ]);
  });

  it("parses relative h and v as linetos", () => {
    expect(pathToCommands("m10,10h5v5")).toEqual([
      { type: "M", x: 10, y: 10 },
      { type: "L", x: 15, y: 10 },
      { type: "L", x: 15, y: 15 },
    ]);
  });

  it("keeps multiple subpaths apart", () => {
    expect(pathToCommands("M0,0L1,1ZM5,5L6,6")).toEqual([
      { type: "M", x: 0, y: 0 },
      { type: "L", x: 1, y: 1 },
      { type: "Z" },
      { type: "M", x: 5, y: 5 },
      { type: "L", x: 6, y: 6 },
    ]);
  });

  it("starts a relative moveto after Z from the closed subpath start", () => {
    expect(pathToCommands("M10,10L20,20Zm5,5l1,1")).toEqual([
      { type: "M", x: 10, y: 10 },
      { type: "L", x: 20, y: 20 },
      { type: "Z" },
      { type: "M", x: 15, y: 15 },
      { type: "L", x: 16, y: 16 },
    ]);
  });

  it("parses decimals, negatives and exponents", () => {
    expect(pathToCommands("M-1.5,2.5L1e1,-2e-1")).toEqual([
      { type: "M", x: -1.5, y: 2.5 },
      { type: "L", x: 10, y: -0.2 },
    ]);
  });

  it("returns nothing for an empty path", () => {
    expect(pathToCommands("")).toEqual([]);
  });

  it("throws on every curve command", () => {
    for (const curve of ["C1,1 2,2 3,3", "S1,1 2,2", "Q1,1 2,2", "T1,1", "A1,1 0 0 1 2,2"]) {
      expect(() => pathToCommands(`M0,0${curve}`), curve).toThrow(/curve command/);
      expect(() => pathToCommands(`M0,0${curve.toLowerCase()}`), curve).toThrow(/curve command/);
    }
  });

  it("throws on malformed paths instead of guessing", () => {
    expect(() => pathToCommands("M0,0L5")).toThrow(/needs more coordinates/);
    expect(() => pathToCommands("M0,0X1,1")).toThrow(/unsupported command/);
  });
});

function fakeContainer(stale: Array<{ destroy: () => void }> = []) {
  const added: unknown[] = [];
  const container = {
    removeChildren: () => stale.splice(0),
    addChild: (child: unknown) => {
      added.push(child);
      return child;
    },
  };
  return { container: container as unknown as Container, added };
}

describe("drawPixiBasemap", () => {
  beforeEach(() => {
    drawn.length = 0;
  });

  it("clears the container, then draws land with a coast stroke under water", () => {
    const destroyed: string[] = [];
    const { container, added } = fakeContainer([{ destroy: () => destroyed.push("stale") }]);
    const data = {
      basemap: { land: ["M0,0L10,0L10,10Z"], water: "M2,2L8,2L8,8Z" },
    } as unknown as MapData;

    drawPixiBasemap({ container, data, scale: 2 });

    expect(destroyed).toEqual(["stale"]);
    expect(added).toHaveLength(2);
    expect(drawn).toHaveLength(2);

    expect(drawn[0]?.commands).toEqual(["M 0 0", "L 10 0", "L 10 10", "Z"]);
    expect(drawn[0]?.fillStyles).toEqual([{ color: 0x2b2d32, alpha: 1 }]);
    expect(drawn[0]?.strokeStyles).toEqual([{ width: 0.25, color: 0xf4ffff, alpha: 0.14 }]);
    expect(drawn[0]?.fills).toBe(1);
    expect(drawn[0]?.strokes).toBe(1);

    expect(drawn[1]?.commands).toEqual(["M 2 2", "L 8 2", "L 8 8", "Z"]);
    expect(drawn[1]?.fillStyles).toEqual([{ color: 0x0d0f10, alpha: 1 }]);
    expect(drawn[1]?.fills).toBe(1);
    expect(drawn[1]?.strokes).toBe(0);
  });

  it("clears the container and draws nothing without a basemap", () => {
    const destroyed: string[] = [];
    const { container, added } = fakeContainer([{ destroy: () => destroyed.push("stale") }]);

    drawPixiBasemap({ container, data: { basemap: null } as unknown as MapData, scale: 1 });

    expect(destroyed).toEqual(["stale"]);
    expect(added).toHaveLength(0);
    expect(drawn).toHaveLength(0);
  });
});
