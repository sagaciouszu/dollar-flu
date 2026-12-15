import { useCallback, useMemo } from "react";
import { CollapseBanner } from "@/components/command/CollapseBanner";
import { eventArcFor } from "@/components/map/event-arc";
import { type MapMilestone, MapPanel } from "@/components/map/MapPanel";
import { patchCentroids } from "@/data/geo";
import { ABELS_DEPARTMENT_STORE } from "@/data/pois";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { roadFlowShares } from "@/lib/roads";
import { sumLeaves } from "@/sim/aggregate";
import { TRAVEL_SCALE } from "@/sim/engine";
import { activeKinds, combinedModifier } from "@/sim/interventions";
import { resolveTrust } from "@/sim/resources";
import { buildTravelMatrix, HUB_BOOST, TRAVEL_CALIBRATION } from "@/sim/travel";
import type { PatchEpi, PatchId } from "@/sim/types";
import { PATCH_TREE, useCapacityPer100k, useLastArrival, useSandbox } from "@/store/sandbox";

export interface MapStageProps {
  /** Map focus: the shell clears the board so the map owns the middle area. */
  focused?: boolean;
  onToggleFocus?: () => void;
  /** Decision mode: the scope is a glance, so the map chrome compacts. */
  compact?: boolean;
}

/**
 * The map zone: the store-derived epi/params/milestone/travel memos and the
 * MapPanel wiring, extracted from App unchanged. It also keeps the URL in
 * step with the selected region and level, so a shared link reopens the view.
 */
export function MapStage({ focused = false, onToggleFocus, compact = false }: MapStageProps = {}) {
  const engine = useSandbox((s) => s.engine);
  const history = useSandbox((s) => s.history);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const params = useSandbox((s) => s.config.params);
  const config = useSandbox((s) => s.config);
  const seedLocation = useSandbox((s) => s.config.seedLocation);
  const events = useSandbox((s) => s.events);
  const focusedEvent = useSandbox((s) => s.focusedEvent);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const lastArrival = useLastArrival();
  const focusEvent = useSandbox((s) => s.focusEvent);
  const selected = useSandbox((s) => s.selectedPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const capacityPer100k = useCapacityPer100k();

  const snapshot = history.at(day);
  const epiFor = useCallback(
    (id: PatchId): PatchEpi => {
      if (!snapshot) return engine.patchState(id);
      const direct = snapshot.patches.get(id) ?? snapshot.aggregates.get(id);
      if (direct) return direct;
      return sumLeaves(PATCH_TREE, snapshot.patches, id);
    },
    [snapshot, engine],
  );

  const contactModifier = combinedModifier(config, day);
  // The engine raises capacity under hospital surge; every readout gets the
  // same effective parameters so "over capacity" means one thing.
  const effectiveParams = useMemo(
    () => (capacityPer100k === params.capacityPer100k ? params : { ...params, capacityPer100k }),
    [params, capacityPer100k],
  );

  const milestones = useMemo<MapMilestone[]>(() => {
    const pins: MapMilestone[] = events
      .filter((event) => event.severity !== "info" && event.day <= day)
      .slice(-8)
      .flatMap((event) =>
        event.patch
          ? [
              {
                id: eventKey(event),
                patch: event.patch,
                label: event.title,
                severity: event.severity,
                level: event.level,
                fresh: day >= event.day && day - event.day <= 2,
              },
            ]
          : [],
      );
    // The index is not a known place until the cluster is reported: no pin
    // before the event that names it.
    const indexReported = events.some(
      (event) =>
        event.day <= day && (event.id === "index-cluster" || event.id === "canon-index-cluster"),
    );
    const zeroPin: MapMilestone[] = indexReported
      ? [
          {
            id: "patient-zero",
            patch: seedLocation ?? "US-NY-NYC-MN",
            label: "Patient zero",
            severity: "danger",
            level: levelForRegion(seedLocation ?? "US-NY-NYC-MN"),
            // The Manhattan patch is the whole borough; the story starts in
            // Abel's Department Store, so pin the exact store instead of the centroid.
            point:
              (seedLocation ?? "US-NY-NYC-MN") === "US-NY-NYC-MN"
                ? ABELS_DEPARTMENT_STORE
                : undefined,
          },
        ]
      : [];
    // The newest arrival keeps its pin (and its pulse) even at info severity,
    // which the standing event pins skip.
    const arrivalPin: MapMilestone[] = [];
    if (lastArrival?.patch) {
      const id = eventKey(lastArrival);
      if (!pins.some((pin) => pin.id === id)) {
        arrivalPin.push({
          id,
          patch: lastArrival.patch,
          label: lastArrival.title,
          severity: lastArrival.severity,
          level: lastArrival.level,
          fresh: true,
        });
      }
    }
    return [...zeroPin, ...arrivalPin, ...pins];
  }, [events, seedLocation, day, lastArrival]);

  // The open dossier is the event the map traces: one arc from the outbreak's
  // origin to its patch. Closed (resolved), the arc fades out in the renderer.
  const openEvent = useMemo(
    () =>
      dossierEvent ? (events.find((event) => eventKey(event) === dossierEvent) ?? null) : null,
    [events, dossierEvent],
  );
  const eventArc = eventArcFor(openEvent, seedLocation ?? "US-NY-NYC-MN");

  const { travelLinks, roadFlow } = useMemo(() => {
    if (level === 2) {
      return {
        travelLinks: [] as Array<{ from: [number, number]; to: [number, number]; weight: number }>,
        roadFlow: new Map<PatchId, number>(),
      };
    }
    const centroids = patchCentroids(PATCH_TREE);
    const matrix = buildTravelMatrix(PATCH_TREE, level, centroids, {
      totalDailyTravelers: TRAVEL_SCALE[level],
      hubBoost: HUB_BOOST[level],
      ...TRAVEL_CALIBRATION[level],
    });
    const links: Array<{ from: [number, number]; to: [number, number]; weight: number }> = [];
    for (const [a, row] of matrix) {
      for (const [b, flow] of row) {
        if (a >= b) continue;
        const ca = centroids.get(a);
        const cb = centroids.get(b);
        if (ca && cb) links.push({ from: ca, to: cb, weight: flow });
      }
    }
    return {
      travelLinks: links.sort((x, y) => y.weight - x.weight).slice(0, 36),
      roadFlow: level === 1 ? roadFlowShares(matrix) : new Map<PatchId, number>(),
    };
  }, [level]);

  return (
    <MapPanel
      tree={PATCH_TREE}
      level={level}
      epiFor={epiFor}
      params={effectiveParams}
      contactModifier={contactModifier}
      alert={<CollapseBanner />}
      trust={resolveTrust(config, "contact")}
      strain={config.strain ?? 0}
      militarized={activeKinds(config, day).includes("guardDeployment")}
      darkZone={activeKinds(config, day).includes("darkZone")}
      selected={selected}
      onSelect={selectPatch}
      onLevelChange={setLevel}
      focused={focused}
      onToggleFocus={onToggleFocus}
      compact={compact}
      links={travelLinks}
      roadFlow={roadFlow}
      milestones={milestones}
      focusedMilestone={focusedEvent}
      eventArc={eventArc}
      pulseMilestone={
        lastArrival?.patch && eventKey(lastArrival) !== dossierEvent ? eventKey(lastArrival) : null
      }
      onMilestoneSelect={(id) => {
        focusEvent(focusedEvent === id ? null : id);
        const event = events.find((entry) => eventKey(entry) === id);
        if (event?.patch) {
          selectPatch(event.patch);
          setLevel(levelForRegion(event.patch));
        }
      }}
    />
  );
}
