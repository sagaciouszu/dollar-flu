/** Minimal drawing surface a geographic path needs. Pixi Graphics satisfies it. */
export interface PathSurface {
  beginPath?(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  arc?(x: number, y: number, radius: number): void;
}

/**
 * Adapt a drawing surface to the context d3-geo's path generator expects.
 * Keeping it Pixi-free makes the projection math testable in jsdom.
 */
export function geoContext(surface: PathSurface) {
  return {
    beginPath: () => surface.beginPath?.(),
    moveTo: (x: number, y: number) => surface.moveTo(x, y),
    lineTo: (x: number, y: number) => surface.lineTo(x, y),
    closePath: () => surface.closePath(),
    arc: (x: number, y: number, radius: number) => surface.arc?.(x, y, radius),
  };
}
