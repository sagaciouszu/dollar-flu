import { lazy, type MouseEvent, Suspense } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { pixiEnabled } from "@/components/map/pixi/pixi-flag";
import { HEIGHT, type MapData, WIDTH } from "@/components/map/useMapData";
import type { MapZoom } from "@/components/map/useMapZoom";
import type { Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

// The Pixi field is the only renderer: fetched once, when the map first draws.
const PixiChoropleth = lazy(() =>
  import("@/components/map/pixi/PixiChoropleth").then((module) => ({
    default: module.PixiChoropleth,
  })),
);

export interface MapLayersProps {
  data: MapData;
  level: Level;
  tree: PatchTree;
  selected: PatchId | null;
  /** The region the index strip points at: a ring, not a selection. */
  highlighted?: PatchId | null;
  pulseMilestone?: string | null;
  onMilestoneSelect?: (id: string) => void;
  onSelect: (id: PatchId) => void;
  onHover: (id: PatchId | null, event?: MouseEvent) => void;
  /** The active lens fill for one region. */
  fillFor: (id: PatchId, state: PatchEpi, population: number) => string;
  /** Critical regions get a ring over the fill, so the state is never colour alone. */
  criticalFor?: (id: PatchId, state: PatchEpi, population: number) => boolean;
  view: MapZoom["view"];
  onPanBy: (dx: number, dy: number) => void;
  onZoomBy: (factor: number) => void;
}

/** No WebGL: the map cannot draw, but the legend still reads the board. */
export function NoWebglNotice() {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6" role="note">
      <p className="max-w-prose text-center font-data text-xs uppercase tracking-widest text-muted-foreground">
        Visual feed offline {"//"} this terminal has no WebGL. The legend still reads the board.
      </p>
    </div>
  );
}

/** The map field: the Pixi renderer, or the no-WebGL notice. */
export function MapLayers({
  data,
  level,
  tree,
  selected,
  highlighted = null,
  pulseMilestone,
  onMilestoneSelect,
  onSelect: select,
  onHover: handleHover,
  fillFor,
  criticalFor,
  view,
  onPanBy,
  onZoomBy,
}: MapLayersProps) {
  const { cash: cashRegime } = useSituationReadout();
  if (!pixiEnabled()) return <NoWebglNotice />;
  return (
    <Suspense fallback={<div className="absolute inset-0" />}>
      <PixiChoropleth
        features={data.features}
        viewNodeIds={data.viewNodeIds}
        tree={tree}
        epiFor={data.epiFor}
        projection={data.projection}
        fillFor={fillFor}
        criticalFor={criticalFor}
        selected={selected}
        highlighted={highlighted}
        onSelect={select}
        onMilestoneSelect={onMilestoneSelect}
        pulseMilestone={pulseMilestone}
        onHover={(id, point) => handleHover(id, point as unknown as MouseEvent)}
        width={WIDTH}
        height={HEIGHT}
        globe={level === 0}
        mapData={data}
        level={level}
        view={view}
        onPanBy={onPanBy}
        onZoomBy={onZoomBy}
        cash={cashRegime}
      />
    </Suspense>
  );
}
