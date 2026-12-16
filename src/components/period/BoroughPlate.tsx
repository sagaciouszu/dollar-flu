import { geoMercator, geoPath } from "d3-geo";
import { useMemo } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { nycBoroughFeatures } from "@/data/geo";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { patchCode } from "./periodChrome";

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

interface Pin {
  id: string;
  code: string;
  x: number;
  y: number;
  kind: "open" | "queue" | "return";
}

/**
 * The borough plate: the five NYC patches drawn from the real borough
 * geometry, with one pin per open, queued or returning signal. Selecting a
 * borough selects its patch and raises the level, as the map always did.
 */
export function BoroughPlate() {
  const selected = useSandbox((s) => s.selectedPatch);
  const day = useSandbox((s) => s.day);
  const reducedMotion = useReducedMotion();
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const slips = useSlips();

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

  const openPatch = dossierEvent
    ? events.find((entry) => eventKey(entry) === dossierEvent)?.patch
    : undefined;

  const pins: Pin[] = [];
  for (const shape of shapes) {
    const patchId = `US-NY-NYC-${shape.code}`;
    const queued = slips.filter(
      (slip) =>
        slip.event.patch === patchId &&
        (slip.disposition === "UNREAD" || slip.disposition === "ESCALATED"),
    ).length;
    const open = openPatch === patchId;
    const stack = (kind: Pin["kind"], index: number): Pin => ({
      id: `${shape.code}-${kind}-${index}`,
      code: shape.code,
      x: shape.centroid[0] + ((index % 3) - 1) * 26,
      y: shape.centroid[1] + Math.floor(index / 3) * 24,
      kind,
    });
    if (open) pins.push(stack("open", 0));
    for (let i = 0; i < Math.min(queued, 5); i += 1) pins.push(stack("queue", i + (open ? 1 : 0)));
  }

  const focus = selected ?? openPatch ?? null;
  const focusCode = focus ? patchCode(focus) : null;
  const focusName = (focus ? PATCH_TREE.nodes.get(focus)?.name : undefined) ?? "New York City";
  const onFile = slips.filter(
    (slip) => slip.disposition !== "ISSUED" && slip.disposition !== "READ",
  ).length;

  return (
    <section className="op-ctx-sec mapsec" data-readout="scope">
      <div className="op-col-head">
        <h2>Borough plate</h2>
        <span className="op-ctx-note">NYC · 5 PATCHES</span>
      </div>
      <div className="op-mapwrap">
        {reducedMotion ? null : <div key={day} className="day-sweep" aria-hidden="true" />}
        <svg className="op-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <title>New York City borough plate with open and queued signals</title>
          {shapes.map((shape) => {
            const patchId = `US-NY-NYC-${shape.code}`;
            const choose = (): void => {
              selectPatch(patchId);
              setLevel(levelForRegion(patchId));
            };
            return (
              // biome-ignore lint/a11y/useSemanticElements: an SVG borough path cannot be a button
              <path
                key={shape.code}
                className={`op-boro ${focus === patchId ? "on" : ""}`}
                d={shape.d}
                role="button"
                tabIndex={0}
                aria-label={`${BORO_NAME[shape.code]} patch`}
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
          {shapes.map((shape) => (
            <text
              key={`label-${shape.code}`}
              className="op-boro-label"
              x={shape.centroid[0]}
              y={shape.centroid[1] + 40}
              textAnchor="middle"
            >
              {shape.code}
            </text>
          ))}
          <g>
            {pins.map((pin) =>
              pin.kind === "open" ? (
                <g key={pin.id} transform={`translate(${pin.x},${pin.y})`}>
                  <circle className="op-marker-ring" r="22" />
                  <path className="op-marker-hex" d="M0,-14 L12,-7 L12,7 L0,14 L-12,7 L-12,-7 Z" />
                  <circle className="op-marker-core" r="4" />
                </g>
              ) : (
                <g key={pin.id} transform={`translate(${pin.x},${pin.y})`}>
                  <path className="op-qmark" d="M0,-9 L9,0 L0,9 L-9,0 Z" />
                </g>
              ),
            )}
          </g>
        </svg>
      </div>
      <div className="op-map-cap">
        <b>
          {focusName.toUpperCase()}
          {focus ? ` · ${focus}` : " · 5 PATCHES"}
        </b>{" "}
        · {onFile} signals on file
      </div>
      <div className="op-boro-line" aria-hidden="true">
        {CODES.map((code, index) => {
          const on = focusCode === code;
          const has = slips.some((slip) => slip.event.patch === `US-NY-NYC-${code}`);
          return (
            <span key={code} style={{ display: "contents" }}>
              {index > 0 && <span className="seg" />}
              <span className={`st ${on ? "on" : ""} ${has && !on ? "q" : ""}`}>
                <i className="dot" />
                <b>{code}</b>
              </span>
            </span>
          );
        })}
      </div>
      <div className="op-legend">
        <span className="on">● OPEN</span>
        <span>◇ QUEUE</span>
        <span>▲ ESCALATION</span>
        <span>◌ RETURN</span>
      </div>
    </section>
  );
}
