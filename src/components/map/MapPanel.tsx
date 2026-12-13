import { type MouseEvent, useEffect, useRef, useState } from "react";
import { lensColor, lensValue, type MapLens } from "@/components/map/lenses";
import { MapChrome } from "@/components/map/MapChrome";
import { MapLayers } from "@/components/map/MapLayers";
import type { MapPanelProps } from "@/components/map/useMapData";
import { EMPTY_FLOW, HEIGHT, useMapData, WIDTH } from "@/components/map/useMapData";
import { useMapZoom } from "@/components/map/useMapZoom";
import { Frame } from "@/components/shd/kit";
import { activeOf } from "@/sim/aggregate";
import { epiTotal } from "@/sim/disease";
import type { PatchEpi, PatchId } from "@/sim/types";

export type { LonLatLink, MapMilestone, MapPanelProps } from "@/components/map/useMapData";
export function MapPanel({
  tree,
  level,
  epiFor,
  params,
  contactModifier = 1,
  trust = 0.5,
  alert,
  strain = 0,
  militarized = false,
  selected,
  onSelect,
  onLevelChange,
  links = [],
  roadFlow = EMPTY_FLOW,
  milestones = [],
  focusedMilestone = null,
  onMilestoneSelect,
  focused = false,
  onToggleFocus,
}: MapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ id: PatchId; x: number; y: number } | null>(null);
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(() => new Set());
  const [lens, setLens] = useState<MapLens>("infection");
  const zoom = useMapZoom({ level, svgRef, width: WIDTH, height: HEIGHT });
  const { view, inverse } = zoom;
  // A new level is a new map: a leftover zoom window would open it in a corner.
  useEffect(() => {
    // Referenced so the dependency is honest: the reset is triggered by `level`.
    void level;
    setHover(null);
  }, [level]);

  // Legend-driven layer switches: a hidden layer is dimmed to the background.
  const dim = (kind: string) =>
    `transition-opacity duration-200 motion-reduce:transition-none ${hiddenLayers.has(kind) ? "opacity-20" : ""}`;
  const toggleLayer = (kind: string) =>
    setHiddenLayers((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  const handleHover = (id: PatchId | null, event?: MouseEvent) => {
    if (!id) {
      setHover(null);
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    setHover({
      id,
      x: event ? event.clientX - (rect?.left ?? 0) : 24,
      y: event ? event.clientY - (rect?.top ?? 0) : 24,
    });
  };
  const select = (id: PatchId) => {
    if (!zoom.clickSuppressed()) onSelect(id);
  };
  // The vaccine lens reads the WORLD recovered share, not a per-region guess.
  const world = epiFor(tree.worldId);
  const recoveredShare = world.r / Math.max(1, epiTotal(world));
  const capacityPer100k = params?.capacityPer100k ?? 0;
  const fillFor = (_id: PatchId, state: PatchEpi, population: number): string =>
    lensColor(
      lens,
      lensValue(lens, {
        active: activeOf(state),
        hospitalized: state.h,
        capacity: (capacityPer100k * population) / 1e5,
        population,
        trust,
        recoveredShare,
        strain,
        militarized,
      }),
    );
  const data = useMapData({
    tree,
    level,
    epiFor,
    params,
    contactModifier,
    links,
    roadFlow,
    milestones,
    focusedMilestone,
    view,
    inverse,
  });
  return (
    <Frame stacked dense className="min-h-0 flex-1">
      <MapChrome
        level={level}
        onLevelChange={onLevelChange}
        lens={lens}
        onLensChange={setLens}
        data={data}
        view={zoom.view}
        focused={focused}
        onToggleFocus={onToggleFocus}
        zoomBy={zoom.zoomBy}
        resetZoom={zoom.reset}
        containerRef={containerRef}
        hover={hover}
        tree={tree}
        epiFor={epiFor}
        params={params}
        contactModifier={contactModifier}
        hiddenLayers={hiddenLayers}
        toggleLayer={toggleLayer}
        alert={alert}
      >
        <MapLayers
          data={data}
          level={level}
          tree={tree}
          selected={selected}
          focusedMilestone={focusedMilestone}
          onMilestoneSelect={onMilestoneSelect}
          onSelect={select}
          onHover={handleHover}
          fillFor={fillFor}
          dim={dim}
          clickSuppressed={zoom.clickSuppressed}
          view={zoom.view}
          onPanBy={zoom.panBy}
          onZoomBy={zoom.zoomBy}
          inverse={zoom.inverse}
          svgRef={svgRef}
          pointerHandlers={zoom.pointerHandlers}
        />
      </MapChrome>
    </Frame>
  );
}
