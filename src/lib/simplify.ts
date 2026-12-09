export type Point = [number, number];

/** Squared distance from p to segment ab, in coordinate units. */
function segmentDistanceSquared(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  const x = a[0] + t * dx;
  const y = a[1] + t * dy;
  return (p[0] - x) ** 2 + (p[1] - y) ** 2;
}

/** Douglas-Peucker: keeps the points that carry the shape within `tolerance`. */
export function simplifyLine(points: readonly Point[], tolerance: number): Point[] {
  if (points.length < 3 || tolerance <= 0) return [...points];
  const tol2 = tolerance * tolerance;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop() as [number, number];
    if (b <= a + 1) continue;
    let worst = -1;
    let worstIndex = -1;
    for (let i = a + 1; i < b; i++) {
      const distance = segmentDistanceSquared(points[i], points[a], points[b]);
      if (distance > worst) {
        worst = distance;
        worstIndex = i;
      }
    }
    if (worst > tol2) {
      keep[worstIndex] = true;
      stack.push([a, worstIndex], [worstIndex, b]);
    }
  }
  return points.filter((_, index) => keep[index]);
}

/**
 * Simplifies a closed ring. The ring is split at its most distant vertex pair so
 * both arcs are anchored and the shape cannot collapse below a triangle.
 */
export function simplifyRing(ring: readonly Point[], tolerance: number): Point[] {
  if (ring.length <= 4 || tolerance <= 0) return [...ring];
  const first = ring[0];
  const last = ring[ring.length - 1];
  const closed = first[0] === last[0] && first[1] === last[1];
  const points = closed ? ring.slice(0, -1) : ring;
  if (points.length < 3) return [...ring];
  let far = 1;
  let farDistance = -1;
  for (let i = 1; i < points.length; i++) {
    const distance = segmentDistanceSquared(points[i], points[0], points[0]);
    if (distance > farDistance) {
      farDistance = distance;
      far = i;
    }
  }
  const simplified = [
    ...simplifyLine(points.slice(0, far + 1), tolerance).slice(0, -1),
    ...simplifyLine([...points.slice(far), points[0]], tolerance),
  ];
  // A closed ring needs at least 4 positions (triangle + closing point).
  return simplified.length >= 4 ? simplified : [...ring];
}

/**
 * Chaikin corner-cutting: each edge is replaced by two points at 1/4 and 3/4,
 * so corners round off while the ring stays closed and in place.
 */
export function smoothRing(ring: readonly Point[], passes = 2): Point[] {
  if (ring.length < 4 || passes <= 0) return [...ring];
  let points: Point[] = ring.slice(0, ring.length - 1);
  if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
    points = [...ring];
  }
  for (let pass = 0; pass < passes; pass++) {
    const next: Point[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      next.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]);
      next.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
    }
    points = next;
  }
  return [...points, points[0]];
}
