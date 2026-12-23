import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { CommandErrorBoundary } from "@/components/command/CommandErrorBoundary";
import { CommandPalette } from "@/components/command/CommandPalette";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { RunMenu } from "@/components/command/OperationsDeck";

// The verdict screen carries the charts: load it when a run ends.
const RunVerdict = lazy(() =>
  import("@/components/command/RunVerdict").then((module) => ({ default: module.RunVerdict })),
);

import { ThemeShift } from "@/components/command/ThemeShift";
import { useAudioEffects } from "@/components/command/useAudioEffects";

// The archive carries every entry's text: load it when it is first opened.
const ArchiveOverlay = lazy(() =>
  import("@/components/dashboard/ArchiveOverlay").then((module) => ({
    default: module.ArchiveOverlay,
  })),
);

import { DeskLines } from "@/components/period/DeskLines";
import { FileSheet, Receipt } from "@/components/period/FileSheet";
import { PeriodHead } from "@/components/period/PeriodHead";
import { PeriodKeys } from "@/components/period/PeriodKeys";
import { PeriodShell } from "@/components/period/PeriodShell";
import { PinStrip } from "@/components/period/PinStrip";
import { PromiseLedger } from "@/components/period/PromiseLedger";
import { QueueColumn } from "@/components/period/QueueColumn";
import { SituationField } from "@/components/period/SituationField";
import { WatchInstrument } from "@/components/period/WatchInstrument";
import { WireStrip } from "@/components/period/WireStrip";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { HudOverlay } from "@/components/shd/kit";
import { isDesignLabRoute, isKitRoute } from "@/lib/routes";

// The kit gallery is a design route (?kit), not part of the game: load it only
// when that route is opened.
const KitGallery = lazy(() =>
  import("@/components/shd/kit/KitGallery").then((module) => ({ default: module.KitGallery })),
);

// The design lab is a dev route (?proto) for side-by-side A/B variants: load it
// only when that route is opened.
const DesignLab = lazy(() =>
  import("@/components/design-lab/DesignLab").then((module) => ({ default: module.DesignLab })),
);

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { previewDirective } from "@/lib/choice";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { PlaybackLoop } from "@/lib/playback";
import { levelForRegion } from "@/lib/regions";
import { decodeShareCode } from "@/lib/scenario";
import { loadBriefingSeen } from "@/lib/settings";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useTelemetry } from "@/lib/use-telemetry";
import { HORIZON_DAYS } from "@/sim/interventions";
import type { Level } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const isLevel = (value: number): value is Level => value === 0 || value === 1 || value === 2;

