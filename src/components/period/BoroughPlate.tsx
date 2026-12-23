import { geoMercator, geoPath } from "d3-geo";
import { useMemo, useState } from "react";
import { nycBoroughFeatures } from "@/data/geo";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { activeOf } from "@/sim/aggregate";
import { resolveTrust } from "@/sim/resources";
import type { PatchId } from "@/sim/types";
import { PATCH_TREE, useDarkZone, useSandbox } from "@/store/sandbox";

const WIDTH = 1000;
const HEIGHT = 754.9;
const CODES = ["MN", "BK", "QN", "BX", "SI"] as const;
const BORO_NAME: Record<string, string> = {
  MN: "Manhattan",
  BK: "Brooklyn",
  QN: "Queens",
  BX: "Bronx",
  SI: "Staten Island",
};

/** What the plate shades: one lens at a time, read from real run state. */
const LENSES = {
  cases: { word: "CASES" },
  trust: { word: "TRUST" },
  orders: { word: "ORDERS" },
} as const;
type LensId = keyof typeof LENSES;
const LENS_IDS = Object.keys(LENSES) as LensId[];

/** What the plate marks on top of the shading; layers can be switched off. */
const LAYERS = [
  { id: "pins", label: "FILED PINS" },
  { id: "promises", label: "PROMISES" },
  { id: "zone", label: "DARK ZONE" },
] as const;
type LayerId = (typeof LAYERS)[number]["id"];

const formatLens = (lens: LensId, value: number): string =>
  lens === "trust" ? `${value}%` : String(value);

/**
 * The borough plate: the five NYC patches drawn from the real borough
 * geometry as a hairline silhouette, with one dot on the borough carrying the
 * most active cases and one line of counts. Selecting a borough selects its
 * patch and raises the level, as the map always did; a borough carrying a
 * filed event opens its newest one instead.
 */
