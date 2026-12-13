interface EventArcMarkProps {
  /** Source point in viewBox coordinates. */
  from: [number, number];
  /** Patch point in viewBox coordinates. */
  to: [number, number];
  /** 1 / zoom scale, so the mark stays screen-sized while the map zooms. */
  inverse: number;
}

/**
 * The SVG map's open-event mark, matching the Pixi layer: one bowed causal
 * arc from the outbreak's origin to the event's patch, and the scan ring on
 * the patch. Motion lives in CSS and stops under reduced motion.
 */
export function EventArcMark({ from, to, inverse }: EventArcMarkProps) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.max(1, Math.hypot(dx, dy));
  const bend = length * 0.18;
  const cx = (x1 + x2) / 2 - (dy / length) * bend;
  const cy = (y1 + y2) / 2 + (dx / length) * bend;
  const apart = x1 !== x2 || y1 !== y2;
  return (
    <g className="pointer-events-none">
      {apart && (
        <path
          d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
          className="event-arc"
          fill="none"
          stroke="#ff7a00"
          strokeOpacity={0.55}
          strokeWidth={1.2 * inverse}
          strokeDasharray={`${4 * inverse} ${3 * inverse}`}
        />
      )}
      <circle
        cx={x2}
        cy={y2}
        r={12 * inverse}
        className="event-scan"
        fill="none"
        stroke="#ff7a00"
        strokeWidth={1.4 * inverse}
      />
      <circle cx={x2} cy={y2} r={4 * inverse} fill="#ff7a00" fillOpacity={0.9} />
    </g>
  );
}
