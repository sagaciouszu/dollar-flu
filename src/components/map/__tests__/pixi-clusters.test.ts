import { describe, expect, it } from "vitest";
import {
  type ClusterCandidate,
  clusterMarkers,
  markerPriority,
} from "@/components/map/pixi/pixi-clusters";

const pin = (
  id: string,
  point: [number, number],
  severity: ClusterCandidate["severity"] = "info",
  fresh = false,
): ClusterCandidate => ({
  id,
  point,
  severity,
  patch: "US-NY",
  priority: markerPriority(severity, fresh),
});

describe("markerPriority", () => {
  it("puts danger first, then warning, success and info", () => {
    expect(markerPriority("danger", false)).toBeLessThan(markerPriority("warning", false));
    expect(markerPriority("warning", false)).toBeLessThan(markerPriority("success", false));
    expect(markerPriority("success", false)).toBeLessThan(markerPriority("info", false));
  });

  it("lets a fresh pin outrank a stale one of the same severity", () => {
    expect(markerPriority("warning", true)).toBeLessThan(markerPriority("warning", false));
  });
});

describe("clusterMarkers", () => {
  it("leaves pins apart when they do not overlap", () => {
    const groups = clusterMarkers([pin("a", [0, 0]), pin("b", [100, 100])], 10);
    expect(groups.map((group) => group.members.length)).toEqual([1, 1]);
  });

  it("collapses overlapping pins under the highest-priority one", () => {
    const groups = clusterMarkers(
      [pin("info", [2, 0]), pin("danger", [0, 0], "danger"), pin("far", [80, 0])],
      10,
    );
    expect(groups).toHaveLength(2);
    const cluster = groups[0];
    expect(cluster.id).toBe("danger");
    expect(cluster.members.map((member) => member.id)).toEqual(["danger", "info"]);
  });

  it("keeps the order stable for equal priorities", () => {
    const first = clusterMarkers([pin("b", [0, 0]), pin("a", [1, 0])], 10);
    const second = clusterMarkers([pin("a", [1, 0]), pin("b", [0, 0])], 10);
    expect(first[0].id).toBe(second[0].id);
  });

  it("splits an expanded group back into its members", () => {
    const pins = [pin("danger", [0, 0], "danger"), pin("info", [2, 0])];
    const collapsed = clusterMarkers(pins, 10);
    expect(collapsed).toHaveLength(1);
    const expanded = clusterMarkers(pins, 10, new Set(["danger"]));
    expect(expanded).toHaveLength(2);
    expect(expanded.map((group) => group.id).sort()).toEqual(["danger", "info"]);
  });
});