export function BoroughPlate({
  pinCounts,
  pinKeys,
  label = "Map scope",
}: {
  pinCounts?: ReadonlyMap<PatchId, number>;
  /** The newest filed event per patch: a borough with one opens it. */
  pinKeys?: ReadonlyMap<PatchId, string>;
  /** The section's accessible name: two plates on one page must differ. */
  label?: string;
}) {
  const selected = useSandbox((s) => s.selectedPatch);
  const events = useSandbox((s) => s.events);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const reducedMotion = useReducedMotion();
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const openDossier = useSandbox((s) => s.openDossier);
  const config = useSandbox((s) => s.config);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const [lens, setLens] = useState<LensId>("cases");
  const [layers, setLayers] = useState<ReadonlySet<LayerId>>(new Set<LayerId>(["pins", "zone"]));
  const toggleLayer = (layer: LayerId) =>
    setLayers((current) => {
      const next = new Set(current);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });

  const features = nycBoroughFeatures();
  const projection = useMemo(() => geoMercator().fitSize([WIDTH, HEIGHT], features), [features]);
  const path = useMemo(() => geoPath(projection), [projection]);
  const shapes = useMemo(
    () =>
      features.features.map((feature) => {
        const code = String(feature.id ?? "");
        return {
          code,
          d: path(feature) ?? "",
          centroid: path.centroid(feature) as [number, number],
          bounds: path.bounds(feature) as [[number, number], [number, number]],
        };
      }),
    [features, path],
  );
  const active: Record<string, number> = {};
  for (const code of CODES) {
    active[code] = Math.round(activeOf(engine.aggregate(`US-NY-NYC-${code}`)));
  }
  // A decision file per borough: open events carrying orders, not yet signed.
  const handled = new Set(resolutions.map((entry) => entry.eventId));
  const orders: Record<string, number> = {};
  for (const code of CODES) orders[code] = 0;
  for (const event of events) {
    const code = event.patch?.slice("US-NY-NYC-".length) ?? "";
    if (!(code in orders)) continue;
    if ((event.actions?.length ?? 0) === 0 || handled.has(event.id)) continue;
    orders[code] += 1;
  }
  // Trust is one reservoir for the whole city: there is no per-borough value,
  // so the trust lens shows the city's number on every borough, unramped.
  const trust = Math.round(resolveTrust(config, "contact") * 100);
  const values: Record<string, number> =
    lens === "cases"
      ? active
      : lens === "trust"
        ? Object.fromEntries(CODES.map((code) => [code, trust]))
        : orders;
  const word = LENSES[lens].word;
  const flat = lens === "trust";
  const max = Math.max(...CODES.map((code) => values[code] ?? 0));
  const shareOf = (code: string) => (flat ? 0.5 : max === 0 ? 0 : (values[code] ?? 0) / max);
  const bandOf = (code: string) => {
    const share = shareOf(code);
    return share === 0 ? 0 : share <= 0.34 ? 1 : share <= 0.67 ? 2 : 3;
  };
  const worst = CODES.reduce((a, b) => ((values[b] ?? 0) > (values[a] ?? 0) ? b : a), CODES[0]);
  const dot = flat ? undefined : shapes.find((shape) => shape.code === worst);
  const darkZone = useDarkZone();
  const zoneShape = shapes.find((shape) => shape.code === "MN");
  const promises = new Map<PatchId, number>();
  for (const entry of threads.scheduled) {
    if (!entry.patch) continue;
    promises.set(entry.patch, (promises.get(entry.patch) ?? 0) + 1);
  }

  return (
    <>
      <section className="q-map" data-readout="scope" aria-label={label}>
        {reducedMotion ? null : <div key={day} className="day-sweep" aria-hidden="true" />}
        <svg className="q-map-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <title>New York City borough plate</title>
          {shapes.map((shape) => {
            const patchId = `US-NY-NYC-${shape.code}`;
            const pinKey = pinKeys?.get(patchId);
            const pinned = pinKey ? events.find((entry) => eventKey(entry) === pinKey) : undefined;
            const choose = (): void => {
              if (pinKey) {
                openDossier(pinKey);
                return;
              }
              selectPatch(patchId);
              setLevel(levelForRegion(patchId));
            };
            const name = `${BORO_NAME[shape.code]} patch, ${word.toLowerCase()} ${formatLens(lens, values[shape.code] ?? 0)}${
              pinKey ? `, opens ${pinned?.title ?? "newest filed event"}` : ""
            }`;
            return (
              // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
              <path
                key={shape.code}
                className={`q-boro${selected === patchId ? " on" : ""}`}
                data-load={bandOf(shape.code)}
                d={shape.d}
                role="button"
                tabIndex={0}
                aria-label={name}
                onClick={choose}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    choose();
                  }
                }}
              />
            );
          })}
          {dot && <circle className="q-dot" cx={dot.centroid[0]} cy={dot.centroid[1]} r="14" />}
          {layers.has("pins") &&
            shapes.map((shape) => {
              const count = pinCounts?.get(`US-NY-NYC-${shape.code}`) ?? 0;
              if (count === 0) return null;
              return (
                // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not interactive; role="img" names the pin mark
                <g
                  key={`pin-${shape.code}`}
                  role="img"
                  aria-label={`${BORO_NAME[shape.code]}, ${count} ${count === 1 ? "pin" : "pins"}`}
                >
                  <circle
                    className="q-pin-dot"
                    cx={shape.centroid[0]}
                    cy={shape.centroid[1]}
                    r={count > 1 ? 10 : 7}
                  />
                </g>
              );
            })}
          {layers.has("promises") &&
            shapes.map((shape) => {
              const count = promises.get(`US-NY-NYC-${shape.code}`) ?? 0;
              if (count === 0) return null;
              return (
                // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not interactive; role="img" names the promise mark
                <g
                  key={`promise-${shape.code}`}
                  role="img"
                  aria-label={`${BORO_NAME[shape.code]}, ${count} ${count === 1 ? "promise" : "promises"}`}
                >
                  <circle
                    className="q-promise-ring"
                    cx={shape.centroid[0]}
                    cy={shape.centroid[1]}
                    r={count > 1 ? 13 : 10}
                  />
                </g>
              );
            })}
          {layers.has("zone") && darkZone && zoneShape && (
            // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not interactive; role="img" names the cordon mark
            <g role="img" aria-label={`Dark Zone cordon, Manhattan. Gate ${darkZone.gateWord}.`}>
              <path className="q-zone" d={zoneShape.d} />
              {[zoneShape.bounds[0][1], zoneShape.bounds[1][1]].map((y) => (
                <rect
                  key={y}
                  className="q-zone-gate"
                  x={(zoneShape.bounds[0][0] + zoneShape.bounds[1][0]) / 2 - 8}
                  y={y - 3}
                  width={16}
                  height={6}
                />
              ))}
              <text
                className="q-zone-label"
                x={zoneShape.centroid[0]}
                y={zoneShape.centroid[1] + 9}
                textAnchor="middle"
              >
                DZ
              </text>
            </g>
          )}
        </svg>
      </section>
      {layers.has("zone") && darkZone && (
        <dl className="q-zone-books" aria-label="Dark Zone books">
          <div>
            <dt>CONTAMINATION</dt>
            <dd>{darkZone.contamination}</dd>
          </div>
          <div>
            <dt>SUPPLIES</dt>
            <dd>{darkZone.supplies.toFixed(1)}</dd>
          </div>
          <div>
            <dt>GATE</dt>
            <dd>{darkZone.gateWord}</dd>
          </div>
        </dl>
      )}
      <fieldset className="q-lens-row">
        <legend className="q-lens-word">LENS</legend>
        {LENS_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="q-lens"
            aria-pressed={lens === id}
            onClick={() => setLens(id)}
          >
            {LENSES[id].word}
          </button>
        ))}
      </fieldset>
      <fieldset className="q-lens-row">
        <legend className="q-lens-word">LAYERS</legend>
        {LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            className="q-lens"
            aria-pressed={layers.has(layer.id)}
            onClick={() => toggleLayer(layer.id)}
          >
            {layer.label}
          </button>
        ))}
      </fieldset>
      <p className="q-boros">
        {word} · NEW YORK CITY
        {CODES.map((code) => (
          <span key={code}>
            {" · "}
            {code === worst && !flat ? (
              <b>
                {code} {formatLens(lens, values[code] ?? 0)}
              </b>
            ) : (
              <span>
                {code} {formatLens(lens, values[code] ?? 0)}
              </span>
            )}
          </span>
        ))}
        {flat && <span> · CITY-WIDE</span>}
      </p>
      {/* The phone's map control: at phone width the silhouette is a stamp and
          these keys are the tap targets, so the map stays usable at 44px. */}
      <fieldset className="q-boro-keys">
        <legend className="sr-only">Borough scope</legend>
        {CODES.map((code) => {
          const patchId = `US-NY-NYC-${code}`;
          return (
            <button
              key={code}
              type="button"
              className="q-boro-key"
              aria-pressed={selected === patchId}
              aria-label={`${BORO_NAME[code]} scope, ${word.toLowerCase()} ${formatLens(lens, values[code] ?? 0)}`}
              onClick={() => {
                selectPatch(patchId);
                setLevel(levelForRegion(patchId));
              }}
            >
              {code} <b>{formatLens(lens, values[code] ?? 0)}</b>
            </button>
          );
        })}
      </fieldset>
      <p className="sr-only">
        {flat
          ? "Trust is one city-wide reservoir; every borough reads the same."
          : `${PATCH_TREE.nodes.get(`US-NY-NYC-${worst}`)?.name ?? worst} carries the most ${word.toLowerCase()} this hour.`}{" "}
        Borough codes run Manhattan, Brooklyn, Queens, Bronx, Staten Island.
      </p>
    </>
  );
}
