import type { Container } from "pixi.js";
import { Graphics } from "pixi.js";
import { describe, expect, it, vi } from "vitest";

// jsdom has no canvas, so Pixi's Text cannot measure: the cluster count only
// needs to exist and carry its string for these tests.
vi.mock("pixi.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("pixi.js")>();
  class Text extends actual.Container {
    options: { text: string };
    anchor = { set: () => {} };
    constructor(options: { text: string }) {
      super();
      this.options = options;
    }
  }
  return { ...actual, Text };
});

import { SEVERITY_SHAPE, shapePoints } from "@/components/map/pixi/marker-shapes";
import {
  arcPoints,
  drawPixiMarkers,
  hotspotRadius,
  labelledPois,
  markerDetail,
  POI_LABEL_ZOOM,
  pressureColor,
  pressureStep,
} from "@/components/map/pixi/pixi-markers";
import type { MapData } from "@/components/map/useMapData";
import { NYC_POIS } from "@/data/pois";
import type { EventSeverity, Level, PatchId } from "@/sim/types";

describe("hotspotRadius", () => {
  it("grows monotonically with active cases", () => {
    const values = [0, 1, 10, 100, 1000, 10000].map(hotspotRadius);
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1]);
    }
  });

  it("stays positive and clamped", () => {
    expect(hotspotRadius(-5)).toBeGreaterThan(0);
    expect(hotspotRadius(1e9)).toBeLessThanOrEqual(13);
  });
});

describe("labelledPois", () => {
  const item = (id: string, x: number) => ({
    id,
    name: "Times Sq",
    at: [x, 100] as [number, number],
  });

  it("keeps the distance view icons only", () => {
    expect(labelledPois(POI_LABEL_ZOOM - 0.5, [item("a", 100)]).size).toBe(0);
    expect(labelledPois(POI_LABEL_ZOOM, [item("a", 100)]).get("a")).toBe("right");
  });

  it("moves a crowded name to the other side, then drops it", () => {
    const close = labelledPois(8, [item("a", 100), item("b", 110)]);
    expect(close.get("a")).toBe("right");
    expect(close.get("b")).toBe("left");
    const crowded = labelledPois(8, [item("a", 100), item("b", 110), item("c", 120)]);
    expect(crowded.has("c")).toBe(false);
    const far = labelledPois(8, [item("a", 100), item("b", 300)]);
    expect(far.get("a")).toBe("right");
    expect(far.get("b")).toBe("right");
  });
});

describe("markerDetail", () => {
  it("keeps the globe to icons and shows the full glyph from the US board in", () => {
    expect(markerDetail(0)).toBe("icon");
    expect(markerDetail(1)).toBe("full");
    expect(markerDetail(2)).toBe("full");
  });
});

describe("pressure colour steps", () => {
  it("steps nominal -> alert -> critical with hospital load", () => {
    expect(pressureStep(0.2)).toBe("nominal");
    expect(pressureStep(0.8)).toBe("alert");
    expect(pressureStep(1.01)).toBe("critical");
    expect(new Set([pressureColor(0.2), pressureColor(0.9), pressureColor(1.2)]).size).toBe(3);
  });
});

describe("shape carries state", () => {
  it("gives every severity a different shape", () => {
    const severities: EventSeverity[] = ["info", "warning", "danger", "success"];
    const shapes = new Set(
      severities.map((severity) => JSON.stringify(shapePoints(SEVERITY_SHAPE[severity], 8))),
    );
    expect(shapes.size).toBe(severities.length);
  });

  it("draws the gauge arc clockwise from 12 o'clock", () => {
    const [first] = arcPoints(10, 0.5);
    expect(first[0]).toBeCloseTo(0, 5);
    expect(first[1]).toBeCloseTo(-10, 5);
  });
});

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
  hotspots: [
    {
      id: "US-NY",
      name: "New York",
      point: [100, 100] as [number, number],
      active: 120,
      pressure: 0.9,
      growing: true,
    },
  ],
  visibleMilestones: [
    {
      id: "m1",
      patch: "US-NY",
      label: "Outbreak",
      severity: "danger" as EventSeverity,
      level: 2 as Level,
      point: [10, 10] as [number, number],
      fresh: true,
    },
  ],
  centroids: new Map<PatchId, [number, number]>(),
  projection: project,
} as unknown as MapData;

