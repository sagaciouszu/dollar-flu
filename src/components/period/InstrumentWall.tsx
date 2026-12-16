import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { useOrderProjection } from "@/components/command/useOrderProjection";
import { pad3 } from "./periodChrome";

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function RtArc({ rt, ghost }: { rt: number; ghost: number | null }) {
  const cx = 100;
  const cy = 78;
  const r = 68;
  const min = 0.5;
  const max = 2;
  const ang = (value: number): number =>
    Math.PI - ((clamp(value, min, max) - min) / (max - min)) * Math.PI;
  const pt = (value: number, rad = r): [number, number] => [
    cx + rad * Math.cos(ang(value)),
    cy - rad * Math.sin(ang(value)),
  ];
  const ticks = [0.75, 1, 1.25, 1.5, 1.75].map((value) => {
    const [x1, y1] = pt(value, r - 4);
    const [x2, y2] = pt(value, r + 3);
    return (
      <line
        key={value}
        className="op-rt-tick"
        x1={x1.toFixed(1)}
        y1={y1.toFixed(1)}
        x2={x2.toFixed(1)}
        y2={y2.toFixed(1)}
      />
    );
  });
  const [nx, ny] = pt(rt);
  const [gx, gy] = pt(ghost ?? rt);
  const [tx, ty] = pt(1);
  return (
    <svg className="op-rt-graph" viewBox="0 0 200 84" aria-hidden="true">
      <path className="op-rt-arc" d="M20 78 A68 68 0 0 1 180 78" />
      {ticks}
      <line
        className="op-rt-arc thresh"
        x1={pt(1, r - 6)[0].toFixed(1)}
        y1={pt(1, r - 6)[1].toFixed(1)}
        x2={pt(1, r + 4)[0].toFixed(1)}
        y2={pt(1, r + 4)[1].toFixed(1)}
      />
      <text className="op-rt-tick-l" x={tx.toFixed(1)} y={(ty - 6).toFixed(1)} textAnchor="middle">
        1.0
      </text>
      {ghost !== null && ghost !== rt && (
        <line
          className="op-rt-needle ghost"
          x1={cx}
          y1={cy}
          x2={gx.toFixed(1)}
          y2={gy.toFixed(1)}
        />
      )}
      <line className="op-rt-needle" x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)} />
      <circle cx={cx} cy={cy} r="2.2" fill="currentColor" />
    </svg>
  );
}

function Track({
  value,
  max,
  cap = null,
  ghost = null,
}: {
  value: number;
  max: number;
  cap?: number | null;
  ghost?: number | null;
}) {
  const pct = clamp((value / max) * 100, 0, 100);
  const cls =
    cap !== null && value >= cap ? "crit" : cap !== null && value >= cap * 0.8 ? "warn" : "";
  let ghostfill = null;
  if (ghost !== null && ghost !== value) {
    const from = clamp((Math.min(value, ghost) / max) * 100, 0, 100);
    const to = clamp((Math.max(value, ghost) / max) * 100, 0, 100);
    ghostfill = <span className="ghostfill" style={{ left: `${from}%`, width: `${to - from}%` }} />;
  }
  return (
    <div className="op-track">
      <span className={`fill ${cls}`} style={{ width: `${pct.toFixed(1)}%` }} />
      {cap !== null && (
        <span className="cap" style={{ left: `${((cap / max) * 100).toFixed(1)}%` }} />
      )}
      {ghostfill}
    </div>
  );
}

/**
 * The systems wall: Rt on its arc, then the scaled tracks that carry the live
 * outbreak - ward load, both trusts, strain - with a selected order's
 * projection riding the same tracks as an amber ghost.
 */
export function InstrumentWall() {
  const { rt, hospitalLoad, trustGovernment, trustPublicHealth, strain, deaths, cash } =
    useSituationReadout();
  const projection = useOrderProjection();
  const priced = projection.orderId !== null;
  const ghostOf = (value: number, after: number): number | null =>
    priced && after !== value ? after : null;
  const ward = Math.round(hospitalLoad * 100);
  const gov = Math.round(trustGovernment * 100);
  const pub = Math.round(trustPublicHealth * 100);
  return (
    <div className="op-instruments">
      <div className="op-inst rt">
        <div className="ik">
          <span className="ik-n">Rt · effective reproduction</span>
          <span className="iv">
            {rt.toFixed(2)}
            {priced && projection.rtAfter !== null && (
              <span className="ghost">→ {projection.rtAfter.toFixed(2)}</span>
            )}
          </span>
        </div>
        <span className="sr-only">Rt scale: SCALE 0-5, capacity reference 1.0</span>
        <RtArc rt={rt} ghost={priced ? projection.rtAfter : null} />
      </div>
      <div className="op-inst" style={{ gridColumn: "1 / -1" }}>
        <div className="ik">
          <span className="ik-n">Ward load</span>
          <span className="iv">{ward}%</span>
        </div>
        <span className="sr-only">Ward load scale: BANDS 40-85, surge at 85 percent</span>
        <Track value={ward} max={120} cap={85} />
      </div>
      <div className="op-inst">
        <div className="ik">
          <span className="ik-n">Gov trust</span>
          <span className="iv">
            {gov}
            {priced && <span className="ghost">→ {Math.round(projection.governmentAfter)}</span>}
          </span>
        </div>
        <Track value={gov} max={100} ghost={ghostOf(gov, Math.round(projection.governmentAfter))} />
      </div>
      <div className="op-inst">
        <div className="ik">
          <span className="ik-n">Pub trust</span>
          <span className="iv">
            {pub}
            {priced && <span className="ghost">→ {Math.round(projection.publicHealthAfter)}</span>}
          </span>
        </div>
        <Track
          value={pub}
          max={100}
          ghost={ghostOf(pub, Math.round(projection.publicHealthAfter))}
        />
      </div>
      <div className="op-inst">
        <div className="ik">
          <span className="ik-n">Strain</span>
          <span className="iv">
            {strain}
            {priced && <span className="ghost">→ {Math.round(projection.strainAfter)}</span>}
          </span>
        </div>
        <Track
          value={strain}
          max={100}
          cap={80}
          ghost={ghostOf(strain, Math.round(projection.strainAfter))}
        />
      </div>
      <div className="op-inst">
        <div className="ik">
          <span className="ik-n">Cash</span>
          <span className="iv">{cash.toUpperCase()}</span>
        </div>
      </div>
      <div className="op-inst">
        <div className="ik">
          <span className="ik-n">Deaths</span>
          <span className="iv">{deaths.toLocaleString("en-US")}</span>
        </div>
      </div>
      {priced && projection.line && (
        <div className="op-inst" style={{ gridColumn: "1 / -1" }}>
          <div className="ik">
            <span className="ik-n">{projection.label}</span>
            <span className="iv">{projection.line}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function horizonNote(day: number, horizon: number | null): string {
  return horizon === null ? `NEXT HORIZON D${pad3(day + 1)}` : `NEXT HORIZON D${pad3(horizon)}`;
}
