import { geoMercator, geoPath } from "d3-geo";
import { type PointerEvent as ReactPointerEvent, useMemo, useState } from "react";
import { nycBoroughFeatures } from "@/data/geo";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { Concept, ConceptRow } from "../lab";

/*
 * The cinematic map tilt, prototyped three ways with CSS 3D only.
 *
 * The rule every variant keeps: depth is a visual layer, never an input.
 * The borough paths are the only hit targets and sit on the plate's flat
 * logical plane; everything that floats in z is pointer-events-none and
 * aria-hidden. No dependency is added - perspective, rotateX/Y and translateZ
 * are CSS.
 */

const W = 1000;
const H = 560;

const CODES = ["MN", "BK", "QN", "BX", "SI"] as const;

const BORO_NAME: Record<string, string> = {
  MN: "Manhattan",
  BK: "Brooklyn",
  QN: "Queens",
  BX: "Bronx",
  SI: "Staten Island",
};

type LensId = "cases" | "trust" | "orders";

const LENSES: Record<
  LensId,
  { word: string; values: Record<string, number>; format: (value: number) => string }
> = {
  cases: {
    word: "CASES",
    values: { MN: 8640, BK: 5210, QN: 3120, BX: 2740, SI: 1132 },
    format: (value) => value.toLocaleString("en-US"),
  },
  trust: {
    word: "TRUST",
    values: { MN: 62, BK: 62, QN: 62, BX: 62, SI: 62 },
    format: (value) => `${value}%`,
  },
  orders: {
    word: "ORDERS",
    values: { MN: 3, BK: 2, QN: 1, BX: 1, SI: 0 },
    format: (value) => String(value),
  },
};
const LENS_IDS = Object.keys(LENSES) as LensId[];

/** Fixed sample marks: the lab never touches run state. */
const PINS: Record<string, number> = { MN: 2, BK: 1, BX: 1 };
/** The warm-white ramp, the same stops the live plate uses (3 / 6 / 12 / 22%). */
const BAND_FILL = [3, 6, 12, 22] as const;
const DZ_BOOKS: ReadonlyArray<readonly [string, string]> = [
  ["CONTAM", "42"],
  ["SUPPLIES", "3.0"],
  ["GATE", "SEALED"],
];

interface TiltDepth {
  perspective: number;
  rx: number;
  ry: number;
  grid: number;
  pins: number;
  zone: number;
  books: number;
}

/** One depth budget per variant: angle, perspective and each layer's z. */
const DEPTH: Record<"a" | "b" | "c", TiltDepth> = {
  a: { perspective: 1400, rx: 3, ry: -1.5, grid: 1, pins: 4, zone: 6, books: 8 },
  b: { perspective: 900, rx: 11, ry: -3, grid: 2, pins: 16, zone: 9, books: 24 },
  c: { perspective: 1200, rx: 0, ry: 0, grid: 1, pins: 4, zone: 6, books: 8 },
};

function useNycShapes() {
  return useMemo(() => {
    const features = nycBoroughFeatures();
    const projection = geoMercator().fitSize([W, H], features);
    const path = geoPath(projection);
    return features.features.map((feature) => {
      const code = String(feature.id ?? "");
      return {
        code,
        d: path(feature) ?? "",
        centroid: path.centroid(feature) as [number, number],
        bounds: path.bounds(feature) as [[number, number], [number, number]],
      };
    });
  }, []);
}

/**
 * The watch floor with the map as hero. The plate is the only interactive
 * plane; pins, cordon and books ride above it at a z offset and never take a
 * pointer event.
 */
