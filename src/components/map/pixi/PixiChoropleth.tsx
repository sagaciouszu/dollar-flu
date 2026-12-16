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
import {
  commandsBounds,
  type PathBounds,
  type PathCommand,
  pathToCommands,
  simplifyCommands,
} from "@/components/map/path";
import { geoContext } from "@/components/map/pixi/geo-context";
import { drawPixiBasemap } from "@/components/map/pixi/pixi-basemap";
import { drawPixiEvent, eventFrame } from "@/components/map/pixi/pixi-event";
import { PixiLabels } from "@/components/map/pixi/pixi-labels";
import { drawPixiMarkers } from "@/components/map/pixi/pixi-markers";
import { drawPixiOverlays } from "@/components/map/pixi/pixi-overlays";
import {
  cacheResolution,
  drawableScale,
  pruneStale,
  zoomBucket,
} from "@/components/map/pixi/pixi-registry";
import type { ProjectedMap } from "@/components/map/projection";
import type { MapData } from "@/components/map/useMapData";
import { globeTurn } from "@/lib/motion";
import { pixiDebug } from "@/lib/pixi-debug";
import { visibleFrame, type ZoomView } from "@/lib/zoom";
import type { CashPressure } from "@/sim/money";
import type { Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

/**
 * The Pixi map field, the map's only renderer. It draws the projected regions
 * with hover, selection and a screen-reader mirror of every region as a real
 * button. MapLayers shows a notice instead when this terminal has no WebGL.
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
  /** Critical regions are ringed as well as filled: never colour alone. */
  criticalFor?: (id: PatchId, state: PatchEpi, population: number) => boolean;
  selected: PatchId | null;
  /** The region the index strip points at: a brighter hairline, not a selection. */
  highlighted?: PatchId | null;
  onSelect: (id: PatchId) => void;
  onMilestoneSelect?: (id: string) => void;
  /** Milestone that just arrived: its pin carries one pulse ring. */
  pulseMilestone?: string | null;
  onHover?: (id: PatchId | null, point?: { clientX: number; clientY: number }) => void;
  width: number;
  height: number;
  /** World level: render and turn an orthographic globe. */
  globe?: boolean;
  /** The full map data, for the context, marker and label layers. */
  mapData?: MapData;
  level?: Level;
  /** Shared map zoom (buttons, drag); the canvas applies the same transform as the SVG. */
  view?: ZoomView;
  onPanBy?: (dx: number, dy: number) => void;
  onZoomBy?: (factor: number) => void;
  cash?: CashPressure;
}

interface Region {
  patchId: PatchId;
  feature: Feature;
  name: string;
  population: number;
}

/** Replays a parsed projected path into a Pixi graphics. */
/** From this zoom the frame shows a fraction of a level, so fills are culled. */
const CULL_ZOOM = 3;

function traceCommands(graphics: Graphics, commands: PathCommand[]): void {
  for (const command of commands) {
    if (command.type === "M") graphics.moveTo(command.x ?? 0, command.y ?? 0);
    else if (command.type === "L") graphics.lineTo(command.x ?? 0, command.y ?? 0);
    else graphics.closePath();
  }
}

