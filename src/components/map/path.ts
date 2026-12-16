export type PathCommand = { type: "M" | "L" | "Z"; x?: number; y?: number };

const TOKEN = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const CURVES = new Set(["C", "S", "Q", "T", "A"]);

/**
 * Minimal parser for the projected path strings d3-geo emits: M, L, H, V and Z,
 * absolute and relative. Curves throw so unsupported geometry is loud.
 */
export function pathToCommands(path: string): PathCommand[] {
  const tokens = path.match(TOKEN) ?? [];
  const commands: PathCommand[] = [];
  let command = "";
  let index = 0;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;

  const number = (): number => {
    const token = tokens[index];
    if (token === undefined || Number.isNaN(Number(token))) {
      throw new Error(`pathToCommands: ${command} needs more coordinates in "${path}"`);
    }
    index += 1;
    return Number(token);
  };

  while (index < tokens.length) {
    const token = tokens[index] as string;
    if (token.length === 1 && /[a-zA-Z]/.test(token)) {
      command = token;
      index += 1;
      const upper = command.toUpperCase();
      if (CURVES.has(upper)) {
        throw new Error(`pathToCommands: unsupported curve command ${command} in "${path}"`);
      }
      if (!"MLHVZ".includes(upper)) {
        throw new Error(`pathToCommands: unsupported command ${command} in "${path}"`);
      }
      if (upper === "Z") {
        commands.push({ type: "Z" });
        x = startX;
        y = startY;
      }
      continue;
    }
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case "M": {
        const nextX = number();
        const nextY = number();
        x = relative ? x + nextX : nextX;
        y = relative ? y + nextY : nextY;
        startX = x;
        startY = y;
        commands.push({ type: "M", x, y });
        command = relative ? "l" : "L";
        break;
      }
      case "L": {
        const nextX = number();
        const nextY = number();
        x = relative ? x + nextX : nextX;
        y = relative ? y + nextY : nextY;
        commands.push({ type: "L", x, y });
        break;
      }
      case "H": {
        const nextX = number();
        x = relative ? x + nextX : nextX;
        commands.push({ type: "L", x, y });
        break;
      }
      case "V": {
        const nextY = number();
        y = relative ? y + nextY : nextY;
        commands.push({ type: "L", x, y });
        break;
      }
      default:
        throw new Error(
          `pathToCommands: unexpected coordinate after ${command || "nothing"} in "${path}"`,
        );
    }
  }
  return commands;
}

export type Point = [number, number];

/** Squared distance from p to the segment ab. */
function squareSegmentDistance(p: Point, a: Point, b: Point): number {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

/**
 * Douglas-Peucker in projected space, where the tolerance is one screen pixel.
 * Offline geometry is simplified in degrees; what the renderer pays for is in
 * viewBox units, so the epsilon belongs here.
 */
export function simplifyPoints(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2 || epsilon <= 0) return points;
  const sqTolerance = epsilon * epsilon;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDistance = sqTolerance;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const distance = squareSegmentDistance(points[i], points[first], points[last]);
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** Planar ring area, for dropping islands that are under a pixel. */
export function ringArea(points: Point[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

/** One closed ring: anchored at its first point so the closing edge is kept. */
function simplifyRing(points: Point[], epsilon: number): Point[] {
  if (points.length <= 3) return points;
  const [first] = points;
  const closed = simplifyPoints([...points, first], epsilon);
  closed.pop();
  return closed.length >= 3 ? closed : points;
}

/**
 * Simplifies every subpath of a projected path. Closed rings smaller than
 * minArea are dropped (they are sub-pixel islands), open lines are kept.
 */
export function simplifyCommands(
  commands: PathCommand[],
  epsilon: number,
  minArea = 1,
): PathCommand[] {
  const out: PathCommand[] = [];
  let drawing: Point[] = [];
  let closed = false;
  const flush = () => {
    if (drawing.length === 0) return;
    const kept =
      closed && ringArea(drawing) < minArea
        ? []
        : closed
          ? simplifyRing(drawing, epsilon)
          : simplifyPoints(drawing, epsilon);
    if (kept.length > 0) {
      out.push({ type: "M", x: kept[0][0], y: kept[0][1] });
      for (let i = 1; i < kept.length; i++) out.push({ type: "L", x: kept[i][0], y: kept[i][1] });
      if (closed) out.push({ type: "Z" });
    }
    drawing = [];
    closed = false;
  };
  for (const command of commands) {
    if (command.type === "M") {
      flush();
      drawing = [[command.x ?? 0, command.y ?? 0]];
    } else if (command.type === "L") {
      drawing.push([command.x ?? 0, command.y ?? 0]);
    } else {
      closed = true;
      flush();
    }
  }
  flush();
  return out;
}

/** Simplifies one projected path string at a pixel tolerance. */
export function simplifyPath(path: string, epsilon: number, minArea = 1): string {
  return commandsToPath(simplifyCommands(pathToCommands(path), epsilon, minArea));
}

/** Serializes commands back to the d3-style path syntax. */
export function commandsToPath(commands: PathCommand[]): string {
  return commands
    .map((command) =>
      command.type === "Z"
        ? "Z"
        : `${command.type}${(command.x ?? 0).toFixed(2)},${(command.y ?? 0).toFixed(2)}`,
    )
    .join("");
}

/** Total coordinate count of a path, for the simplification budget tests. */
export function countPathPoints(commands: PathCommand[]): number {
  return commands.reduce((n, command) => n + (command.type === "Z" ? 0 : 1), 0);
}

export interface PathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** The box a command list covers, so a zoomed-in draw can skip what is off screen. */
export function commandsBounds(commands: PathCommand[]): PathBounds | null {
  let bounds: PathBounds | null = null;
  for (const command of commands) {
    if (command.type === "Z") continue;
    const x = command.x ?? 0;
    const y = command.y ?? 0;
    if (!bounds) {
      bounds = { minX: x, minY: y, maxX: x, maxY: y };
      continue;
    }
    bounds.minX = Math.min(bounds.minX, x);
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  return bounds;
}
