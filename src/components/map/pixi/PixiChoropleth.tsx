import { geoCentroid, geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { Feature, FeatureCollection } from "geojson";
import {
  Application,
  Container,
  type FederatedPointerEvent,
  Graphics,
  Text,
  TextStyle,
} from "pixi.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { geoContext } from "@/components/map/pixi/geo-context";
import type { ProjectedMap } from "@/components/map/projection";
import type { PatchEpi, PatchId, PatchTree } from "@/sim/types";

/**
 * The Pixi map field. It draws the same projected regions the SVG layer draws,
 * with hover, selection and a screen-reader mirror of every region as a real
 * button. It is experimental and opt-in (?renderer=pixi), because WebGL is
 * unavailable in tests and some machines; MapLayers falls back to SVG.
 *
 * At world level it becomes a geoscape: an orthographic globe that turns on
 * its own and can be dragged, the way the XCOM world map invites survey.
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
  /** World level: render and turn an orthographic globe. */
  globe?: boolean;
}

interface Region {
  patchId: PatchId;
  feature: Feature;
  name: string;
  population: number;
}

export function PixiChoropleth(props: PixiChoroplethProps) {
  const { features, viewNodeIds, tree, width, height } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const layerRef = useRef<Container | null>(null);
  const graphicsRef = useRef(new Map<PatchId, Graphics>());
  const gridRef = useRef<Graphics | null>(null);
  const labelsRef = useRef<Container | null>(null);
  const textRef = useRef(new Map<PatchId, Text>());
  const rotationRef = useRef({ lon: 74, lat: -30 });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  /** Where the globe is easing to after a selection, or null for the idle turn. */
  const targetRef = useRef<{ lon: number; lat: number } | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [ready, setReady] = useState(false);

  const regions = useMemo<Region[]>(() => {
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

  const draw = useCallback(() => {
    const app = appRef.current;
    const layer = layerRef.current;
    if (!app || !layer) return;
    const current = propsRef.current;
    const scale = Math.min(app.screen.width / width, app.screen.height / height);
    const originX = (app.screen.width - width * scale) / 2;
    const originY = (app.screen.height - height * scale) / 2;
    layer.scale.set(scale);
    layer.position.set(originX, originY);
    const labels = labelsRef.current;
    if (labels) {
      labels.scale.set(scale);
      labels.position.set(originX, originY);
    }
    const globeProjection = current.globe
      ? geoOrthographic()
          .rotate([rotationRef.current.lon, rotationRef.current.lat])
          .fitSize([width, height], { type: "Sphere" })
      : null;
    const host = hostRef.current;
    if (host) host.dataset.regions = String(regions.length);

    // The sphere's skeleton: a graticule under the regions so the globe reads
    // as a globe at day zero, when every infection fill is near-black.
    if (globeProjection) {
      if (!gridRef.current) {
        gridRef.current = new Graphics();
        layer.addChild(gridRef.current);
      }
      const grid = gridRef.current;
      grid.clear();
      geoPath(
        globeProjection,
        geoContext({
          beginPath: () => {},
          moveTo: (x, y) => grid.moveTo(x, y),
          lineTo: (x, y) => grid.lineTo(x, y),
          closePath: () => grid.closePath(),
          arc: (x, y, radius) => grid.circle(x, y, radius),
        }),
      )(geoGraticule10());
      grid.setStrokeStyle({ width: 0.5, color: 0x6b7378, alpha: 0.45 });
      grid.stroke();
    } else if (gridRef.current) {
      gridRef.current.clear();
    }

    for (const region of regions) {
      let graphics = graphicsRef.current.get(region.patchId);
      if (!graphics) {
        graphics = new Graphics();
        graphics.eventMode = "static";
        graphics.cursor = "pointer";
        graphics.on("pointertap", () => {
          // Turn the selected place to the front: the geoscape answers a click.
          const [lon, lat] = geoCentroid(region.feature);
          targetRef.current = { lon: -lon, lat: -lat };
          propsRef.current.onSelect(region.patchId);
        });
        graphics.on("pointerover", (event: FederatedPointerEvent) => {
          const rect = host?.getBoundingClientRect();
          propsRef.current.onHover?.(region.patchId, {
            clientX: (rect?.left ?? 0) + event.global.x,
            clientY: (rect?.top ?? 0) + event.global.y,
          });
        });
        graphics.on("pointerout", () => propsRef.current.onHover?.(null));
        graphicsRef.current.set(region.patchId, graphics);
        layer.addChild(graphics);
      }
      graphics.clear();
      const surface = {
        moveTo: (x: number, y: number) => graphics?.moveTo(x, y),
        lineTo: (x: number, y: number) => graphics?.lineTo(x, y),
        closePath: () => graphics?.closePath(),
        arc: (x: number, y: number, radius: number) => graphics?.circle(x, y, radius),
      };
      if (globeProjection) geoPath(globeProjection, geoContext(surface))(region.feature);
      else current.projection.contextPath(geoContext(surface))(region.feature);
      const active = region.patchId === current.selected;
      graphics.setFillStyle({
        color: current.fillFor(region.patchId, current.epiFor(region.patchId), region.population),
      });
      graphics.fill();
      graphics.setStrokeStyle({ width: active ? 2 : 0.8, color: active ? 0xffffff : 0x9aa2a8 });
      graphics.stroke();
    }

    // Labels travel with the globe and disappear over its horizon. The SVG
    // label layout can be empty at a level, so fall back to the most populous
    // regions plus whatever is selected: readable, never label soup.
    const ranked = [...regions]
      .sort((a, b) => b.population - a.population)
      .slice(0, 20)
      .map((region) => region.patchId);
    const labelSet = new Set(ranked);
    if (current.selected) labelSet.add(current.selected);
    for (const region of regions) {
      let text = textRef.current.get(region.patchId);
      if (!text) {
        text = new Text({
          text: region.name,
          style: new TextStyle({
            fontFamily: "Share Tech Mono, monospace",
            fontSize: 12,
            fill: 0xc8cfd4,
            letterSpacing: 1,
          }),
        });
        text.anchor.set(0.5);
        textRef.current.set(region.patchId, text);
        labelsRef.current?.addChild(text);
      }
      // Keep type at the 12px floor on screen whatever the viewBox scale.
      text.scale.set(1 / scale);
      if (!globeProjection || (labelSet && !labelSet.has(region.patchId))) {
        text.visible = false;
        continue;
      }
      const [lon, lat] = geoCentroid(region.feature);
      const facing =
        geoDistance([lon, lat], [-rotationRef.current.lon, -rotationRef.current.lat]) <
        Math.PI / 2 - 0.08;
      const point = facing ? globeProjection([lon, lat]) : null;
      text.visible = Boolean(point);
      if (point) text.position.set(point[0], point[1]);
    }
  }, [regions, width, height]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    const app = new Application();
    appRef.current = app;
    app
      .init({
        background: "#000000",
        backgroundAlpha: 0,
        clearBeforeRender: true,
        resizeTo: host,
        antialias: true,
        preference: "webgl",
      })
      .then(() => {
        if (disposed) {
          if (app.renderer) app.destroy(true, { children: true });
          return;
        }
        host.appendChild(app.canvas);
        // The render loop is what drives the idle turn; start it explicitly.
        app.start();
        // Dev-only handle so the rendered field can be inspected from the console.
        if (import.meta.env.DEV) {
          (window as Window & { __pixiMap?: Application }).__pixiMap = app;
        }
        const layer = new Container();
        const labels = new Container();
        app.stage.addChild(layer, labels);
        layerRef.current = layer;
        labelsRef.current = labels;
        // Drag to turn the globe; the stage owns the gesture so regions keep
        // their own click handling.
        app.stage.eventMode = "static";
        app.stage.hitArea = app.screen;
        app.stage.on("pointerdown", (event: FederatedPointerEvent) => {
          dragRef.current = { x: event.global.x, y: event.global.y };
          // A hand on the globe beats an easing target.
          targetRef.current = null;
        });
        app.stage.on("globalpointermove", (event: FederatedPointerEvent) => {
          const drag = dragRef.current;
          if (!drag) return;
          rotationRef.current.lon += (event.global.x - drag.x) * 0.3;
          rotationRef.current.lat = Math.max(
            -60,
            Math.min(60, rotationRef.current.lat - (event.global.y - drag.y) * 0.3),
          );
          dragRef.current = { x: event.global.x, y: event.global.y };
          draw();
        });
        app.stage.on("pointerup", () => {
          dragRef.current = null;
        });
        app.stage.on("pointerupoutside", () => {
          dragRef.current = null;
        });
        // Idle survey turn, or an eased turn to a selected place: mechanical,
        // paused while the player drags. Easing runs faster than the idle turn.
        let frame = 0;
        app.ticker.add(() => {
          frame += 1;
          if (!propsRef.current.globe || dragRef.current) return;
          const target = targetRef.current;
          if (frame % (target ? 2 : 6) !== 0) return;
          if (target) {
            const { lon, lat } = rotationRef.current;
            const dLon = ((target.lon - lon + 540) % 360) - 180;
            const dLat = target.lat - lat;
            if (Math.abs(dLon) < 0.2 && Math.abs(dLat) < 0.2) {
              rotationRef.current = target;
              targetRef.current = null;
            } else {
              rotationRef.current = { lon: lon + dLon * 0.18, lat: lat + dLat * 0.18 };
            }
          } else {
            rotationRef.current.lon += 0.15;
          }
          draw();
        });
        setReady(true);
      })
      .catch((error: unknown) => {
        console.warn("Pixi field unavailable, keeping the SVG map", error);
      });
    return () => {
      disposed = true;
      appRef.current = null;
      layerRef.current = null;
      graphicsRef.current.clear();
      textRef.current.clear();
      // Only destroy a fully initialised app; destroying mid-init throws in
      // Pixi's resize plugin.
      if (app.renderer) app.destroy(true, { children: true });
    };
  }, [draw]);

  useEffect(() => {
    if (!ready) return;
    // Draw reads the latest props through a ref; these names make the redraw
    // triggers explicit (a day step changes the fills, selection the stroke).
    void props.fillFor;
    void props.epiFor;
    void props.selected;
    draw();
  }, [ready, draw, props.fillFor, props.epiFor, props.selected]);

  return (
    <div className="absolute inset-0">
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-hidden="true"
      />
      <ul className="sr-only">
        {regions.map((region) => (
          <li key={region.patchId}>
            <button type="button" onClick={() => props.onSelect(region.patchId)}>
              {region.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
