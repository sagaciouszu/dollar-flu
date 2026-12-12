import type { Container } from "pixi.js";
import { Graphics } from "pixi.js";
import type { MapData } from "@/components/map/useMapData";

export interface BasemapInput {
  container: Container;
  data: MapData;
  /** viewBox-to-screen scale, used to keep the coast stroke a hairline. */
  scale: number;
}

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
        // Extra pairs after a moveto are implicit linetos.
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

// The same atlases the SVG basemap uses: a muted land plate, the field
// background as tidal water, and a hairline coast stroke.
const LAND_FILL = 0x2b2d32;
const WATER_FILL = 0x0d0f10;
const COAST_STROKE = 0xf4ffff;
const COAST_WIDTH = 0.5;
const COAST_ALPHA = 0.14;

function trace(graphics: Graphics, path: string): void {
  for (const command of pathToCommands(path)) {
    if (command.type === "Z") graphics.closePath();
    else if (command.type === "M") graphics.moveTo(command.x ?? 0, command.y ?? 0);
    else graphics.lineTo(command.x ?? 0, command.y ?? 0);
  }
}

/** Redraw the NYC basemap into a Pixi container, in viewBox coordinates. */
export function drawPixiBasemap({ container, data, scale }: BasemapInput): void {
  for (const child of container.removeChildren()) child.destroy();

  const basemap = data.basemap;
  if (!basemap) return;

  const land = new Graphics();
  for (const path of basemap.land) trace(land, path);
  land.setFillStyle({ color: LAND_FILL, alpha: 1 });
  land.fill();
  land.setStrokeStyle({
    width: COAST_WIDTH / (scale > 0 ? scale : 1),
    color: COAST_STROKE,
    alpha: COAST_ALPHA,
  });
  land.stroke();
  container.addChild(land);

  if (basemap.water) {
    const water = new Graphics();
    trace(water, basemap.water);
    water.setFillStyle({ color: WATER_FILL, alpha: 1 });
    water.fill();
    container.addChild(water);
  }
}