const clustered = {
  ...data,
  visibleMilestones: [
    {
      id: "m1",
      patch: "US-NY",
      label: "Outbreak",
      severity: "danger" as EventSeverity,
      level: 1 as Level,
      point: [10, 10] as [number, number],
      fresh: true,
    },
    {
      id: "m2",
      patch: "US-NY",
      label: "Shortage",
      severity: "warning" as EventSeverity,
      level: 1 as Level,
      point: [12, 10] as [number, number],
    },
  ],
} as unknown as MapData;

describe("drawPixiMarkers", () => {
  it("draws into a container-shaped object without throwing", () => {
    const container = fakeContainer();
    const onSelect = vi.fn();
    expect(() =>
      drawPixiMarkers({
        container: container as unknown as Container,
        data,
        level: 2 as Level,
        scale: 2,
        selected: null,
        onSelect,
      }),
    ).not.toThrow();
    // one hotspot, one milestone, all eight NYC POIs
    expect(container.children.length).toBe(2 + 8);
  });

  it("hands a milestone tap to the milestone handler, not the patch selector", () => {
    const onSelect = vi.fn();
    const onMilestoneSelect = vi.fn();
    const container = fakeContainer();
    drawPixiMarkers({
      container: container as unknown as Container,
      data,
      level: 1 as Level,
      scale: 1,
      selected: null,
      onSelect,
      onMilestoneSelect,
    });
    const milestoneGlyph = container.children[1] as {
      children: Array<{ emit?: (event: string) => void }>;
    };
    milestoneGlyph.children[0].emit?.("pointertap");
    expect(onMilestoneSelect).toHaveBeenCalledWith("m1");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("rings the cash vault only when money is hoarding or running", () => {
    const vaultChildren = (cash?: "normal" | "hoarding" | "run") => {
      const container = fakeContainer();
      drawPixiMarkers({
        container: container as unknown as Container,
        data,
        level: 2 as Level,
        scale: 1,
        selected: null,
        cash,
      });
      const vault = NYC_POIS.findIndex((poi) => poi.kind === "vault");
      return (container.children[2 + vault] as { children: unknown[] }).children.length;
    };
    const normal = vaultChildren();
    expect(vaultChildren("normal")).toBe(normal);
    expect(vaultChildren("hoarding")).toBe(normal + 1);
    expect(vaultChildren("run")).toBe(normal + 1);
  });

  it("collapses overlapping pins into one counted cluster", () => {
    const container = fakeContainer();
    const onClusterTap = vi.fn();
    drawPixiMarkers({
      container: container as unknown as Container,
      data: clustered,
      level: 1 as Level,
      scale: 1,
      selected: null,
      onClusterTap,
    });
    // one hotspot plus one cluster: the danger pin represents both
    expect(container.children.length).toBe(2);
    const cluster = container.children[1] as {
      children: Array<{ emit?: (event: string) => void; options?: { text: string } }>;
    };
    expect(cluster.children[1].options?.text).toBe("2");
    cluster.children[0].emit?.("pointertap");
    expect(onClusterTap).toHaveBeenCalledWith("m1");
  });

  it("opens a tapped cluster into its pins", () => {
    const container = fakeContainer();
    drawPixiMarkers({
      container: container as unknown as Container,
      data: clustered,
      level: 1 as Level,
      scale: 1,
      selected: null,
      expandedClusters: new Set(["m1"]),
    });
    // one hotspot plus the two pins
    expect(container.children.length).toBe(3);
  });

  it("keeps the gauge open, drops inactive hotspots, labels the value and stays tappable", () => {
    const onSelect = vi.fn();
    const container = fakeContainer();
    const ghost = {
      id: "US-NY",
      name: "New York",
      point: [50, 50] as [number, number],
      active: 0,
      pressure: 0.4,
      growing: false,
    };
    drawPixiMarkers({
      container: container as unknown as Container,
      data: { ...data, hotspots: [ghost, data.hotspots[0]] } as unknown as MapData,
      level: 2 as Level,
      scale: 1,
      selected: null,
      onSelect,
    });
    // The inactive hotspot is not drawn: one hotspot, one milestone, eight POIs.
    expect(container.children.length).toBe(2 + 8);
    const glyph = container.children[0] as Container;
    type Instruction = {
      action: string;
      data: { path?: { instructions: { action: string }[] } };
    };
    const gauge = glyph.children
      .filter((child): child is Graphics => child instanceof Graphics)
      .flatMap((graphic) => graphic.context.instructions as unknown as Instruction[])
      .find(
        (instruction) =>
          (instruction.data.path?.instructions.filter((entry) => entry.action === "lineTo")
            .length ?? 0) > 5,
      );
    const actions = gauge?.data.path?.instructions.map((entry) => entry.action) ?? [];
    expect(actions[0]).toBe("moveTo");
    expect(actions).not.toContain("closePath");
    expect(glyph.hitArea).toBeTruthy();
    (glyph as unknown as { emit: (event: string) => void }).emit("pointertap");
    expect(onSelect).toHaveBeenCalledWith("US-NY");
    const label = glyph.children.find(
      (child) => (child as unknown as { options?: { text?: string } }).options?.text === "120",
    );
    expect(label).toBeTruthy();
    // Growing keeps one static triangle: no expanding corona on the hotspot.
    expect(glyph.children.some((child) => (child.label ?? "").includes("corona"))).toBe(false);
  });

  it("clears the previous frame before drawing", () => {
    const container = fakeContainer();
    const input = {
      container: container as unknown as Container,
      data,
      level: 2 as Level,
      scale: 1,
      selected: null,
    };
    drawPixiMarkers(input);
    const first = container.children.length;
    drawPixiMarkers(input);
    expect(container.children.length).toBe(first);
  });

  it("keeps every map label at its intended screen size at any zoom", () => {
    const fit = 0.375;
    const dpr = 2;
    type TextChild = {
      scale: { x: number };
      options?: { text?: string; resolution?: number; style?: { fontSize?: number } };
    };
    type Glyph = { scale: { x: number }; children: TextChild[] };
    const screenPx = (label: TextChild, glyph: Glyph, stage: number): number =>
      stage * glyph.scale.x * label.scale.x * (label.options?.style?.fontSize ?? 0);
    for (const k of [1, 3, 8]) {
      const stage = fit * k;
      const container = fakeContainer();
      drawPixiMarkers({
        container: container as unknown as Container,
        data,
        level: 2 as Level,
        scale: stage,
        zoom: k,
        pixelRatio: dpr,
        selected: null,
      });
      const hotspot = container.children[0] as unknown as Glyph;
      const value = hotspot.children.find((child) => child.options?.text === "120");
      expect(value).toBeTruthy();
      expect(screenPx(value as TextChild, hotspot, stage)).toBeCloseTo(12, 5);
      expect(value?.options?.resolution).toBeGreaterThanOrEqual(dpr);
      const poi = container.children[2] as unknown as Glyph;
      const name = poi.children.find((child) => child.options?.text);
      if (name) {
        expect(screenPx(name, poi, stage)).toBeCloseTo(12, 5);
        expect(name.options?.resolution).toBeGreaterThanOrEqual(dpr);
      }
    }
    const cluster = fakeContainer();
    drawPixiMarkers({
      container: cluster as unknown as Container,
      data: clustered,
      level: 1 as Level,
      scale: fit * 8,
      zoom: 8,
      pixelRatio: dpr,
      selected: null,
    });
    const group = cluster.children[1] as unknown as Glyph;
    const count = group.children.find((child) => child.options?.text === "2");
    expect(count).toBeTruthy();
    expect(screenPx(count as TextChild, group, fit * 8)).toBeCloseTo(12, 5);
    expect(count?.options?.resolution).toBeGreaterThanOrEqual(dpr);
  });
});