export function PixiChoropleth(props: PixiChoroplethProps) {
  const { features, viewNodeIds, tree, width, height } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const layerRef = useRef<Container | null>(null);
  const graphicsRef = useRef(new Map<PatchId, Graphics>());
  /** Projected-then-simplified region paths, rebuilt only when the level's shapes change. */
  const regionPathsRef = useRef<{
    level: number;
    regions: Region[];
    paths: Map<PatchId, PathCommand[]>;
    bounds: Map<PatchId, PathBounds>;
  } | null>(null);
  const gridRef = useRef<Graphics | null>(null);
  const basemapRef = useRef<Container | null>(null);
  /** What the cached basemap was baked for: level, zoom bucket and frame size. */
  const basemapKeyRef = useRef<string | null>(null);
  /** Static region outlines, cached apart from the per-day fills. */
  const outlineRef = useRef<Graphics | null>(null);
  const outlineKeyRef = useRef<string | null>(null);
  /** Selection and hover rings, redrawn on top of the cached outline. */
  const selectionRef = useRef<Graphics | null>(null);
  const markersRef = useRef<Container | null>(null);
  const overlaysRef = useRef<Container | null>(null);
  /** The open event's arc and scan ring: its own layer so it can fade after resolve. */
  const eventRef = useRef<Container | null>(null);
  const eventRingRef = useRef<Graphics | null>(null);
  const eventActiveRef = useRef(false);
  const eventKeyRef = useRef<string | null>(null);
  const eventAlphaRef = useRef(0);
  const eventPhaseRef = useRef(0);
  /** Clusters opened by tap; a zoom change is a fresh read of the same pins. */
  const expandedClustersRef = useRef<Set<string>>(new Set());
  const lastZoomRef = useRef<number | null>(null);
  const lastLevelRef = useRef<number | null>(null);
  const labelsRef = useRef<Container | null>(null);
  const textRef = useRef(new Map<PatchId, Text>());
  const rotationRef = useRef({ lon: 74, lat: -30 });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  /** A flat-map pan is in flight: redraw only transforms until it is released. */
  const panOnlyRef = useRef(false);
  /** Where the globe is easing to after a selection, or null for the idle turn. */
  const targetRef = useRef<{ lon: number; lat: number } | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [ready, setReady] = useState(false);
  /** The WebGL context was lost (usually another app took it): stop drawing. */
  const lostRef = useRef(false);
  /** A drag that ends over a region must not also select it. */
  const suppressTapRef = useRef(false);
  const drawCountRef = useRef(0);
  const drawRef = useRef<(rotationOnly?: boolean) => void>(() => {});
  /** Pulse rings of the newest arrival, animated by the ticker between draws. */
  const pulseRef = useRef<Container[]>([]);
  /** Arrivals whose one-shot pulse has already played: a redraw must not replay it. */
  const playedPulsesRef = useRef<Set<string>>(new Set());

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

  const draw = useCallback(
    (rotationOnly = false) => {
      const app = appRef.current;
      const layer = layerRef.current;
      // A pan in flight moves transforms only: geometry is rebuilt on release.
      const transformOnly = rotationOnly || panOnlyRef.current;
      const startedAt = import.meta.env.DEV ? performance.now() : 0;
      if (!app || !layer || !app.renderer || lostRef.current) return;
      if (import.meta.env.DEV) {
        drawCountRef.current += 1;
        const w = window as Window & {
          __pixiDraws?: number;
          __pixiRotationDraws?: number;
          __pixiTransformDraws?: number;
        };
        w.__pixiDraws = (w.__pixiDraws ?? 0) + 1;
        if (rotationOnly) w.__pixiRotationDraws = (w.__pixiRotationDraws ?? 0) + 1;
        if (transformOnly) w.__pixiTransformDraws = (w.__pixiTransformDraws ?? 0) + 1;
        if (drawCountRef.current % 120 === 0) {
          pixiDebug("draw", {
            n: drawCountRef.current,
            screen: [app.screen.width, app.screen.height],
          });
        }
      }
      const current = propsRef.current;
      // A zoom or level change re-reads the pins: tapped-open clusters fold
      // back, and the distance rule takes over from there.
      const zoom = current.view?.k ?? 1;
      const level = current.level ?? 2;
      if (!transformOnly && (lastZoomRef.current !== zoom || lastLevelRef.current !== level)) {
        expandedClustersRef.current = new Set();
        lastZoomRef.current = zoom;
        lastLevelRef.current = level;
      }
      // A level change swaps the region set: the old level's shapes and labels
      // must leave with it, or two maps draw on top of each other.
      const live = new Set(regions.map((region) => region.patchId));
      if (!transformOnly) {
        pruneStale(graphicsRef.current, live);
        pruneStale(textRef.current, live);
      }
      const fitScale = Math.min(app.screen.width / width, app.screen.height / height);
      const fitX = (app.screen.width - width * fitScale) / 2;
      const fitY = (app.screen.height - height * fitScale) / 2;
      // The shared zoom view maps viewBox p to k(p - centre) + centre + offset.
      // Compose it with the fit transform once, then hand it to every layer.
      const zoomView = current.view ?? { k: 1, x: 0, y: 0 };
      const scale = drawableScale(fitScale * zoomView.k);
      if (scale === 0) return;
      const originX = fitX + fitScale * ((1 - zoomView.k) * (width / 2) + zoomView.x);
      const originY = fitY + fitScale * ((1 - zoomView.k) * (height / 2) + zoomView.y);
      const globeProjection = current.globe
        ? geoOrthographic()
            .rotate([rotationRef.current.lon, rotationRef.current.lat])
            .fitSize([width, height], { type: "Sphere" })
        : null;
      // Flat levels draw from paths projected once and simplified at a pixel
      // tolerance: Douglas-Peucker at 0.35 px for world and US, untouched for
      // the five borough rings.
      let regionPaths: Map<PatchId, PathCommand[]> | null = null;
      let regionBounds: Map<PatchId, PathBounds> | null = null;
      if (!globeProjection) {
        const cached = regionPathsRef.current;
        if (cached && cached.level === level && cached.regions === regions) {
          regionPaths = cached.paths;
          regionBounds = cached.bounds;
        } else {
          const epsilon = level === 2 ? 0 : 0.35;
          const paths = new Map<PatchId, PathCommand[]>();
          const bounds = new Map<PatchId, PathBounds>();
          for (const region of regions) {
            const commands = pathToCommands(current.projection.path(region.feature));
            const kept = epsilon > 0 ? simplifyCommands(commands, epsilon) : commands;
            paths.set(region.patchId, kept);
            const box = commandsBounds(kept);
            if (box) bounds.set(region.patchId, box);
          }
          regionPathsRef.current = { level, regions, paths, bounds };
          regionPaths = paths;
          regionBounds = bounds;
        }
      }
      if (!transformOnly) {
        layer.scale.set(scale);
        layer.position.set(originX, originY);
        const labels = labelsRef.current;
        if (labels) {
          labels.scale.set(scale);
          labels.position.set(originX, originY);
        }
        for (const extra of [
          basemapRef.current,
          markersRef.current,
          overlaysRef.current,
          eventRef.current,
        ]) {
          if (!extra) continue;
          extra.scale.set(scale);
          extra.position.set(originX, originY);
        }
      }
      // Context and markers are built on the flat projection; the globe has its
      // own rotating geometry, so they wait until the sphere settles flat.
      const mapData = current.mapData;
      if (!transformOnly && basemapRef.current) {
        const basemap = basemapRef.current;
        if (mapData && !globeProjection) {
          const bucket = zoomBucket(zoomView.k);
          const key = `${level}:${bucket}:${app.screen.width}x${app.screen.height}`;
          if (basemapKeyRef.current !== key) {
            basemapKeyRef.current = key;
            drawPixiBasemap({ container: basemap, data: mapData, scale });
            // Bake the static coast and water into one texture at the scale it
            // is shown at; a bucket change re-bakes, so it stays sharp. The
            // resolution is capped by a GPU-byte budget, not a fixed factor.
            const baked = basemap.getLocalBounds();
            basemap.cacheAsTexture({
              resolution: cacheResolution(
                bucket,
                fitScale,
                baked.width,
                baked.height,
                app.renderer.resolution,
              ),
              antialias: true,
            });
          }
        } else if (basemapKeyRef.current !== null) {
          basemapKeyRef.current = null;
          basemap.cacheAsTexture(false);
          basemap.removeChildren().forEach((child) => {
            child.destroy();
          });
        }
      }
      if (!transformOnly && markersRef.current) {
        if (mapData && !globeProjection) {
          drawPixiMarkers({
            container: markersRef.current,
            data: mapData,
            level: current.level ?? 2,
            scale,
            zoom: current.view?.k ?? 1,
            pixelRatio: app.renderer.resolution,
            selected: current.selected,
            onSelect: current.onSelect,
            onMilestoneSelect: current.onMilestoneSelect,
            pulseMilestone:
              current.pulseMilestone && !playedPulsesRef.current.has(current.pulseMilestone)
                ? current.pulseMilestone
                : null,
            cash: current.cash,
            expandedClusters: expandedClustersRef.current,
            onClusterTap: (id) => {
              const next = new Set(expandedClustersRef.current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              expandedClustersRef.current = next;
              drawRef.current();
            },
          });
          pulseRef.current = markersRef.current.getChildrenByLabel("arrival-pulse", true);
        } else {
          markersRef.current.removeChildren().forEach((child) => {
            child.destroy();
          });
          pulseRef.current = [];
        }
      }
      if (!transformOnly && overlaysRef.current) {
        overlaysRef.current.removeChildren().forEach((child) => {
          child.destroy();
        });
        if (mapData && !globeProjection) {
          drawPixiOverlays({
            container: overlaysRef.current,
            data: mapData,
            level: current.level ?? 2,
            scale,
            selected: current.selected,
            tree: propsRef.current.tree,
          });
        }
      }
      // The event mark is rebuilt only when the open event changes; between
      // draws the ticker owns its pulse and its fade after resolve.
      const eventLayer = transformOnly ? null : eventRef.current;
      if (eventLayer) {
        const arc = mapData?.eventArc ?? null;
        const key = arc ? `${arc.from[0]},${arc.from[1]}>${arc.to[0]},${arc.to[1]}` : null;
        if (key !== eventKeyRef.current) {
          eventKeyRef.current = key;
          eventRingRef.current = arc ? drawPixiEvent({ container: eventLayer, arc, scale }) : null;
          eventActiveRef.current = arc !== null;
        }
      }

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

      // At high zoom most of a level is outside the frame: skip the fills that
      // cannot be seen instead of retracing them on every draw. The margin
      // covers strokes and glyphs near the edge.
      const shown =
        !globeProjection && zoomView.k >= CULL_ZOOM
          ? visibleFrame(zoomView, [width, height], 24)
          : null;

      for (const region of regions) {
        let graphics = graphicsRef.current.get(region.patchId);
        const box = regionBounds?.get(region.patchId);
        const onScreen =
          !shown ||
          !box ||
          (box.minX <= shown.maxX &&
            box.maxX >= shown.minX &&
            box.minY <= shown.maxY &&
            box.maxY >= shown.minY);
        if (!onScreen) {
          if (graphics) graphics.visible = false;
          continue;
        }
        if (!graphics) {
          graphics = new Graphics();
          graphics.eventMode = "static";
          graphics.cursor = "pointer";
          graphics.on("pointertap", () => {
            if (suppressTapRef.current) return;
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
        graphics.visible = true;
        graphics.clear();
        if (globeProjection) {
          const surface = {
            moveTo: (x: number, y: number) => graphics?.moveTo(x, y),
            lineTo: (x: number, y: number) => graphics?.lineTo(x, y),
            closePath: () => graphics?.closePath(),
            arc: (x: number, y: number, radius: number) => graphics?.circle(x, y, radius),
          };
          geoPath(globeProjection, geoContext(surface))(region.feature);
        } else {
          traceCommands(graphics, regionPaths?.get(region.patchId) ?? []);
        }
        const active = region.patchId === current.selected;
        const pointed = region.patchId === current.highlighted;
        const regionEpi = current.epiFor(region.patchId);
        graphics.setFillStyle({
          color: current.fillFor(region.patchId, regionEpi, region.population),
        });
        graphics.fill();
        // Critical: a bright inner ring over the fill, so severity reads as
        // shape as well as colour. The path is still active after fill().
        if (current.criticalFor?.(region.patchId, regionEpi, region.population)) {
          graphics.setStrokeStyle({ width: 1.5, color: 0xffffff, alpha: 0.85, alignment: 1 });
          graphics.stroke();
        }
        // The globe re-projects every turn, so its rings stay with the shape.
        // Flat levels draw rings in the cached layers above the fills.
        if (globeProjection) {
          graphics.setStrokeStyle({
            width: active ? 2 : pointed ? 1.2 : 0.8,
            color: active || pointed ? 0xffffff : 0x9aa2a8,
            alpha: pointed && !active ? 0.85 : 1,
          });
          graphics.stroke();
        }
      }

      // Flat levels: one cached hairline per region, plus a small dynamic
      // layer for the selection and hover rings that changes as the pointer
      // moves. Both sit above every fill.
      const outline = outlineRef.current;
      const selection = selectionRef.current;
      if (outline && selection && layer) {
        if (transformOnly) {
          // Nothing static changed.
        } else if (globeProjection) {
          outline.visible = false;
          selection.visible = false;
          outlineKeyRef.current = null;
        } else if (
          outlineKeyRef.current !==
          `${level}:${zoomBucket(zoomView.k)}:${app.screen.width}x${app.screen.height}`
        ) {
          const bucket = zoomBucket(zoomView.k);
          outlineKeyRef.current = `${level}:${bucket}:${app.screen.width}x${app.screen.height}`;
          outline.visible = true;
          outline.clear();
          for (const region of regions) {
            traceCommands(outline, regionPaths?.get(region.patchId) ?? []);
            outline.setStrokeStyle({ width: 0.8, color: 0x9aa2a8, alpha: 1 });
            outline.stroke();
          }
          const baked = outline.getLocalBounds();
          outline.cacheAsTexture({
            resolution: cacheResolution(
              bucket,
              fitScale,
              baked.width,
              baked.height,
              app.renderer.resolution,
            ),
            antialias: true,
          });
        }
        if (!globeProjection && !transformOnly) {
          selection.visible = true;
          selection.clear();
          for (const region of regions) {
            const active = region.patchId === current.selected;
            const pointed = region.patchId === current.highlighted;
            if (!active && !pointed) continue;
            traceCommands(selection, regionPaths?.get(region.patchId) ?? []);
            selection.setStrokeStyle({
              width: active ? 2 : 1.2,
              color: 0xffffff,
              alpha: active ? 1 : 0.85,
            });
            selection.stroke();
          }
        }
        if (layer.children[layer.children.length - 1] !== selection) {
          layer.setChildIndex(outline, layer.children.length - 2);
          layer.setChildIndex(selection, layer.children.length - 1);
        }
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
            resolution: app.renderer.resolution,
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
      if (import.meta.env.DEV) {
        const w = window as Window & { __pixiDrawMs?: number };
        w.__pixiDrawMs = (w.__pixiDrawMs ?? 0) + performance.now() - startedAt;
      }
    },
    [regions, width, height],
  );

  // The app lifecycle reads the latest draw without re-running init.
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;
    let rotationRaf = 0;
    const app = new Application();
    // Read through the ref: the app is created once and resized by the observer,
    // so the effect must not depend on the current viewport size.
    pixiDebug("app:create", { width: propsRef.current.width, height: propsRef.current.height });
    if (import.meta.env.DEV) {
      const w = window as Window & { __pixiCreated?: number };
      w.__pixiCreated = (w.__pixiCreated ?? 0) + 1;
    }
    appRef.current = app;
    const initPromise = app
      .init({
        background: "#000000",
        backgroundAlpha: 0,
        clearBeforeRender: true,
        resizeTo: host,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        preference: "webgl",
      })
      .then(() => {
        // Cleanup already chained the destroy on this same promise.
        if (disposed) return;
        host.appendChild(app.canvas);
        pixiDebug("app:ready", {
          screen: [app.screen.width, app.screen.height],
          renderer: app.renderer.name,
        });
        // An element resize target needs its own observer; the resize event is
        // where layout should happen, so the globe rescales with the field.
        observer = new ResizeObserver(() => app.queueResize());
        observer.observe(host);
        app.renderer.on("resize", () => {
          pixiDebug("app:resize", { screen: [app.screen.width, app.screen.height] });
          drawRef.current();
        });
        // A lost context cannot be drawn into: wait for the restore.
        app.canvas.addEventListener("webglcontextlost", () => {
          lostRef.current = true;
          pixiDebug("context:lost");
        });
        app.canvas.addEventListener("webglcontextrestored", () => {
          lostRef.current = false;
          pixiDebug("context:restored");
          drawRef.current();
        });
        // The render loop is what drives the idle turn; start it explicitly.
        app.start();
        // Dev-only handle so the rendered field can be inspected from the console.
        if (import.meta.env.DEV) {
          (window as Window & { __pixiMap?: Application }).__pixiMap = app;
        }
        const basemap = new Container();
        const layer = new Container();
        const markers = new Container();
        const overlays = new Container();
        const event = new Container();
        const labels = new Container();
        app.stage.addChild(basemap, layer, markers, overlays, event, labels);
        const outline = new Graphics();
        const selection = new Graphics();
        layer.addChild(outline, selection);
        basemapRef.current = basemap;
        layerRef.current = layer;
        outlineRef.current = outline;
        selectionRef.current = selection;
        markersRef.current = markers;
        overlaysRef.current = overlays;
        eventRef.current = event;
        labelsRef.current = labels;
        // Drag to turn the globe; the stage owns the gesture so regions keep
        // their own click handling.
        app.stage.eventMode = "static";
        app.stage.hitArea = app.screen;
        // A pointer moves faster than the display refreshes: keep the latest
        // turn and draw it once per animation frame.
        const queueRotationDraw = () => {
          if (rotationRaf !== 0) return;
          rotationRaf = requestAnimationFrame(() => {
            rotationRaf = 0;
            drawRef.current(true);
          });
        };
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
          queueRotationDraw();
        });
        app.stage.on("pointerup", () => {
          dragRef.current = null;
        });
        app.stage.on("pointerupoutside", () => {
          dragRef.current = null;
        });
        // Idle survey turn, or an eased turn to a selected place: mechanical,
        // paused while the player drags. Easing runs faster than the idle turn.
        // Reduced motion stops the idle turn and snaps a selected place instead.
        let frame = 0;
        let pulsePhase = 0;
        const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        app.ticker.add(() => {
          frame += 1;
          const eventLayer = eventRef.current;
          if (eventLayer) {
            const next = eventFrame(
              eventAlphaRef.current,
              eventPhaseRef.current,
              eventActiveRef.current,
              motionQuery.matches,
            );
            eventAlphaRef.current = next.alpha;
            eventPhaseRef.current = next.phase;
            eventLayer.alpha = next.alpha;
            if (eventRingRef.current) {
              eventRingRef.current.scale.set(next.ringScale);
              eventRingRef.current.alpha = next.ringAlpha;
            }
            if (next.clear) {
              eventLayer.removeChildren().forEach((child) => {
                child.destroy();
              });
              eventRingRef.current = null;
              eventKeyRef.current = null;
            }
          }
          const pulses = pulseRef.current;
          if (pulses.length > 0) {
            if (motionQuery.matches) {
              for (const pulse of pulses) {
                pulse.scale.set(1);
                pulse.alpha = 0.9;
              }
            } else {
              pulsePhase += 0.02;
              if (pulsePhase >= 1) {
                // One ring per arrival: after one expansion it is spent, and
                // the redraw that follows must not start it again.
                const id = propsRef.current.pulseMilestone;
                if (id) playedPulsesRef.current.add(id);
                for (const pulse of pulses) pulse.destroy();
                pulseRef.current = [];
                pulsePhase = 0;
              } else {
                for (const pulse of pulses) {
                  pulse.scale.set(1 + pulsePhase * 1.4);
                  pulse.alpha = 0.9 * (1 - pulsePhase);
                }
              }
            }
          }
          if (!propsRef.current.globe || dragRef.current) return;
          const target = targetRef.current;
          const turn = globeTurn(motionQuery.matches, target !== null);
          if (turn === "still") return;
          if (turn === "snap") {
            if (target) rotationRef.current = target;
            targetRef.current = null;
            drawRef.current();
            return;
          }
          if (frame % (target ? 3 : 12) !== 0) return;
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
          drawRef.current(true);
        });
        setReady(true);
      })
      .catch((error: unknown) => {
        console.warn("Pixi field unavailable, keeping the SVG map", error);
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(rotationRaf);
      observer?.disconnect();
      appRef.current = null;
      layerRef.current = null;
      outlineRef.current = null;
      selectionRef.current = null;
      eventRef.current = null;
      eventRingRef.current = null;
      graphicsRef.current.clear();
      textRef.current.clear();
      // Destroy after init resolves (destroy throws before it) and release the
      // global GPU pools, or the next app in this tab inherits stale ones and
      // the WebGL context leaks.
      initPromise.then(() => {
        try {
          app.destroy({ removeView: true, releaseGlobalResources: true }, { children: true });
          pixiDebug("app:destroy", { draws: drawCountRef.current });
          if (import.meta.env.DEV) {
            const w = window as Window & { __pixiDestroyed?: number };
            w.__pixiDestroyed = (w.__pixiDestroyed ?? 0) + 1;
          }
        } catch (error) {
          console.warn("Pixi field teardown failed", error);
        }
      });
    };
  }, []);

  // An alert or the dossier selects a place in the store: the globe turns to
  // it with the same eased motion a click gives. Flat levels are handled by
  // the reticle and the shared zoom view, not by moving the map under the player.
  useEffect(() => {
    if (!props.globe || !props.selected) return;
    const region = regions.find((entry) => entry.patchId === props.selected);
    if (!region) return;
    const [lon, lat] = geoCentroid(region.feature);
    targetRef.current = { lon: -lon, lat: -lat };
    pixiDebug("globe:target", { patchId: props.selected, lon: -lon, lat: -lat });
  }, [props.globe, props.selected, regions]);

  // Pan and zoom belong to the canvas on flat levels: the shared zoom view is
  // the source of truth, and this only feeds it. The globe keeps drag-to-turn.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let drag: { x: number; y: number } | null = null;
    // Pointer moves outrun the display: accumulate the pan and apply it once
    // per animation frame, measuring the host once instead of per move.
    let panRaf = 0;
    let pending = { dx: 0, dy: 0 };
    const flushPan = () => {
      panRaf = 0;
      if (pending.dx === 0 && pending.dy === 0) return;
      const rect = host.getBoundingClientRect();
      const fit =
        Math.min(rect.width / propsRef.current.width, rect.height / propsRef.current.height) || 1;
      const scale = fit * (propsRef.current.view?.k ?? 1);
      propsRef.current.onPanBy?.(pending.dx / scale, pending.dy / scale);
      pending = { dx: 0, dy: 0 };
    };
    const queuePan = () => {
      if (panRaf !== 0) return;
      panRaf = requestAnimationFrame(flushPan);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (propsRef.current.globe || event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      // A drag moves the layers' transform only; the stack is rebuilt once,
      // when the hand comes off, instead of on every pointer move.
      panOnlyRef.current = true;
      pending = { dx: pending.dx + dx, dy: pending.dy + dy };
      drag = { x: event.clientX, y: event.clientY };
      queuePan();
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        suppressTapRef.current = true;
        setTimeout(() => {
          suppressTapRef.current = false;
        }, 0);
      }
    };
    const endPan = () => {
      if (!drag) return;
      drag = null;
      const wasPanning = panOnlyRef.current;
      panOnlyRef.current = false;
      if (panRaf !== 0) {
        cancelAnimationFrame(panRaf);
        // The committed view redraws through the props effect, once.
        flushPan();
      } else if (wasPanning) {
        drawRef.current();
      }
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      endPan();
      propsRef.current.onZoomBy?.(event.deltaY < 0 ? 1.2 : 0.8);
    };
    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("pointermove", onPointerMove);
    // On the window: a drag can end outside the map, and the pan must commit.
    window.addEventListener("pointerup", endPan);
    window.addEventListener("pointercancel", endPan);
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(panRaf);
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endPan);
      window.removeEventListener("pointercancel", endPan);
      host.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    // Draw reads the latest props through a ref; these names make the redraw
    // triggers explicit (a day step changes the fills, selection the stroke).
    void props.fillFor;
    void props.criticalFor;
    void props.epiFor;
    void props.selected;
    void props.highlighted;
    void props.view;
    draw();
  }, [
    ready,
    draw,
    props.fillFor,
    props.criticalFor,
    props.epiFor,
    props.selected,
    props.highlighted,
    props.view,
  ]);

  const mapData = props.mapData;
  const baseLabels = mapData
    ? [
        ...(mapData.basemap?.labels ?? []).map((label) => ({
          id: "base-" + label.text,
          text: label.text,
          point: label.point,
        })),
        ...mapData.labelIds.flatMap((id) => {
          const point = mapData.centroids.get(id);
          const name = tree.nodes.get(id)?.name;
          return point && name ? [{ id, text: name, point }] : [];
        }),
      ]
    : [];

  return (
    <div className="absolute inset-0">
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-hidden="true"
      />
      {!props.globe && baseLabels.length > 0 && (
        <PixiLabels labels={baseLabels} width={width} height={height} view={props.view} />
      )}
      <ul className="sr-only">
        {regions.map((region) => (
          <li key={region.patchId}>
            <button type="button" onClick={() => props.onSelect(region.patchId)}>
              {region.name}
            </button>
          </li>
        ))}
        {(mapData?.visibleMilestones ?? []).map((milestone) => (
          <li key={milestone.id}>
            <button type="button" onClick={() => props.onMilestoneSelect?.(milestone.id)}>
              Milestone: {milestone.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