function AppShell() {
  useAudioEffects();
  useTelemetry();
  const reducedMotion = useReducedMotion();
  const playing = useSandbox((s) => s.playing);
  const archiveOpen = useSandbox((s) => s.archiveOpen);
  const verdictOpen = useSandbox((s) => s.verdictOpen);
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

  const level = useSandbox((s) => s.level);
  const selected = useSandbox((s) => s.selectedPatch);
  const dossierEventId = useSandbox((s) => s.dossierEvent);
  const desk = useWatch((s) => s.desk);
  const view = useWatch((s) => s.view);
  // A document is open in the dock: the map steps back at board width.
  const fileOpen =
    desk !== "queue" && desk !== "promises" && (view.kind === "return" || dossierEventId !== null);

  // The field briefing opens itself once, on the first load. Closing it files
  // the fact, so a reload does not repeat it.
  useEffect(() => {
    if (loadBriefingSeen()) return;
    useSandbox.getState().openBriefing();
  }, []);

  // A decision takes focus when it opens and hands it back when it closes.
  const previousFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    const open = dossierEventId !== null;
    if (open) {
      if (!wasOpen.current) previousFocus.current = document.activeElement as HTMLElement | null;
      // Every file, not only the first: a switch brings the file desk forward,
      // focuses the new title and starts it at its top.
      useWatch.getState().setDesk("file");
      document.getElementById("decision-title")?.focus();
      const scroller = document.getElementById("file");
      if (scroller) scroller.scrollTop = 0;
    } else if (wasOpen.current) {
      const target = previousFocus.current;
      if (target?.isConnected) target.focus();
    }
    wasOpen.current = open;
  }, [dossierEventId]);

  // Declared after the URL init effect on purpose: effects run in order, so a
  // deep link is read before the app rewrites the query with the live view.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("level", String(level));
    if (selected) url.searchParams.set("region", selected);
    else url.searchParams.delete("region");
    window.history.replaceState(null, "", url);
  }, [level, selected]);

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
        if (state.archiveOpen) state.closeArchive();
        else if (useWatch.getState().view.kind === "return") useWatch.getState().closeReturn();
        else if (state.dossierEvent) state.closeDossier();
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
      const watch = useWatch.getState();
      const head = state.day * 24 + watch.hour;
      const scrub = (delta: number): void => {
        watch.scrubTo(head + delta);
      };
      if (event.key === " ") {
        event.preventDefault();
        // Space walks the watch line; a running clock is held first.
        if (state.playing) state.hold();
        else watch.walk();
      } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        scrub(direction * (event.shiftKey ? 24 : 1));
      } else if (event.key === "Enter") {
        const dossier = state.dossierEvent
          ? state.events.find((entry) => eventKey(entry) === state.dossierEvent)
          : undefined;
        const action =
          state.selectedOrder && dossier?.actions?.includes(state.selectedOrder)
            ? state.selectedOrder
            : dossier?.actions?.[0];
        if (dossier && action && state.level > 0 && dossier.level > 0) {
          event.preventDefault();
          const resolved = state.resolutions.some((entry) => entry.eventId === dossier.id);
          const windowClosed =
            responseWindow(dossier.day, dossier.deadlineDays, state.engine.day)?.closed ?? false;
          // The keyboard path reads the same books as the issue bar: an order
          // the bar would disable is not issued by Enter either.
          const preview = previewDirective(action, state.config, state.engine.darkZone());
          if (
            state.day >= state.engine.day &&
            !resolved &&
            !windowClosed &&
            preview.disabledReason === null
          ) {
            if (preview.permanent) {
              // An irreversible order never commits from a single keypress:
              // Enter hands the gesture to the issue bar's hold control.
              document.querySelector<HTMLButtonElement>(`[data-hold-id="${action}"]`)?.focus();
            } else {
              // Close first so a new interrupt from the post-decision step can
              // open, exactly as a mouse order does.
              state.closeDossier();
              state.issueDirective(action, {
                eventId: dossier.id,
                level: dossier.level,
                patch: dossier.patch,
                day: dossier.day,
                deadlineDays: dossier.deadlineDays,
              });
            }
          }
        }
      } else if (event.key >= "1" && event.key <= "4") {
        const digit = Number(event.key);
        const dossier = state.dossierEvent
          ? state.events.find((entry) => eventKey(entry) === state.dossierEvent)
          : undefined;
        const action = digit <= 3 ? dossier?.actions?.[digit - 1] : undefined;
        // An open dossier with orders takes 1-3 to select an order; 4 and any
        // dossier without orders keep the speed shortcuts.
        if (dossier && action && state.level > 0 && dossier.level > 0) {
          event.preventDefault();
          state.selectOrder(action);
          return;
        }
        state.setSpeed(speeds[digit - 1]);
      } else if (event.key === "r" || event.key === "R") {
        if (state.runEnd === null) return;
        event.preventDefault();
        state.rewind();
      } else if (event.key === "n" || event.key === "N") {
        // NOW is idempotent: from a past file it returns, from the live file
        // it only reopens the current one.
        event.preventDefault();
        useWatch.getState().returnToLive();
      } else if (event.key === "0") {
        const dossier = state.dossierEvent
          ? state.events.find((entry) => eventKey(entry) === state.dossierEvent)
          : undefined;
        if (
          dossier &&
          state.level > 0 &&
          dossier.level > 0 &&
          state.day >= state.engine.day &&
          !state.resolutions.some((entry) => entry.eventId === dossier.id)
        ) {
          event.preventDefault();
          state.closeDossier();
          state.holdEvent(dossier.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <TooltipProvider delay={0}>
      <ThemeShift reducedMotion={reducedMotion} />
      <HudOverlay />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:border focus:border-border focus:bg-card focus:px-2 focus:py-1 focus:text-xs"
      >
        Skip to main content
      </a>
      {verdictOpen && (
        <Suspense fallback={null}>
          <RunVerdict />
        </Suspense>
      )}
      <PeriodShell
        bar={<PeriodHead />}
        field={
          <>
            <SituationField fileOpen={fileOpen} />
            <PinStrip />
          </>
        }
        lines={<DeskLines />}
        wire={<WireStrip />}
        file={
          desk === "queue" ? (
            <QueueColumn />
          ) : desk === "promises" ? (
            <PromiseLedger />
          ) : fileOpen ? (
            <FileSheet />
          ) : (
            <>
              <WatchInstrument />
              {/* The receipt is the dock's confirmation of the last order. */}
              <Receipt />
            </>
          )
        }
        keys={
          <PeriodKeys
            trailing={
              <span className="flex items-center gap-1">
                <ControlsDialog />
                <KeycapSheet mapFocused={mapFocused} />
                <RunMenu label="···" />
              </span>
            }
          />
        }
      />
      {archiveOpen && (
        <Suspense fallback={null}>
          <ArchiveOverlay />
        </Suspense>
      )}
      <BriefingDialog />
      <CommandPalette />
      <Toaster />
    </TooltipProvider>
  );
}

export default function App() {
  if (typeof window !== "undefined" && isDesignLabRoute(window.location.search)) {
    return (
      <CommandErrorBoundary>
        <Suspense fallback={null}>
          <DesignLab />
        </Suspense>
      </CommandErrorBoundary>
    );
  }
  if (typeof window !== "undefined" && isKitRoute(window.location.search)) {
    return (
      <CommandErrorBoundary>
        <Suspense fallback={null}>
          <KitGallery />
        </Suspense>
      </CommandErrorBoundary>
    );
  }
  return (
    <CommandErrorBoundary>
      <AppShell />
    </CommandErrorBoundary>
  );
}
