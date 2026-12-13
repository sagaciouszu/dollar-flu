import type { EventSeverity, PatchId } from "@/sim/types";

export interface ClusterCandidate {
  id: string;
  point: [number, number];
  severity: EventSeverity;
  patch: PatchId;
  /** Lower keeps the pin when a group collapses. */
  priority: number;
}

export interface ClusterGroup<T extends ClusterCandidate = ClusterCandidate> {
  /** The representative's id: stable across draws while the group holds. */
  id: string;
  point: [number, number];
  severity: EventSeverity;
  members: T[];
}

const SEVERITY_PRIORITY: Record<EventSeverity, number> = {
  danger: 0,
  warning: 1,
  success: 2,
  info: 3,
};

/** Danger outranks the rest; a fresh pin outranks an older one of its severity. */
export function markerPriority(severity: EventSeverity, fresh: boolean): number {
  return SEVERITY_PRIORITY[severity] * 2 + (fresh ? 0 : 1);
}

/**
 * Overlapping pins collapse into one group per anchor, anchored on the
 * highest-priority member so the cluster keeps the shape and colour that
 * matter. An expanded group is split back into its members. Radius is in the
 * same units as the points, so callers shrink it as the map zooms in: zooming
 * is the other way a cluster opens.
 */
export function clusterMarkers<T extends ClusterCandidate>(
  candidates: T[],
  radius: number,
  expanded: ReadonlySet<string> = new Set(),
): ClusterGroup<T>[] {
  const ordered = [...candidates].sort(
    (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
  );
  const groups: ClusterGroup<T>[] = [];
  for (const candidate of ordered) {
    const group = groups.find(
      (entry) =>
        Math.hypot(entry.point[0] - candidate.point[0], entry.point[1] - candidate.point[1]) <=
        radius,
    );
    if (group) {
      group.members.push(candidate);
      continue;
    }
    groups.push({
      id: candidate.id,
      point: candidate.point,
      severity: candidate.severity,
      members: [candidate],
    });
  }
  return groups.flatMap((group) =>
    expanded.has(group.id)
      ? group.members.map((member) => ({
          id: member.id,
          point: member.point,
          severity: member.severity,
          members: [member],
        }))
      : [group],
  );
}
