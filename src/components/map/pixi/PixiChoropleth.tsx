import type { Feature, FeatureCollection } from "geojson";
import { Application, Container, type FederatedPointerEvent, Graphics } from "pixi.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoContext } from "@/components/map/pixi/geo-context";
import type { ProjectedMap } from "@/components/map/projection";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

/**
 * The Pixi map field. It draws the same projected regions the SVG layer draws,
 * with hover, selection and a screen-reader mirror of every region as a real
 * button. It is experimental and opt-in (?renderer=pixi), because WebGL is
 * unavailable in tests and some machines; MapLayers falls back to SVG.
 */
export interface PixiChoroplethProps {
  features: FeatureCollection;
  viewNodeIds: PatchId[];
  tree: PatchTree;
  epiFor: (id: PatchId) => PatchEpi;
  projection: ProjectedMap;
  fillFor: (id: PatchId, state: PatchEpi, population: number) => string;
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  onHover?: (id: PatchId | null, point?: { clientX: number; clientY: number }) => void;
  width: number;
  height: number;
}

export function PixiChoropleth({
  features,
  viewNodeIds,
  tree,
  epiFor,
  projection,
  fillFor,
  selected,
  onSelect,
  onHover,
  width,
  height,
}: PixiChoroplethProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const layerRef = useRef<Container | null>(null);
  const [ready, setReady] = useState(false);

  const regions = useMemo(() => {
    const byGeoKey = new Map<string, PatchId>();
    for (const id of viewNodeIds) {
      const geoKey = tree.nodes.get(id)?.geoKey;
      if (geoKey) byGeoKey.set(geoKey, id);
    }
    return features.features.flatMap((feature: Feature) => {
      const geoKey = feature.id === undefined || feature.id === null ? "" : String(feature.id);
      const patchId = byGeoKey.get(geoKey);
      if (!patchId) return [];
      const node = tree.nodes.get(patchId);
      return [{ patchId, feature, name: node?.name ?? patchId, population: node?.population ?? 0 }];
    });
  }, [features, tree, viewNodeIds]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    const app = new Application();
    appRef.current = app;
    app
      .init({ backgroundAlpha: 0, resizeTo: host, antialias: true, preference: "webgl" })
      .then(() => {
        if (disposed) {
          // StrictMode double-mount: the first app may resolve after cleanup.
          if (app.renderer) app.destroy(true, { children: true });
          return;
        }
        host.appendChild(app.canvas);
        const layer = new Container();
        app.stage.addChild(layer);
        layerRef.current = layer;
        setReady(true);
      })
      .catch((error: unknown) => {
        console.warn("Pixi field unavailable, keeping the SVG map", error);
      });
    return () => {
      disposed = true;
      appRef.current = null;
      layerRef.current = null;
      // Only destroy a fully initialised app; destroying mid-init throws in
      // Pixi's resize plugin.
      if (app.renderer) app.destroy(true, { children: true });
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    const layer = layerRef.current;
    if (!ready || !app || !layer) return;
    for (const child of layer.removeChildren()) child.destroy();
    const scale = Math.min(app.screen.width / width, app.screen.height / height);
    layer.scale.set(scale);
    layer.position.set(
      (app.screen.width - width * scale) / 2,
      (app.screen.height - height * scale) / 2,
    );
    const host = hostRef.current;

    for (const region of regions) {
      const graphics = new Graphics();
      graphics.eventMode = "static";
      graphics.cursor = "pointer";
      projection.contextPath(
        geoContext({
          beginPath: () => {},
          moveTo: (x, y) => graphics.moveTo(x, y),
          lineTo: (x, y) => graphics.lineTo(x, y),
          closePath: () => graphics.closePath(),
          arc: (x, y, radius) => graphics.circle(x, y, radius),
        }),
      )(region.feature);
      const active = region.patchId === selected;
      graphics.setFillStyle({
        color: fillFor(region.patchId, epiFor(region.patchId), region.population),
      });
      graphics.fill();
      graphics.setStrokeStyle({ width: active ? 2 : 0.6, color: active ? 0xffffff : 0x8a9298 });
      graphics.stroke();
      graphics.on("pointertap", () => onSelect(region.patchId));
      if (onHover) {
        const report = (event: FederatedPointerEvent) => {
          const rect = host?.getBoundingClientRect();
          onHover(region.patchId, {
            clientX: (rect?.left ?? 0) + event.global.x,
            clientY: (rect?.top ?? 0) + event.global.y,
          });
        };
        graphics.on("pointerover", report);
        graphics.on("pointermove", report);
        graphics.on("pointerout", () => onHover(null));
      }
      layer.addChild(graphics);
    }
  }, [ready, regions, projection, fillFor, epiFor, selected, onSelect, onHover, width, height]);

  return (
    <div className="absolute inset-0">
      <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />
      <ul className="sr-only">
        {regions.map((region) => (
          <li key={region.patchId}>
            <button type="button" onClick={() => onSelect(region.patchId)}>
              {region.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
