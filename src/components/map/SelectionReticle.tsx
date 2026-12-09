interface SelectionReticleProps {
  /** Position in viewBox coordinates. */
  point: [number, number];
  /** 1 / zoom scale, so the ring stays screen-sized while the map zooms. */
  inverse: number;
  /** Outer ring radius in screen pixels. */
  radius?: number;
}

/**
 * The ISAC selection ring from the game: an orange dashed outer ring that
 * slowly rotates, a solid inner ring, four crosshair ticks and a centre dot.
 * One reticle for every selection on the map - regions, milestones, hotspots.
 */
export function SelectionReticle({ point, inverse, radius = 10 }: SelectionReticleProps) {
  const r = radius * inverse;
  const tick = 4 * inverse;
  return (
    <g
      transform={`translate(${point[0]},${point[1]})`}
      className="isac-reticle pointer-events-none"
    >
      <circle r={r} className="reticle-ring" strokeDasharray={`${5 * inverse} ${3.2 * inverse}`} />
      <circle r={r * 0.52} className="reticle-inner" />
      {[0, 90, 180, 270].map((angle) => (
        <line
          key={angle}
          x1={0}
          y1={-r - tick}
          x2={0}
          y2={-r + tick * 0.45}
          transform={`rotate(${angle})`}
          className="reticle-tick"
        />
      ))}
      <circle r={1.5 * inverse} className="reticle-dot" />
    </g>
  );
}
