import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EventDossier } from "@/components/dashboard/EventDossier";
import { Header } from "@/components/dashboard/Header";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { RegionReadout } from "@/components/dashboard/RegionReadout";
import { ResolutionCenter } from "@/components/dashboard/ResolutionCenter";
import { type MapMilestone, MapPanel } from "@/components/map/MapPanel";
import { HudOverlay } from "@/components/shd/HudOverlay";
import { isKitRoute, KitGallery } from "@/components/shd/kit";
import { useResizableSize } from "@/components/shd/useResizableSize";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { appConfig } from "@/config/app";
import { patchCentroids } from "@/data/geo";
import { ABELS_DEPARTMENT_STORE } from "@/data/pois";
import { eventKey } from "@/lib/event-key";
import { PlaybackLoop } from "@/lib/playback";
import { levelForRegion } from "@/lib/regions";
import { roadFlowShares } from "@/lib/roads";
import { decodeShareCode } from "@/lib/scenario";
import { sumLeaves } from "@/sim/aggregate";
import { surgedCapacityPer100k, surgeOf } from "@/sim/capacity";
import { TRAVEL_SCALE } from "@/sim/engine";
import { combinedModifier, HORIZON_DAYS } from "@/sim/interventions";
import { buildTravelMatrix, HUB_BOOST, TRAVEL_CALIBRATION } from "@/sim/travel";
import { viewNodes } from "@/sim/tree";
import type { Level, PatchEpi, PatchId } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";

const isLevel = (value: number): value is Level => value === 0 || value === 1 || value === 2;

