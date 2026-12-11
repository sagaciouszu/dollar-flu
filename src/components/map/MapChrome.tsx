import { Map as MapIcon, Maximize, Minimize, Minus, Plus, Scan } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { MapLegend } from "@/components/map/MapLegend";
import { LEVEL_LABELS, type MapData } from "@/components/map/useMapData";
import { FrameHeader, FramePanel } from "@/components/shd/frame";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCompact } from "@/lib/series";
import { activeOf } from "@/sim/aggregate";
import { patchRt } from "@/sim/rt";
import type { DiseaseParams, Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

export interface MapChromeProps {
  level: Level;
  onLevelChange: (level: Level) => void;
  data: MapData;
  view: { k: number };
  focused: boolean;
  onToggleFocus?: () => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  containerRef: RefObject<HTMLDivElement | null>;
  hover: { id: PatchId; x: number; y: number } | null;
  tree: PatchTree;
  epiFor: (id: PatchId) => PatchEpi;
  params?: DiseaseParams;
  contactModifier?: number;
  hiddenLayers: ReadonlySet<string>;
  toggleLayer: (kind: string) => void;
  children: ReactNode;
}

/** Map chrome only: header, level tabs, zoom controls, tooltip, legend and focus title. The SVG arrives as children. */
export function MapChrome({
  level,
  onLevelChange,
  data,
  view,
  focused,
  onToggleFocus,
  zoomBy,
  resetZoom,
  containerRef,
  hover,
  tree,
  epiFor,
  params,
  contactModifier = 1,
  hiddenLayers,
  toggleLayer,
  children,
}: MapChromeProps) {
  const {
    features,
    viewNodeIds: nodes,
    hotspots,
    links: arcLinks,
    milestones: visibleMilestones,
  } = data;

  const hovered = hover ? { node: tree.nodes.get(hover.id), state: epiFor(hover.id) } : null;
  const hoveredPopulation = hover ? Math.max(1, tree.nodes.get(hover.id)?.population ?? 1) : 1;
  const hoveredRt =
    hovered && params ? patchRt(hovered.state, hoveredPopulation, params, contactModifier) : null;
  const hoveredCapacity = params ? (params.capacityPer100k * hoveredPopulation) / 1e5 : 0;
  return (
    <>
      <FrameHeader>
        <SectionHeading
          icon={MapIcon}
          title="Outbreak Map"
          right={<span>{LEVEL_LABELS[level]}</span>}
        />
      </FrameHeader>
      <FramePanel className="flex min-h-0 flex-1 flex-col gap-3">
        <Tabs
          value={String(level)}
          onValueChange={(value) => onLevelChange(Number(value) as Level)}
        >
          <TabsList>
            <TabsTrigger value="0">World</TabsTrigger>
            <TabsTrigger value="1">United States</TabsTrigger>
            <TabsTrigger value="2">New York City</TabsTrigger>
          </TabsList>
        </Tabs>
        {features.features.length === 0 ? (
          <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
            No map data for this level.
          </div>
        ) : (
          <div
            ref={containerRef}
            className="map-field relative min-h-72 flex-1 border border-border/40"
          >
            <span className="shd-corner hud-map-corner shd-corner-tl" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-tr" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-bl" aria-hidden="true" />
            <span className="shd-corner hud-map-corner shd-corner-br" aria-hidden="true" />
            <span className="hud-map-ticks" aria-hidden="true" />
            <span className="hud-meta pointer-events-none absolute top-1 left-2 z-10">
              {LEVEL_LABELS[level]} {"//"} {nodes.length} REGIONS {"//"} x{view.k.toFixed(1)}
            </span>
            {children}
            <div
              key={level}
              className="map-scanline pointer-events-none absolute inset-0"
              aria-hidden="true"
            />
            {focused && (
              <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex flex-col items-center gap-1">
                <span className="border border-border bg-popover px-5 py-1 font-display text-lg font-semibold uppercase tracking-widest">
                  Outbreak Map
                </span>
                <span className="flex items-center gap-1.5 border border-border bg-popover px-3 py-0.5 font-data text-xs uppercase tracking-widest text-muted-foreground">
                  <MapIcon className="size-3 text-primary" aria-hidden="true" />
                  {LEVEL_LABELS[level]} {"//"} {nodes.length} regions
                </span>
              </div>
            )}

            <div className="absolute top-2 right-2 flex flex-col gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom in"
                onClick={() => zoomBy(1.4)}
              >
                <Plus aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom out"
                onClick={() => zoomBy(1 / 1.4)}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="Reset zoom" onClick={resetZoom}>
                <Scan aria-hidden="true" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={focused ? "Exit map focus" : "Focus map"}
                aria-pressed={focused}
                onClick={onToggleFocus}
              >
                {focused ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              </Button>
            </div>

            {hovered && hover && (
              <div
                className="pointer-events-none absolute z-10 w-52 border border-border bg-popover p-2 text-xs"
                style={{
                  left: Math.max(
                    0,
                    Math.min(hover.x + 12, (containerRef.current?.clientWidth ?? 640) - 220),
                  ),
                  top: Math.max(
                    0,
                    Math.min(hover.y + 12, (containerRef.current?.clientHeight ?? 380) - 170),
                  ),
                }}
              >
                <div className="font-display text-sm font-semibold uppercase tracking-tight">
                  {hovered.node?.name ?? hover.id}
                </div>
                <dl className="grid grid-cols-2 gap-x-2 text-muted-foreground">
                  <dt>Active</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(activeOf(hovered.state))}
                  </dd>
                  {hoveredRt !== null && (
                    <>
                      <dt>Rt</dt>
                      <dd
                        className={`text-right font-data tabular-nums ${hoveredRt > 1 ? "text-destructive" : "text-success"}`}
                      >
                        {hoveredRt.toFixed(2)}
                      </dd>
                    </>
                  )}
                  <dt>Hospitalized</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hovered.state.h)}
                    {hoveredCapacity > 0 && (
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatCompact(hoveredCapacity)}
                      </span>
                    )}
                  </dd>
                  <dt>Deaths</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hovered.state.d)}
                  </dd>
                  <dt>Population</dt>
                  <dd className="text-right font-data text-foreground tabular-nums">
                    {formatCompact(hoveredPopulation)}
                  </dd>
                </dl>
              </div>
            )}
            <div className="absolute right-2 bottom-2">
              <MapLegend
                level={level}
                hidden={hiddenLayers}
                onToggle={toggleLayer}
                hasLinks={arcLinks.length > 0}
                hasMilestones={visibleMilestones.length > 0}
                hotspots={{
                  count: hotspots.length,
                  growing: hotspots.filter((spot) => spot.growing).length,
                  over: hotspots.filter((spot) => spot.pressure > 1).length,
                }}
              />
            </div>
          </div>
        )}
      </FramePanel>
    </>
  );
}
