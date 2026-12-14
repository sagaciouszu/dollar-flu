import type { Container } from "pixi.js";
import { Graphics } from "pixi.js";
import { pathToCommands } from "@/components/map/path";
import type { MapData } from "@/components/map/useMapData";

export { pathToCommands } from "@/components/map/path";

export interface BasemapInput {
  container: Container;
  data: MapData;
  /** viewBox-to-screen scale, used to keep the coast stroke a hairline. */
  scale: number;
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
