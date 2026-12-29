import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SHDMark } from "@/components/shd/marks";
import { previewDirective } from "@/lib/choice";
import { PRESETS } from "@/sim/presets";
import { DESK, FILE, MORGUE_ORDERS } from "../fixtures";
import { Concept, ConceptRow, Surface } from "../lab";

const MORGUE_PRICES = MORGUE_ORDERS.map((id) => previewDirective(id, PRESETS.canon));

/* ------------------------------------------------------------------ data */

const DAYS = Array.from({ length: 61 }, (_, day) => day);
const shape = (peak: number, center: number, spread: number): number[] =>
  DAYS.map((day) => Math.round(peak * Math.exp(-((day - center) ** 2) / spread)));

const SERIES = {
  active: shape(9000, 38, 420),
  hospital: shape(2400, 42, 520),
  deaths: DAYS.map((day) => Math.round(shape(900, 46, 700)[day] * 1)),
  rt: DAYS.map((day) => Number((3.2 * Math.exp(-day / 55) + 0.9).toFixed(2))),
};

/* --------------------------------------------------------------- charts */

function ChartA() {
  const data = DAYS.map((day) => ({ day, active: SERIES.active[day] }));
  return (
    <div className="h-40 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="active" stroke="#8884d8" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function Spark({
  values,
  label,
  unit = "",
  capacity,
  pin,
  height = 48,
}: {
  values: number[];
  label: string;
  unit?: string;
  capacity?: number;
  pin?: number;
  height?: number;
}) {
  const W = 300;
  const H = height;
  const max = Math.max(...values, capacity ?? 0) || 1;
  const x = (index: number) => (values.length > 1 ? index / (values.length - 1) : 0) * W;
  const y = (value: number) => H - 4 - (value / max) * (H - 8);
  const d = values
    .map(
      (value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`,
    )
    .join(" ");
  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="hud-meta hud-meta-sub">{label}</span>
        <span className="hud-meta hud-meta-sub font-data">
          {unit}
          {values[values.length - 1].toLocaleString("en-US")}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`${label} over 60 days`}
      >
        <path d={`M0 0.5H${W}`} stroke="var(--border)" strokeWidth={1} />
        <path d={`M0 ${H - 0.5}H${W}`} stroke="var(--border)" strokeWidth={1} />
        {[0.25, 0.5, 0.75].map((tick) => (
          <path
            key={tick}
            d={`M0 ${H * tick}H${W}`}
            stroke="var(--border)"
            strokeOpacity={0.25}
            strokeWidth={1}
          />
        ))}
        {capacity !== undefined && (
          <>
            <path
              d={`M0 ${y(capacity)}H${W}`}
              stroke="var(--destructive)"
              strokeWidth={1}
              strokeDasharray="none"
            />
            <text
              x={2}
              y={y(capacity) - 2}
              fontSize={12}
              fill="var(--destructive)"
              fontFamily="var(--font-data)"
            >
              CAPACITY
            </text>
          </>
        )}
        <path
          d={d}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
        {pin !== undefined && (
          <>
            <path
              d={`M${x(pin)} 0V${H}`}
              stroke="var(--foreground)"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <rect x={x(pin) - 2} y={2} width={4} height={4} fill="var(--primary)" />
          </>
        )}
      </svg>
    </figure>
  );
}

function ChartB() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="hud-title text-sm font-semibold">EPIDEMIC CURVE · 60D</span>
        <span className="hud-meta hud-meta-sub font-data">D000-D060 · FIXED SAMPLE</span>
      </div>
      <Spark values={SERIES.active} label="ACTIVE" capacity={7000} pin={38} />
      <Spark values={SERIES.hospital} label="HOSPITALISED" capacity={2000} pin={42} />
      <p className="hud-meta hud-meta-sub">CSV · EXPORT THE DAY ROWS</p>
    </div>
  );
}

function ChartC() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Spark values={SERIES.active} label="ACTIVE" height={36} />
      <Spark values={SERIES.hospital} label="HOSPITAL" height={36} />
      <Spark values={SERIES.deaths} label="DEATHS" height={36} />
      <Spark values={SERIES.rt} label="RT" height={36} unit="" />
    </div>
  );
}

/* ----------------------------------------------------------------- phone */

function PhoneFrame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <figure className="flex min-w-0 flex-col items-center gap-1">
      <figcaption className="hud-meta hud-meta-sub">{label}</figcaption>
      <div className="flex w-[300px] max-w-full flex-col gap-1 border border-border p-2 text-xs">
        {children}
      </div>
    </figure>
  );
}

function PhoneMast() {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1">
      <span className="font-display text-xs tracking-widest">City Emergency {"//"} ISAC</span>
      <span className="hud-meta hud-meta-sub font-data">
        D{String(DESK.day).padStart(3, "0")} · {String(DESK.hour).padStart(2, "0")}:00
      </span>
      <span className="hud-meta hud-meta-sub text-primary">ADVANCE</span>
    </div>
  );
}

function MiniFile() {
  return (
    <div className="flex flex-col gap-1 border border-border/40 p-1.5">
      <span className="hud-meta hud-meta-sub">
        ▲ {FILE.severity.toUpperCase()} · {FILE.patch.split("-").at(-1)} · D
        {String(FILE.day).padStart(3, "0")}
      </span>
      <span className="font-display text-sm leading-tight">{FILE.title.toUpperCase()}</span>
      <span className="text-muted-foreground">{FILE.body.split(". ")[0]}.</span>
      <span className="flex flex-col gap-0.5 border-t border-border/40 pt-1 font-data text-xs">
        {MORGUE_PRICES.map((price, index) => (
          <span
            key={price.directiveId}
            className={
              index === 0
                ? "inline-flex items-center gap-1 text-primary"
                : "inline-flex items-center gap-1"
            }
          >
            <SHDMark name="order" size={12} />
            {index + 1} {price.label}
          </span>
        ))}
      </span>
    </div>
  );
}

function PhoneA() {
  return (
    <PhoneFrame label="CONCEPT A · DOCK-FORWARD (CURRENT)">
      <PhoneMast />
      <div className="flex items-center gap-2 border-b border-border/40 py-1">
        <span className="h-8 w-10 border border-border/60" aria-hidden="true" />
        <span className="hud-meta hud-meta-sub">
          Rt {DESK.rt.toFixed(2)} · ACTIVE {(DESK.active / 1000).toFixed(1)}K · TRUST{" "}
          {Math.round(DESK.trustGovernment * 100)}/{Math.round(DESK.trustPublicHealth * 100)}
        </span>
      </div>
      <MiniFile />
      <div className="flex flex-col gap-0.5">
        <span className="hud-meta hud-meta-sub">QUEUE 5 · PROMISES 3 · ARCHIVE 61</span>
        <span className="hud-meta hud-meta-sub">SPACE ADVANCE · F FILE · Q QUEUE</span>
      </div>
    </PhoneFrame>
  );
}

function PhoneB() {
  return (
    <PhoneFrame label="CONCEPT B · FILE ABOVE THE MAP">
      <PhoneMast />
      <MiniFile />
      <div className="flex items-center gap-2 border-y border-border/40 py-1">
        <span className="h-10 w-14 border border-border/60" aria-hidden="true" />
        <span className="hud-meta hud-meta-sub">
          NYC · 5 PATCHES · BK 6 · MN 3 · THE MAP IS A BAND, NOT THE HERO
        </span>
      </div>
      <span className="hud-meta hud-meta-sub">SPACE ADVANCE · F FILE · Q QUEUE</span>
    </PhoneFrame>
  );
}

function PhoneC() {
  return (
    <PhoneFrame label="CONCEPT C · THE THUMB SHEET">
      <PhoneMast />
      <div className="flex items-center gap-2 border-b border-border/40 py-1">
        <span className="h-8 w-10 border border-border/60" aria-hidden="true" />
        <span className="hud-meta hud-meta-sub">
          Rt {DESK.rt.toFixed(2)} · ACTIVE {(DESK.active / 1000).toFixed(1)}K
        </span>
      </div>
      <span className="font-display text-sm leading-tight">{FILE.title.toUpperCase()}</span>
      <span className="text-muted-foreground">{FILE.body.split(". ")[0]}.</span>
      <div className="mt-1 flex flex-col gap-1 border-t-2 border-primary pt-1">
        <span className="hud-meta hud-meta-sub">ORDERS · IN THE THUMB'S REACH</span>
        <span className="flex gap-1">
          {MORGUE_PRICES.slice(0, 2).map((price, index) => (
            <span
              key={price.directiveId}
              className="flex-1 border border-border px-1 py-1 text-center"
            >
              {index + 1} {price.label}
            </span>
          ))}
        </span>
        <span className="border border-primary px-1 py-1 text-center text-primary">
          HOLD TO CONFIRM · {MORGUE_PRICES[2]?.label}
        </span>
      </div>
    </PhoneFrame>
  );
}

/* ------------------------------------------------------------------ board */

export function ScaleConcepts() {
  return (
    <>
      <Surface
        id="charts"
        n="12"
        title="The charts"
        decides="What a curve is on this desk: the library's default chart, a hand-drawn City Emergency instrument, or small multiples."
      >
        <ConceptRow>
          <Concept
            id="charts-a"
            label="CONCEPT A"
            name="The library default"
            status="drop"
            wins="Free: recharts already ships, the tooltip works, and a developer can add a series in one line."
            loses="It reads as a dashboard, not City Emergency software: dashed grid, rounded line, generic palette, no capacity reference, no event pin, no unit. The frame is the library's."
            verdict="Dropped as the visible style. The library can stay under a styled shell, but the default look is not the desk."
          >
            <ChartA />
          </Concept>
          <Concept
            id="charts-b"
            label="CONCEPT B"
            name="The City Emergency instrument"
            status="park"
            wins="Hard frame, mono ticks, no gradient, one accent series, a capacity reference line and an event pin: the chart says what it measures and where the line broke."
            loses="Hand-drawn SVG is more code than a recharts series, and the axis is a sample here: a real one needs the run's history shape, units and a CSV path."
            verdict="Parked as the replacement for the epidemic curve when the curve is next touched. The skill's chart grammar is exactly this."
          >
            <ChartB />
          </Concept>
        </ConceptRow>
        <Concept
          id="charts-c"
          label="CONCEPT C"
          name="Small multiples"
          status="park"
          wide
          wins="Four pressures, four strips, one day axis: the shape of each is comparable at a glance and each keeps its own scale honest. It fits the instrument language better than one decorated chart."
          loses="No shared y-scale means the strips cannot be compared by height across measures; labels are tight at 320. It is a readout, not an analysis."
          verdict="Parked with B. If the verdict or a debug page ever needs four series, this is the shape."
        >
          <ChartC />
        </Concept>
      </Surface>

      <Surface
        id="phone"
        n="13"
        title="Phone layouts"
        decides="What the 390x844 desk is for: the dock as the page, the file above the map, or the orders in the thumb's reach."
      >
        <ConceptRow>
          <Concept
            id="phone-a"
            label="CONCEPT A"
            name="Dock-forward"
            status="keep"
            wins="Proven by the e2e suite: with a decision open the dock keeps at least 55% of the viewport (58% measured at 320 with larger text), targets are 44px, and the issue bar stays inside it. Reading is the verb, so the file is the page."
            loses="The map and instruments are a band you scroll past; a player who wants the situation has to leave the file."
            verdict="Keep as the phone's base."
          >
            <PhoneA />
          </Concept>
          <Concept
            id="phone-b"
            label="CONCEPT B"
            name="File above the map"
            status="park"
            wins="It follows the skill's width ladder literally: at 320 the file sits above the map band, and the situation is never off-screen when a decision is open."
            loses="It pushes the orders down the page, away from the thumb, and duplicates the map band the desk already shows when no file is open."
            verdict="Parked: it is the right order for a landscape phone, not for a portrait one."
          >
            <PhoneB />
          </Concept>
        </ConceptRow>
        <Concept
          id="phone-c"
          label="CONCEPT C"
          name="The thumb sheet"
          status="park"
          wide
          wins="The orders come to the thumb as a bottom sheet over the file, with the hold ritual intact: one-handed play without a scroll to the issue bar."
          loses="A sheet over a document hides the evidence the order is priced against; it also duplicates the issue bar that already sticks. The 44px floor makes three orders a tall sheet."
          verdict="Parked as a product call, worth revisiting with real one-handed playtesting."
        >
          <PhoneC />
        </Concept>
      </Surface>
    </>
  );
}