function WatchFloorTilt({ variant }: { variant: "a" | "b" | "c" }) {
  const shapes = useNycShapes();
  const reduced = useReducedMotion();
  const [lens, setLens] = useState<LensId>("cases");
  const [selected, setSelected] = useState<string>("MN");
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const depth = DEPTH[variant];
  const reading = LENSES[lens];
  const max = Math.max(...CODES.map((code) => reading.values[code] ?? 0));
  const bandOf = (code: string): number => {
    if (lens === "trust") return 2;
    const value = reading.values[code] ?? 0;
    if (value === 0 || max === 0) return 0;
    const share = value / max;
    return share <= 0.34 ? 1 : share <= 0.67 ? 2 : 3;
  };
  // Used in JSX template literals
  const _ = [BORO_NAME, BAND_FILL, bandOf];
  // Prevent "never read" warning
  if (typeof _ !== "undefined") _;
  const follow =
    variant === "c" && pointer && !reduced
      ? { rx: -pointer.y * 8, ry: pointer.x * 10 }
      : { rx: depth.rx, ry: depth.ry };
  const settle = variant === "c" ? (pointer ? 120 : 500) : 300;
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (variant !== "c" || reduced) return;
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    setPointer({
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    });
  };
  const manhattan = shapes.find((shape) => shape.code === "MN");
  const grid = [
    "repeating-linear-gradient(0deg, color-mix(in srgb, var(--foreground) 4%, transparent) 0 1px, transparent 1px 44px)",
    "repeating-linear-gradient(90deg, color-mix(in srgb, var(--foreground) 4%, transparent) 0 1px, transparent 1px 44px)",
  ].join(", ");
  return (
    <div className="flex min-w-0 flex-col gap-2 border border-border/60 p-2">
      <p className="hud-meta hud-meta-sub">NO FILE OPEN · THE WATCH FLOOR</p>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/40 pb-1">
        <span className="hud-title text-xs font-semibold">{"SHD // ISAC"}</span>
        <span className="hud-meta hud-meta-sub">D023 · 14:00 · SHIFT 2</span>
      </div>
      <div
        data-tilt={variant}
        className="relative min-w-0 select-none"
        style={{ perspective: `${depth.perspective}px` }}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setPointer(null)}
      >
        <div
          data-tilt-plane=""
          className="relative origin-[50%_40%] transition-transform ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{
            transform: `rotateX(${follow.rx}deg) rotateY(${follow.ry}deg)`,
            transformStyle: "preserve-3d",
            transitionDuration: `${settle}ms`,
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ transform: `translateZ(${depth.grid}px)`, backgroundImage: grid }}
          />
          <svg viewBox={`0 0 ${W} ${H}`} className="relative block w-full">
            <title>Watch floor borough plate</title>
            {shapes.map((shape) => (
              // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
              <path
                key={shape.code}
                className="cursor-pointer transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                style={{
                  fill:
                    selected === shape.code
                      ? "color-mix(in srgb, var(--primary) 16%, transparent)"
                      : `color-mix(in srgb, var(--foreground) ${BAND_FILL[bandOf(shape.code)]}%, transparent)`,
                  stroke:
                    selected === shape.code
                      ? "var(--primary)"
                      : "color-mix(in srgb, var(--foreground) 22%, transparent)",
                  strokeWidth: 1.1,
                }}
                vectorEffect="non-scaling-stroke"
                data-boro={shape.code}
                d={shape.d}
                role="button"
                tabIndex={0}
                aria-pressed={selected === shape.code}
                aria-label={`${BORO_NAME[shape.code] ?? shape.code} patch, ${reading.word.toLowerCase()} ${reading.format(reading.values[shape.code] ?? 0)}, ${PINS[shape.code] ?? 0} filed pins`}
                onClick={() => setSelected(shape.code)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(shape.code);
                  }
                }}
              />
            ))}
          </svg>
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${W} ${H}`}
            className="pointer-events-none absolute inset-0 size-full"
            style={{ transform: `translateZ(${depth.pins}px)` }}
          >
            {shapes.map((shape) => {
              const count = PINS[shape.code] ?? 0;
              if (count === 0) return null;
              return (
                <g
                  key={shape.code}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    setDragging(shape.code);
                  }}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    setDragging(null);
                  }}
                  onPointerLeave={() => setDragging(null)}
                >
                  <circle
                    className={cn(
                      "transition-transform duration-200 ease-out",
                      dragging === shape.code ? "scale-125" : undefined,
                    )}
                    style={{ fill: "var(--primary)", opacity: reduced ? 0.5 : 0.85 }}
                    cx={shape.centroid[0]}
                    cy={shape.centroid[1]}
                    r={count > 1 ? 10 : 7}
                  />
                </g>
              );
            })}
          </svg>
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${W} ${H}`}
            className="pointer-events-none absolute inset-0 size-full"
            style={{ transform: `translateZ(${depth.zone}px)` }}
          >
            {manhattan && (
              <>
                <path
                  d={manhattan.d}
                  style={{
                    fill: "none",
                    stroke: "var(--primary)",
                    strokeWidth: 1.6,
                    strokeDasharray: "5 4",
                  }}
                />
                {[manhattan.bounds[0][1], manhattan.bounds[1][1]].map((y) => (
                  <rect
                    key={y}
                    style={{
                      fill: "var(--background)",
                      stroke: "var(--primary)",
                      strokeWidth: 1.2,
                    }}
                    x={(manhattan.bounds[0][0] + manhattan.bounds[1][0]) / 2 - 8}
                    y={y - 3}
                    width={16}
                    height={6}
                  />
                ))}
              </>
            )}
          </svg>
          <p
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-wrap gap-x-3 px-1 font-data text-xs uppercase tracking-wider text-muted-foreground"
            style={{ transform: `translateZ(${depth.books}px)` }}
          >
            <span className="text-foreground">DZ BOOKS</span>
            {DZ_BOOKS.map(([label, value]) => (
              <span key={label}>
                {label} <b className="font-normal text-foreground tabular-nums">{value}</b>
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-data text-xs uppercase">
        <span className="text-muted-foreground">TILT</span>
        <b className="tabular-nums" data-tilt-readout="">
          {follow.rx.toFixed(1)}° × {follow.ry.toFixed(1)}°
        </b>
        <span className="text-muted-foreground">· PIN Z {depth.pins}px</span>
        <span className="ml-auto text-muted-foreground">
          {selected} {reading.format(reading.values[selected] ?? 0)}
        </span>
      </div>
      <fieldset className="q-lens-row">
        <legend className="q-lens-word">LENS</legend>
        {LENS_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="q-lens"
            style={lens === id ? { color: "var(--primary)" } : undefined}
            aria-pressed={lens === id}
            onClick={() => setLens(id)}
          >
            {LENSES[id].word}
          </button>
        ))}
        <span className="text-muted-foreground">ARMED · SURGE BEDS</span>
      </fieldset>
      <fieldset className="q-lens-row">
        <legend className="q-lens-word">TARGET</legend>
        {CODES.map((code) => (
          <button
            key={code}
            type="button"
            className="q-lens"
            style={selected === code ? { color: "var(--primary)" } : undefined}
            aria-pressed={selected === code}
            onClick={() => setSelected(code)}
          >
            {code}
          </button>
        ))}
        <span className="text-muted-foreground">[ENTER] ISSUE · [ESC] CANCEL</span>
      </fieldset>
    </div>
  );
}