function AppShell() {
  const playing = useSandbox((s) => s.playing);
  const loopRef = useRef<PlaybackLoop | null>(null);
  const urlInitRef = useRef(false);
  useEffect(() => {
    if (!playing) {
      loopRef.current?.stop();
      return;
    }
    const loop = new PlaybackLoop({
      advance: (days) => useSandbox.getState().advanceDays(days),
      getSpeed: () => useSandbox.getState().speed,
      getDay: () => useSandbox.getState().day,
      maxDays: HORIZON_DAYS,
      onComplete: () => useSandbox.getState().pause(),
    });
    loop.start();
    loopRef.current = loop;
    return () => loop.stop();
  }, [playing]);

  useEffect(() => {
    // StrictMode re-runs effects: a second read would see the URL this app
    // just rewrote from the first render and undo the deep link.
    if (urlInitRef.current) return;
    urlInitRef.current = true;
    const query = new URLSearchParams(window.location.search);
    const seed = query.get("seed");
    if (seed) {
      try {
        useSandbox.getState().loadScenario(decodeShareCode(seed));
      } catch {
        // invalid permalink - keep the default run
      }
      // The seed is a one-time import: leaving it in the URL would resurrect
      // the shared scenario on reload after the user has edited the run.
      const url = new URL(window.location.href);
      url.searchParams.delete("seed");
      window.history.replaceState(null, "", url);
    }

    const region = query.get("region");
    if (region && PATCH_TREE.nodes.has(region)) {
      useSandbox.getState().selectPatch(region);
      if (!query.has("level")) useSandbox.getState().setLevel(levelForRegion(region));
    }

    const levelParam = query.get("level");
    const level = levelParam === null || levelParam.trim() === "" ? Number.NaN : Number(levelParam);
    if (Number.isInteger(level) && isLevel(level)) useSandbox.getState().setLevel(level);
  }, []);

  const rail = useResizableSize({
    storageKey: "dollar-flu:rail-width",
    initial: 420,
    min: 320,
    max: 640,
    direction: "left",
    label: "Resize side panel",
  });
  const mapPane = useResizableSize({
    storageKey: "dollar-flu:map-height",
    initial: 340,
    min: 220,
    max: 620,
    direction: "down",
    orientation: "horizontal",
    label: "Resize map",
  });
  const [mapFocused, setMapFocused] = useState(false);
  const mapFocusedRef = useRef(false);
  mapFocusedRef.current = mapFocused;

  useEffect(() => {
    // Keyboard shortcuts for playback; ignored while typing, while a control
    // has focus, or in a dialog (Escape aside, which dialogs do not own).
    const speeds = [1, 4, 16, 64] as const;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.defaultPrevented || event.repeat) return;
      const target = event.target instanceof Element ? event.target : null;
      const typing = target?.closest("input, textarea, select, [contenteditable=true]");
      const state = useSandbox.getState();
      if (event.key === "Escape") {
        if (state.dossierEvent) state.closeDossier();
        else if (document.querySelector("[role=dialog]")) return;
        else if (mapFocusedRef.current) setMapFocused(false);
        else state.selectPatch(null);
        return;
      }
      if (typing || document.querySelector("[role=dialog]")) return;
      // Space/arrows belong to the focused control (button, slider, link...).
      const control = target?.closest("button, a, [role=slider], [role=button], summary");
      if (
        control &&
        [" ", "Enter", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)
      ) {
        return;
      }
      if (event.key === " ") {
        event.preventDefault();
        if (state.playing) state.pause();
        else state.play();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        state.stepOnce();
      } else if (event.key >= "1" && event.key <= "4") {
        state.setSpeed(speeds[Number(event.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const engine = useSandbox((s) => s.engine);
  const history = useSandbox((s) => s.history);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const params = useSandbox((s) => s.config.params);
  const config = useSandbox((s) => s.config);
  const seedLocation = useSandbox((s) => s.config.seedLocation);
  const events = useSandbox((s) => s.events);
  const focusedEvent = useSandbox((s) => s.focusedEvent);
  const focusEvent = useSandbox((s) => s.focusEvent);
  const selected = useSandbox((s) => s.selectedPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const selectPatch = useSandbox((s) => s.selectPatch);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("level", String(level));
    if (selected) url.searchParams.set("region", selected);
    else url.searchParams.delete("region");
    window.history.replaceState(null, "", url);
  }, [level, selected]);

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
  const capacityPer100k = surgedCapacityPer100k(params, surgeOf(config, day));
  const effectiveParams = useMemo(
    () => (capacityPer100k === params.capacityPer100k ? params : { ...params, capacityPer100k }),
    [params, capacityPer100k],
  );
  const viewNodeIds = useMemo(() => viewNodes(PATCH_TREE, level), [level]);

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
    return [
      {
        id: "patient-zero",
        patch: seedLocation ?? "US-NY-NYC-MN",
        label: "Patient zero",
        severity: "danger",
        level: levelForRegion(seedLocation ?? "US-NY-NYC-MN"),
        // The Manhattan patch is the whole borough; the story starts in
        // Abel's Department Store, so pin the exact store instead of the centroid.
        point:
          (seedLocation ?? "US-NY-NYC-MN") === "US-NY-NYC-MN" ? ABELS_DEPARTMENT_STORE : undefined,
      },
      ...pins,
    ];
  }, [events, seedLocation, day]);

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
    <TooltipProvider delay={0}>
      <HudOverlay />
      <div className="flex min-h-dvh flex-col gap-3 p-3 text-foreground lg:h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:border focus:border-border focus:bg-card focus:px-2 focus:py-1 focus:text-xs"
        >
          Skip to main content
        </a>
        <Header />

        <main
          id="main"
          style={{ "--rail": `${rail.size}px` } as CSSProperties}
          className={`relative grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-visible lg:overflow-hidden ${
            mapFocused ? "lg:grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_var(--rail)]"
          }`}
        >
          {!mapFocused && (
            <div
              {...rail.handleProps}
              className="absolute inset-y-0 right-(--rail) z-10 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none lg:flex"
            >
              <span className="h-full w-px bg-border transition-colors hover:bg-primary focus-visible:bg-primary" />
            </div>
          )}
          <section className="flex min-h-0 flex-col gap-3">
            <div
              style={{ "--map-h": `${mapPane.size}px` } as CSSProperties}
              className={`flex min-h-0 flex-col ${mapFocused ? "flex-1" : "lg:h-(--map-h)"}`}
            >
              <MapPanel
                tree={PATCH_TREE}
                level={level}
                epiFor={epiFor}
                params={effectiveParams}
                contactModifier={contactModifier}
                selected={selected}
                onSelect={selectPatch}
                onLevelChange={setLevel}
                focused={mapFocused}
                onToggleFocus={() => setMapFocused((value) => !value)}
                links={travelLinks}
                roadFlow={roadFlow}
                milestones={milestones}
                focusedMilestone={focusedEvent}
                onMilestoneSelect={(id) => {
                  focusEvent(focusedEvent === id ? null : id);
                  const event = events.find((entry) => eventKey(entry) === id);
                  if (event?.patch) {
                    selectPatch(event.patch);
                    setLevel(levelForRegion(event.patch));
                  }
                }}
              />
            </div>
            {!mapFocused && (
              <div
                {...mapPane.handleProps}
                className="group hidden h-3 cursor-row-resize touch-none items-center justify-center outline-none lg:flex"
              >
                <span className="h-px w-full bg-border transition-colors group-hover:bg-primary group-focus-visible:bg-primary" />
              </div>
            )}
            {!mapFocused && <ResolutionCenter />}
          </section>

          {!mapFocused && (
            <aside className="relative flex min-h-0 flex-col gap-3 lg:overflow-y-auto">
              <EventDossier />
              <RegionReadout
                tree={PATCH_TREE}
                level={level}
                nodes={viewNodeIds}
                epiFor={epiFor}
                params={effectiveParams}
                contactModifier={contactModifier}
                selected={selected}
                onSelect={selectPatch}
                history={history}
                day={day}
              />
              <KpiRow />
            </aside>
          )}
        </main>

        <footer className="mt-auto hidden shrink-0 flex-wrap items-center gap-3 font-data text-xs uppercase tracking-widest text-muted-foreground sm:flex">
          {[
            ["SPACE", "Play / pause"],
            ["→", "Step"],
            ["1-4", "Speed"],
            mapFocused
              ? ["ESC", "Exit focus"]
              : selected
                ? ["ESC", "Clear region"]
                : ["CLICK", "Inspect region"],
          ].map(([key, label]) => (
            <span key={key} className="flex items-center gap-1">
              <kbd className="border border-border px-1 text-foreground">{key}</kbd>
              {label}
            </span>
          ))}
          <Tooltip>
            <TooltipTrigger
              render={
                <a
                  href={`${appConfig.repoUrl}/commit/${__GIT_COMMIT__.replace(/\+$/, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto transition-colors hover:text-foreground"
                />
              }
            >
              v{appConfig.version}
            </TooltipTrigger>
            <TooltipContent>
              Built from commit {__GIT_COMMIT__}
              {__GIT_COMMIT__.endsWith("+") ? " with uncommitted changes" : ""} ·{" "}
              {appConfig.repoUrl.replace("https://", "")}
            </TooltipContent>
          </Tooltip>
        </footer>
      </div>
      <Toaster />
    </TooltipProvider>
  );
}

export default function App() {
  if (typeof window !== "undefined" && isKitRoute(window.location.search)) {
    return <KitGallery />;
  }
  return <AppShell />;
}
