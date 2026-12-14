import { useEffect, useMemo, useRef, useState } from "react";
import { lensFillFor } from "@/components/map/lens-fill";
import type { MapLens } from "@/components/map/lenses";
import { MapChrome } from "@/components/map/MapChrome";
import { MapLayers } from "@/components/map/MapLayers";
import type { MapPanelProps } from "@/components/map/useMapData";
import { EMPTY_FLOW, HEIGHT, useMapData, WIDTH } from "@/components/map/useMapData";
import { useMapHover } from "@/components/map/useMapHover";
import { useMapZoom } from "@/components/map/useMapZoom";
import { Frame } from "@/components/shd/kit";
import { epiTotal } from "@/sim/disease";
import type { PatchId } from "@/sim/types";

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
  pulseMilestone = null,
  eventArc = null,
  onMilestoneSelect,
  focused = false,
  onToggleFocus,
}: MapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { hover, handleHover } = useMapHover(containerRef);
  /** The region the index strip points at: a ring on the map, not a selection. */
  const [highlighted, setHighlighted] = useState<PatchId | null>(null);
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(() => new Set());
  const [lens, setLens] = useState<MapLens>("infection");
  /** Prototype: a second lens held down repaints without losing the first. */
  const [compareLens, setCompareLens] = useState<MapLens | null>(null);
  const shownLens = compareLens ?? lens;
  const zoom = useMapZoom({ level, svgRef, width: WIDTH, height: HEIGHT });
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
  const select = (id: PatchId) => {
    if (!zoom.clickSuppressed()) onSelect(id);
  };
  // The vaccine lens reads the WORLD recovered share, not a per-region guess.
  const world = epiFor(tree.worldId);
  const recoveredShare = world.r / Math.max(1, epiTotal(world));
  const capacityPer100k = params?.capacityPer100k ?? 0;
  const fillFor = useMemo(
    () =>
      lensFillFor({ lens: shownLens, capacityPer100k, trust, recoveredShare, strain, militarized }),
    [shownLens, capacityPer100k, trust, recoveredShare, strain, militarized],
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
    eventArc,
    view: zoom.view,
    inverse: zoom.inverse,
  });
  useEffect(() => {
    const centroid = level === 0 || !selected ? undefined : data.centroids.get(selected);
    const projected = centroid ? data.projection(centroid) : null;
    if (projected) zoom.focus(projected);
  }, [level, selected, data.centroids, data.projection, zoom.focus]);

  return (
    <Frame stacked dense className="min-h-0 flex-1">
      <MapChrome
        level={level}
        onLevelChange={onLevelChange}
        lens={lens}
        onLensChange={setLens}
        compareLens={compareLens}
        onCompareLens={setCompareLens}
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
        onResetLayers={() => setHiddenLayers(new Set())}
        trust={trust}
        strain={strain}
        militarized={militarized}
        highlightedRegion={highlighted}
        onRegionHover={setHighlighted}
        onSelectRegion={select}
        alert={alert}
      >
        <MapLayers
          data={data}
          level={level}
          tree={tree}
          selected={selected}
          highlighted={highlighted}
          focusedMilestone={focusedMilestone}
          pulseMilestone={pulseMilestone}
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
