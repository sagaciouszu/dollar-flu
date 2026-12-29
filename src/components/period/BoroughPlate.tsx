import { geoMercator, geoPath } from "d3-geo";
import { Fragment, useMemo, useState } from "react";
import { MapInstrument } from "@/components/shd/kit";
import { nycBoroughFeatures } from "@/data/geo";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { activeOf } from "@/sim/aggregate";
import {
  DISPATCH_TOKEN_KINDS,
  DISPATCH_TOKEN_LABELS,
  previewTokenPlacement,
  type DispatchTokenKind,
  type DispatchTokenPlacement,
} from "@/sim/civilian-impact";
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
  share: { word: "ACTIVE SHARE" },
  orders: { word: "ORDERS" },
} as const;
type LensId = keyof typeof LENSES;
const LENS_IDS = Object.keys(LENSES) as LensId[];

/** What the plate marks on top of the shading; layers can be switched off. */
const LAYERS = [
  { id: "pins", label: "FILED PINS" },
  { id: "promises", label: "PROMISES" },
  { id: "zone", label: "DARK ZONE" },
  { id: "tokens", label: "DISPATCH" },
] as const;
type LayerId = (typeof LAYERS)[number]["id"];

const formatLens = (lens: LensId, value: number): string =>
  lens === "share" ? `${value.toFixed(1)}%` : String(value);

type LegendMark = "borough" | "selected" | "pin" | "promise" | "zone" | "ramp" | "token";

/**
 * The legend catalogue: one row per mark the plate can draw, base to
 * situation. A mark with no row is deleted from the plate; a row with no mark
 * is deleted from here.
 */
/** One letter per token kind, printed inside the map mark. */
const TOKEN_CODE: Record<DispatchTokenKind, string> = {
  checkpoint: "C",
  supplyDepot: "S",
  awareness: "A",
  financialRelief: "F",
};
const LEGEND_ROWS: ReadonlyArray<{ group: string; mark: LegendMark; name: string }> = [
  { group: "SCOPE", mark: "borough", name: "Borough hairline" },
  { group: "SCOPE", mark: "selected", name: "Selected patch" },
  { group: "EVENTS", mark: "pin", name: "Filed pin" },
  { group: "ORDERS", mark: "promise", name: "Promised return" },
  { group: "ORDERS", mark: "token", name: "Dispatch token" },
  { group: "ZONE", mark: "zone", name: "Dark Zone cordon" },
  { group: "READING", mark: "ramp", name: "Lens ramp 0-100%" },
];

