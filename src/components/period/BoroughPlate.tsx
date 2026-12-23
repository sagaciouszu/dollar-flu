import { geoMercator, geoPath } from "d3-geo";
import { useMemo } from "react";
import { nycBoroughFeatures } from "@/data/geo";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { activeOf } from "@/sim/aggregate";
import type { PatchId } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";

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

/**
 * The borough plate: the five NYC patches drawn from the real borough
 * geometry as a hairline silhouette, with one dot on the borough carrying the
 * most active cases and one line of counts. Selecting a borough selects its
 * patch and raises the level, as the map always did; a borough's filed-event
 * pin is its own target and opens the newest event without stealing the
 * patch click.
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
        };
      }),
    [features, path],
  );
  const active: Record<string, number> = {};
  for (const code of CODES) {
    active[code] = Math.round(activeOf(engine.aggregate(`US-NY-NYC-${code}`)));
  }
  const worst = CODES.reduce((a, b) => (active[b] > active[a] ? b : a), CODES[0]);
  const dot = shapes.find((shape) => shape.code === worst);

  return (
    <>
      <section className="q-map" data-readout="scope" aria-label={label}>
        {reducedMotion ? null : <div key={day} className="day-sweep" aria-hidden="true" />}
        <svg className="q-map-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <title>New York City borough plate</title>
          {shapes.map((shape) => {
            const patchId = `US-NY-NYC-${shape.code}`;
            const choose = (): void => {
              selectPatch(patchId);
              setLevel(levelForRegion(patchId));
            };
            const name = `${BORO_NAME[shape.code]} patch, ${active[shape.code]} active`;
            return (
              // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
              <path
                key={shape.code}
                className={`q-boro${selected === patchId ? " on" : ""}`}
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
          {shapes.map((shape) => {
            const patchId = `US-NY-NYC-${shape.code}`;
            const pinKey = pinKeys?.get(patchId);
            const count = pinCounts?.get(patchId) ?? (pinKey ? 1 : 0);
            if (count === 0) return null;
            const pinned = pinKey ? events.find((entry) => eventKey(entry) === pinKey) : undefined;
            const name = `${BORO_NAME[shape.code]}, ${count} ${count === 1 ? "pin" : "pins"}`;
            const marks = (
              <>
                <circle
                  className="q-pin-hit"
                  cx={shape.centroid[0]}
                  cy={shape.centroid[1]}
                  r={18}
                />
                <circle
                  className="q-pin-dot"
                  cx={shape.centroid[0]}
                  cy={shape.centroid[1]}
                  r={count > 1 ? 10 : 7}
                />
                <circle
                  className="q-pin-ring"
                  cx={shape.centroid[0]}
                  cy={shape.centroid[1]}
                  r={14}
                />
              </>
            );
            if (!pinKey) {
              return (
                // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not a widget; role="img" names the pin mark
                <g key={`pin-${shape.code}`} className="q-pin" role="img" aria-label={name}>
                  {marks}
                </g>
              );
            }
            return (
              // biome-ignore lint/a11y/useSemanticElements: an SVG pin group cannot be a button element
              <g
                key={`pin-${shape.code}`}
                className="q-pin"
                role="button"
                tabIndex={0}
                aria-label={`${name}, opens ${pinned?.title ?? "newest filed event"}`}
                onClick={() => openDossier(pinKey)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  openDossier(pinKey);
                }}
              >
                {marks}
              </g>
            );
          })}
        </svg>
      </section>
      <p className="q-boros">
        NEW YORK CITY
        {CODES.map((code) => (
          <span key={code}>
            {" · "}
            {code === worst ? (
              <b>
                {code} {active[code]}
              </b>
            ) : (
              <span>
                {code} {active[code]}
              </span>
            )}
          </span>
        ))}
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
              aria-label={`${BORO_NAME[code]} scope, ${active[code]} active`}
              onClick={() => {
                selectPatch(patchId);
                setLevel(levelForRegion(patchId));
              }}
            >
              {code} <b>{active[code]}</b>
            </button>
          );
        })}
      </fieldset>
      <p className="sr-only">
        {PATCH_TREE.nodes.get(`US-NY-NYC-${worst}`)?.name ?? worst} carries the most active cases
        this hour. Borough codes run Manhattan, Brooklyn, Queens, Bronx, Staten Island.
      </p>
    </>
  );
}