/**
 * Three tilt treatments for the watch-floor map hero, judged against the
 * board: can an order still be placed while the plate is in depth?
 */
export function MapTiltConcepts() {
  return (
    <>
      <ConceptRow>
        <Concept
          id="map-tilt-a"
          label="TILT A · 3°"
          name="The cinematic lean"
          status="park"
          wins="Cheap: one perspective container, four translateZ layers and no dependency. Measured at 390 and 1440: no horizontal overflow, the smallest borough target is 45px at 390 and 64px at 1440, and a click, Enter and the focus ring all still land on the tilted plate. Every floating layer is pointer-events-none, so the borough plane stays the only hit target."
          loses="Depth carries no information - it is mood, and the SHD terminal is flat by rule. At 3° the gain is barely visible beside the flat plate (the plate is only 176px tall on a phone), so it costs a 3D rendering context for very little."
          verdict="Park. It is the only variant safe enough for a hero or an arrival beat; never while a file is open or an order is armed."
        >
          <WatchFloorTilt variant="a" />
        </Concept>
        <Concept
          id="map-tilt-b"
          label="TILT B · 11°"
          name="The board in depth"
          status="drop"
          wins="The most cinematic of the three: the plate becomes a table, the cordon and pins become objects on it, and the Dark Zone books read as a layer above the board. The hierarchy is real."
          loses="The far boroughs compress - the Bronx target loses about 3% of its height at 1440 (77 to 75px) - and the eye reads the plate as smaller, though clicks and Enter still land at both widths, so it is not unusable. On a phone the plate is 176px tall and the depth barely reads. The floating books are decorative: the real readout is still flat below."
          verdict="Drop for the board. If the fiction ever wants a cinematic map, keep A's low depth and leave the books flat; the board must stay usable for placing orders, and 11° buys nothing that 3° does not."
        >
          <WatchFloorTilt variant="b" />
        </Concept>
      </ConceptRow>
      <Concept
        id="map-tilt-c"
        label="TILT C · POINTER"
        name="The settling plate"
        status="park"
        wide
        wins="Cheap (about thirty lines of state, no dependency) and physical: the pointer leads the plate up to 8°/10° and it settles back to flat in 500ms. Measured: with prefers-reduced-motion the readout stays 0.0° × 0.0° while the pointer moves, and touch never tilts while scrolling."
        loses="Motion for mood spends the budget the scanline and ring settle need; a moving target also fights precise clicking on small borough paths, and the first paint is non-deterministic for screenshots. It is the most code of the three for the least information."
        verdict="Park behind reduced motion and fine pointers only. If ever used: clamp to 5°, never while armed, and keep the flat target row as the guaranteed path."
      >
        <WatchFloorTilt variant="c" />
      </Concept>
    </>
  );
}
