export interface ArcLink {
  from: [number, number];
  to: [number, number];
  weight: number;
}

interface TravelArcsProps {
  links: ArcLink[];
}

export function TravelArcs({ links }: TravelArcsProps) {
  const max = links.reduce((acc, link) => Math.max(acc, link.weight), 0);
  return (
    <g className="travel-arcs" fill="none">
      {links.map((link, index) => {
        const [x1, y1] = link.from;
        const [x2, y2] = link.to;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.max(1, Math.hypot(dx, dy));
        const bend = length * 0.18;
        const cx = mx - (dy / length) * bend;
        const cy = my + (dx / length) * bend;
        const strength = max > 0 ? link.weight / max : 0;
        return (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: arcs have no stable key
            key={index}
            d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
            className="travel-arc"
            stroke="#47e6dc"
            strokeOpacity={0.15 + strength * 0.5}
            strokeWidth={0.5 + strength * 1.5}
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </g>
  );
}
