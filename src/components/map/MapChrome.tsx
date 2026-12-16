import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { LensStrip } from "@/components/map/LensStrip";
import { lensCompareEnabled } from "@/components/map/lens-compare-flag";
import { MAP_LENSES, type MapLens } from "@/components/map/lenses";
import { MapLegend } from "@/components/map/MapLegend";
import { RegionDetail } from "@/components/map/RegionDetail";
import { RegionIndexStrip } from "@/components/map/RegionIndexStrip";
import { type RegionIndexEntry, topRegions } from "@/components/map/region-index";
import { tooltipPosition } from "@/components/map/tooltip-position";
import { LEVEL_LABELS, type MapData } from "@/components/map/useMapData";
import { Map as MapIcon, Maximize, Minimize, Minus, Plus, Scan } from "@/components/shd/icons";
import { FrameHeader, FramePanel, Keycap, StatusTag, TabStrip } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import { formatCompact } from "@/lib/series";
import { STATUS, statusOfLoad } from "@/lib/status";
import { activeOf } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import type { CashPressure } from "@/sim/money";
import { patchRt } from "@/sim/rt";
import type { DiseaseParams, Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

export interface MapChromeProps {
  level: Level;
  onLevelChange: (level: Level) => void;
  /** Active choropleth lens, one at a time. */
  lens: MapLens;
  onLensChange: (lens: MapLens) => void;
  /** A second lens held down for comparison, or null. */
  compareLens?: MapLens | null;
  onCompareLens?: (lens: MapLens | null) => void;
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
  onResetLayers?: () => void;
  /** Government trust 0-1: the compliance lens's only input. */
  trust?: number;
  /** Social strain 0-100+: one input of the civil-order lens. */
  strain?: number;
  /** Guard deployment stands: suppresses the civil-order read while active. */
  militarized?: boolean;
  highlightedRegion?: PatchId | null;
  onRegionHover?: (id: PatchId | null) => void;
  onSelectRegion?: (id: PatchId) => void;
  /** The region whose detail is open, and the switch that closes it. */
  selectedRegion?: PatchId | null;
  detailOpen?: boolean;
  onCloseDetail?: () => void;
  alert?: ReactNode;
  /** Decision mode: the scope is a glance, so the chrome compacts to the field. */
  compact?: boolean;
  children: ReactNode;
}

export interface CashCue {
  status: "alert" | "critical";
  label: string;
}

/** The money regime as a map stamp; normal needs no cue. */
export function cashCue(cash: CashPressure): CashCue | null {
  if (cash === "normal") return null;
  return { status: cash === "run" ? "critical" : "alert", label: "CASH: " + cash.toUpperCase() };
}

/** Map chrome only: header, level tabs, zoom controls, tooltip, legend and focus title. The map field arrives as children. */
export function MapChrome({
  level,
  onLevelChange,
  lens,
  onLensChange,
  compareLens = null,
  onCompareLens,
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
  onResetLayers,
  trust = 0.5,
  strain = 0,
  militarized = false,
  highlightedRegion = null,
  onRegionHover,
  onSelectRegion,
  selectedRegion = null,
  detailOpen = false,
  onCloseDetail,
  alert,
  compact = false,
  children,
}: MapChromeProps) {
  const {
    features,
    viewNodeIds: nodes,
    hotspots,
    links: arcLinks,
    milestones: visibleMilestones,
  } = data;

  const { cash } = useSituationReadout();
  const cashStamp = cashCue(cash);
  // The board-width index ranks with the same lensValue the fill paints, so
  // the strip and the map cannot disagree about what matters under a lens.
  const world = epiFor(tree.worldId);
  const regionIndex: RegionIndexEntry[] = onSelectRegion
    ? topRegions({
        nodes,
        tree,
        epiFor,
        lens,
        capacityPer100k: params?.capacityPer100k ?? 0,
        trust,
        recoveredShare: world.r / Math.max(1, epiTotal(world)),
        strain,
        militarized,
      })
    : [];
  const hovered = hover ? { node: tree.nodes.get(hover.id), state: epiFor(hover.id) } : null;
  const hoveredPopulation = hover ? Math.max(1, tree.nodes.get(hover.id)?.population ?? 1) : 1;
  const hoveredRt =
    hovered && params ? patchRt(hovered.state, hoveredPopulation, params, contactModifier) : null;
  const hoveredCapacity = params ? (params.capacityPer100k * hoveredPopulation) / 1e5 : 0;
  // Hospital load state for the readout tag: glyph plus word, never colour alone.
  const hoveredStatus =
    hovered && hoveredCapacity > 0 ? statusOfLoad(hovered.state.h / hoveredCapacity) : null;
  // The readout is clamped with its real size: the first paint uses the
  // nominal box, then the layout effect measures the rendered tooltip.
  const tooltipRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = tooltipRef.current;
    if (!element || !hover) return;
    const at = tooltipPosition(
      hover,
      {
        width: containerRef.current?.clientWidth ?? 640,
        height: containerRef.current?.clientHeight ?? 380,
      },
      { width: element.offsetWidth || 220, height: element.offsetHeight || 170 },
    );
    element.style.left = `${at.left}px`;
    element.style.top = `${at.top}px`;
  }, [hover, containerRef]);
  const tooltipAt = hover
    ? tooltipPosition(
        hover,
        {
          width: containerRef.current?.clientWidth ?? 640,
          height: containerRef.current?.clientHeight ?? 380,
        },
        { width: 220, height: 170 },
      )
    : { left: 0, top: 0 };
  return (
    <>
      {compact ? (
        alert ? (
          <div className="px-2 pt-1">{alert}</div>
        ) : null
      ) : (
        <FrameHeader>
          <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
            <SectionHeading icon={MapIcon} title="Outbreak Map" />
            <div className="min-w-0 justify-self-center">{alert}</div>
          </div>
        </FrameHeader>
      )}
      <FramePanel className="flex min-h-0 flex-1 flex-col gap-3">
        <div
          className={
            "flex min-w-0 items-center justify-between gap-x-4 overflow-x-auto" +
            (compact ? " hidden" : "")
          }
        >
          <TabStrip
            className="min-w-0"
            tabs={[
              { id: "0", label: "World" },
              { id: "1", label: "US" },
              { id: "2", label: "NYC" },
            ]}
            value={String(level)}
            onValueChange={(value) => onLevelChange(Number(value) as Level)}
          />
          {lensCompareEnabled() && onCompareLens ? (
            <LensStrip
              className="min-w-0"
              lens={lens}
              onLensChange={onLensChange}
              compareLens={compareLens}
              onCompare={onCompareLens}
            />
          ) : (
            <TabStrip
              className="min-w-0"
              tabs={MAP_LENSES.map((entry) => ({ id: entry.id, label: entry.label }))}
              value={lens}
              onValueChange={(value) => onLensChange(value as MapLens)}
            />
          )}
          {cashStamp && <StatusTag status={cashStamp.status}>{cashStamp.label}</StatusTag>}
        </div>
        {features.features.length === 0 ? (
          <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
            No map data for this level.
          </div>
        ) : (
          <div
            ref={containerRef}
            className="map-field shift-soften relative min-h-0 flex-1 border border-border/40"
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
              className="map-scanline pointer-events-none absolute inset-0 motion-reduce:animate-none"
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
                  <Keycap>ESC</Keycap>
                  <span>Exit focus</span>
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
                ref={tooltipRef}
                className="pointer-events-none absolute z-10 w-52 border-l-2 border-primary bg-background/80 p-2 text-xs backdrop-blur-sm"
                style={{ left: tooltipAt.left, top: tooltipAt.top }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display text-sm font-semibold uppercase tracking-tight">
                    {hovered.node?.name ?? hover.id}
                  </div>
                  {hoveredStatus && (
                    <StatusTag status={hoveredStatus}>{STATUS[hoveredStatus].label}</StatusTag>
                  )}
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
                lens={lens}
                compareLens={compareLens}
                hidden={hiddenLayers}
                onToggle={toggleLayer}
                onReset={onResetLayers}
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
        {detailOpen && selectedRegion && onCloseDetail && (
          <RegionDetail
            patch={selectedRegion}
            name={tree.nodes.get(selectedRegion)?.name ?? selectedRegion}
            state={epiFor(selectedRegion)}
            population={Math.max(1, tree.nodes.get(selectedRegion)?.population ?? 1)}
            params={params}
            contactModifier={contactModifier}
            growing={hotspots.filter((spot) => spot.growing).length}
            regions={nodes.length}
            onClose={onCloseDetail}
          />
        )}
        {onSelectRegion && !compact && (
          <RegionIndexStrip
            entries={regionIndex}
            highlighted={highlightedRegion}
            onHover={onRegionHover}
            onSelect={onSelectRegion}
          />
        )}
      </FramePanel>
    </>
  );
}
