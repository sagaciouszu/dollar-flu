import type { Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import { drawPixiOverlays } from "@/components/map/pixi/pixi-overlays";
import type { MapData } from "@/components/map/useMapData";
import type { PatchTree } from "@/sim/types";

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

const project = Object.assign((point: [number, number]) => point as [number, number] | null, {
  path: () => "",
  graticule: () => "",
  contextPath: () => () => {},
});

const data = {
  features: { type: "FeatureCollection", features: [] },
  projection: project,
  roadFlow: new Map(),
  arcLinks: [{ from: [0, 0] as [number, number], to: [100, 0] as [number, number], weight: 1 }],
  hotspots: [],
  epiFor: () => ({ s: 0, e: 0, i: 0, r: 0, d: 0, h: 0 }),
} as unknown as MapData;

const tree = { nodes: new Map() } as unknown as PatchTree;

describe("drawPixiOverlays", () => {
  it("draws the travel arcs on the flat map", () => {
    const container = fakeContainer();
    drawPixiOverlays({
      container: container as unknown as Container,
      data,
      level: 1,
      scale: 1,
      selected: null,
      tree,
    });
    expect(container.children).toHaveLength(1);
  });

  it("draws the selection reticle on the selected region", () => {
    // A non-identity projection: the centroid is lon/lat and must be projected.
    const shifted = Object.assign(
      (point: [number, number]) => [point[0] * 2, point[1] + 100] as [number, number],
      { path: () => "", graticule: () => "", contextPath: () => () => {} },
    );
    const selected = {
      ...data,
      projection: shifted,
      centroids: new Map([["US-NY", [40, 50]]]),
    } as unknown as MapData;
    const container = fakeContainer();
    drawPixiOverlays({
      container: container as unknown as Container,
      data: selected,
      level: 1,
      scale: 1,
      selected: "US-NY",
      tree,
    });
    expect(container.children).toHaveLength(2);
    const reticle = container.children[1] as { position: { x: number; y: number } };
    expect(reticle.position.x).toBe(80);
    expect(reticle.position.y).toBe(150);
  });

  it("draws the Dark Zone outline only while the order is in force", () => {
    const declared = fakeContainer();
    drawPixiOverlays({
      container: declared as unknown as Container,
      data: { ...data, darkZone: true } as unknown as MapData,
      level: 2,
      scale: 1,
      selected: null,
      tree,
    });
    expect(declared.children).toHaveLength(2);
    const undeclared = fakeContainer();
    drawPixiOverlays({
      container: undeclared as unknown as Container,
      data: { ...data, darkZone: false } as unknown as MapData,
      level: 2,
      scale: 1,
      selected: null,
      tree,
    });
    expect(undeclared.children).toHaveLength(1);
  });

  it("draws nothing at a zero scale", () => {
    const container = fakeContainer();
    drawPixiOverlays({
      container: container as unknown as Container,
      data,
      level: 1,
      scale: 0,
      selected: null,
      tree,
    });
    expect(container.children).toHaveLength(0);
  });
});