function LegendGlyph({ mark }: { mark: LegendMark }) {
  return (
    <svg className="q-legend-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {mark === "borough" || mark === "selected" ? (
        <path className={`q-boro${mark === "selected" ? " on" : ""}`} d="M3 7h18v10H3z" />
      ) : mark === "pin" ? (
        <circle className="q-pin-dot" cx="12" cy="12" r="6" />
      ) : mark === "promise" ? (
        <path className="q-promise-ring" d="M12 4 L20 12 L12 20 L4 12 Z" />
      ) : mark === "zone" ? (
        <path className="q-zone" d="M3 7h18v10H3z" />
      ) : mark === "token" ? (
        <circle className="q-token-dot" cx="12" cy="12" r="6" />
      ) : (
        <path className="q-boro" data-load="2" d="M3 7h18v10H3z" />
      )}
    </svg>
  );
}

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
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const darkZone = useDarkZone();
  const [lens, setLens] = useState<LensId>("cases");
  const [layers, setLayers] = useState<ReadonlySet<LayerId>>(
    new Set<LayerId>(["pins", "zone", "tokens"]),
  );
  const toggleLayer = (layer: LayerId) =>
    setLayers((current) => {
      const next = new Set(current);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });

  // --- Dispatch tokens -----------------------------------------------------
  // The placements live on the engine's run config (which the sandbox store
  // owns), so they persist with the run; this component mirrors the list so
  // re-renders pick up changes.
  const [tokenKind, setTokenKind] = useState<DispatchTokenKind | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [tokenState, setTokenState] = useState<readonly DispatchTokenPlacement[]>(
    () => engine.configRef.dispatchTokens ?? [],
  );
  const [seenEngine, setSeenEngine] = useState(engine);
  if (engine !== seenEngine) {
    // A new run swapped the engine: re-read its books.
    setSeenEngine(engine);
    setTokenState(engine.configRef.dispatchTokens ?? []);
  }
  const tokens = tokenState;
  const commitTokens = (next: readonly DispatchTokenPlacement[]): void => {
    setTokenState(next);
    engine.setDispatchTokens(next);
  };
  const placeToken = (boro: string): void => {
    if (!tokenKind) return;
    const shape = shapes.find((entry) => entry.code === boro);
    const [cx, cy] = shape?.centroid ?? [0, 0];
    const token: DispatchTokenPlacement = {
      id: `${tokenKind}-${boro}-${day}-${tokens.length}`,
      kind: tokenKind,
      boro,
      placedDay: day,
      x: cx,
      y: cy,
    };
    commitTokens([...tokens, token]);
    setAnnouncement(
      `${DISPATCH_TOKEN_LABELS[tokenKind]} placed on ${BORO_NAME[boro] ?? boro}.`,
    );
    setTokenKind(null);
  };
  const removeToken = (id: string): void => {
    const token = tokens.find((entry) => entry.id === id);
    commitTokens(tokens.filter((entry) => entry.id !== id));
    if (token) {
      setAnnouncement(
        `${DISPATCH_TOKEN_LABELS[token.kind]} removed from ${BORO_NAME[token.boro] ?? token.boro}.`,
      );
    }
  };
  const shiftTokenBoro = (token: DispatchTokenPlacement, step: number): void => {
    const index = CODES.indexOf(token.boro as (typeof CODES)[number]);
    const next = CODES[(index + step + CODES.length) % CODES.length];
    moveToken(token.id, next);
    setAnnouncement(`${DISPATCH_TOKEN_LABELS[token.kind]} moved to ${BORO_NAME[next]}.`);
  };
  const moveToken = (id: string, boro: string): void => {
    commitTokens(tokens.map((entry) => (entry.id === id ? { ...entry, boro } : entry)));
  };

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
  const handled = new Set(resolutions.map((entry) => entry.eventId));
  const orders: Record<string, number> = {};
  for (const code of CODES) orders[code] = 0;
  for (const event of events) {
    const code = event.patch?.slice("US-NY-NYC-".length) ?? "";
    if (!(code in orders)) continue;
    if ((event.actions?.length ?? 0) === 0 || handled.has(event.id)) continue;
    orders[code] += 1;
  }
  // Active share: each borough's active cases per head - the one lens with
  // real per-borough variance that the instrument wall does not already
  // print (centralized 26 Dec, replacing the flat trust lens).
  const share: Record<string, number> = {};
  for (const code of CODES) {
    const population = PATCH_TREE.nodes.get(`US-NY-NYC-${code}`)?.population ?? 0;
    share[code] = population > 0 ? (active[code] / population) * 100 : 0;
  }
  const values: Record<string, number> =
    lens === "cases" ? active : lens === "share" ? share : orders;
  const word = LENSES[lens].word;
  const max = Math.max(...CODES.map((code) => values[code] ?? 0));
  const shareOf = (code: string) => (max === 0 ? 0 : (values[code] ?? 0) / max);
  const bandOf = (code: string) => {
    const share = shareOf(code);
    return share === 0 ? 0 : share <= 0.34 ? 1 : share <= 0.67 ? 2 : 3;
  };
  const worst = CODES.reduce((a, b) => ((values[b] ?? 0) > (values[a] ?? 0) ? b : a), CODES[0]);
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
            const choose = (): void => {
              if (tokenKind) placeToken(shape.code);
              selectPatch(patchId);
              setLevel(levelForRegion(patchId));
            };
            const pinKey = pinKeys?.get(patchId);
            const pinned = pinKey ? events.find((entry) => eventKey(entry) === pinKey) : undefined;
            const name = `${BORO_NAME[shape.code]} patch, ${word.toLowerCase()} ${formatLens(
              lens,
              values[shape.code] ?? 0,
            )}${pinKey ? `, opens ${pinned?.title ?? "newest filed event"}` : ""}`;
            return (
              // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
              <path
                key={shape.code}
                className={`q-boro${selected === patchId ? " on" : ""}`}
                data-mark="borough"
                data-selected={selected === patchId ? "true" : undefined}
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
          {/* No worst dot: the ramp shade and the bolded readout code already
              name the worst borough; a floating circle carried no mechanic. */}
          {layers.has("pins") &&
            shapes.map((shape) => {
              const patchId = `US-NY-NYC-${shape.code}`;
              const pinKey = pinKeys?.get(patchId);
              const count = pinCounts?.get(patchId) ?? (pinKey ? 1 : 0);
              if (count === 0) return null;
              const pinned = pinKey
                ? events.find((entry) => eventKey(entry) === pinKey)
                : undefined;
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
                </>
              );
              if (!pinKey) {
                return (
                  // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not a widget; role="img" names the pin mark
                  <g
                    key={`pin-${shape.code}`}
                    className="q-pin"
                    data-mark="pin"
                    role="img"
                    aria-label={name}
                  >
                    {marks}
                  </g>
                );
              }
              return (
                // biome-ignore lint/a11y/useSemanticElements: an SVG pin group cannot be a button element
                <g
                  key={`pin-${shape.code}`}
                  className="q-pin"
                  data-mark="pin"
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
          {layers.has("promises") &&
            shapes.map((shape) => {
              const count = promises.get(`US-NY-NYC-${shape.code}`) ?? 0;
              if (count === 0) return null;
              const r = count > 1 ? 13 : 10;
              const [cx, cy] = shape.centroid;
              return (
                // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not a widget; role="img" names the promise mark
                <g
                  key={`promise-${shape.code}`}
                  data-mark="promise"
                  role="img"
                  aria-label={`${BORO_NAME[shape.code]}, ${count} ${
                    count === 1 ? "promise" : "promises"
                  }`}
                >
                  <path
                    className="q-promise-ring"
                    d={`M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z`}
                  />
                </g>
              );
            })}
          {layers.has("zone") && darkZone && zoneShape && (
            // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: an SVG group is not a widget; role="img" names the cordon mark
            <g
              role="img"
              data-mark="zone"
              aria-label={`Dark Zone cordon, Manhattan. Gate ${darkZone.gateWord}.`}
            >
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
            </g>
          )}
          {layers.has("tokens") &&
            tokens.map((token) => {
              const shape = shapes.find((entry) => entry.code === token.boro);
              if (!shape) return null;
              const [cx, cy] = shape.centroid;
              return (
                // biome-ignore lint/a11y/useSemanticElements: an SVG token group cannot be a button element
                <g
                  key={token.id}
                  className="q-token"
                  data-mark="token"
                  data-kind={token.kind}
                  role="button"
                  tabIndex={0}
                  aria-label={`${DISPATCH_TOKEN_LABELS[token.kind]} on ${BORO_NAME[token.boro] ?? token.boro}, placed day ${token.placedDay}. Arrow keys move it between boroughs, Enter removes it.`}
                  onClick={() => removeToken(token.id)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                      event.preventDefault();
                      shiftTokenBoro(token, 1);
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                      event.preventDefault();
                      shiftTokenBoro(token, -1);
                    } else if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      removeToken(token.id);
                    }
                  }}
                >
                  <circle className="q-token-dot" cx={cx} cy={cy} r={9} />
                  <text
                    className="q-token-code"
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    style={{ pointerEvents: "none" }}
                  >
                    {TOKEN_CODE[token.kind]}
                  </text>
                </g>
              );
            })}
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
      <fieldset className="q-lens-row">
        <legend className="q-lens-word">DISPATCH</legend>
        {DISPATCH_TOKEN_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className="q-lens"
            aria-pressed={tokenKind === kind}
            onClick={() => setTokenKind(tokenKind === kind ? null : kind)}
          >
            {DISPATCH_TOKEN_LABELS[kind].toUpperCase()}
          </button>
        ))}
      </fieldset>
      {tokenKind && (
        <p className="q-boros" role="note">
          {previewTokenPlacement(tokenKind, tokens, day).effect} · PICK A BOROUGH TO PLACE
        </p>
      )}
      <MapInstrument
        title="LEGEND"
        summary={`${LEGEND_ROWS.length} ENCODINGS`}
        className="q-map-legend"
      >
        {LEGEND_ROWS.map((row, index) => (
          <Fragment key={row.mark}>
            {index === 0 || LEGEND_ROWS[index - 1].group !== row.group ? (
              <span className="hud-meta-sub q-legend-group">{row.group}</span>
            ) : null}
            <span className="q-legend-row" data-mark={row.mark}>
              <LegendGlyph mark={row.mark} />
              {row.name}
            </span>
          </Fragment>
        ))}
      </MapInstrument>
      <p className="q-boros">
        {word} · NEW YORK CITY
        {CODES.map((code) => (
          <span key={code}>
            {" · "}
            {code === worst ? (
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
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <p className="sr-only">
        {`${PATCH_TREE.nodes.get(`US-NY-NYC-${worst}`)?.name ?? worst} carries the most ${word.toLowerCase()} this hour.`}{" "}
        Borough codes run Manhattan, Brooklyn, Queens, Bronx, Staten Island.
      </p>
    </>
  );
}
