import { useEffect, useRef, useState } from "react";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { CommandBar } from "@/components/command/CommandBar";
import { CommandErrorBoundary } from "@/components/command/CommandErrorBoundary";
import { CommandShell } from "@/components/command/CommandShell";
import { DayBeat } from "@/components/command/DayReport";
import { DossierRail } from "@/components/command/DossierRail";
import { MapStage } from "@/components/command/MapStage";
import { OperationsDeck } from "@/components/command/OperationsDeck";
import { QueueStrip } from "@/components/command/QueueStrip";
import { ResolutionStrip } from "@/components/command/ResolutionStrip";
import { RunVerdict } from "@/components/command/RunVerdict";
import { SessionTape } from "@/components/command/SessionTape";
import { StatusChipRow } from "@/components/command/StatusChipRow";
import { StatusRail } from "@/components/command/StatusRail";
import { TeamStrip } from "@/components/command/TeamStrip";
import { ThemeShift } from "@/components/command/ThemeShift";
import { useAudioEffects } from "@/components/command/useAudioEffects";
import { ArchiveOverlay } from "@/components/dashboard/ArchiveOverlay";
import { EventHero } from "@/components/dashboard/EventDossier";
import { LogBody } from "@/components/dashboard/LogBody";
import { HudOverlay, isKitRoute, KeycapBar, KitGallery } from "@/components/shd/kit";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { appConfig } from "@/config/app";
import { previewDirective } from "@/lib/choice";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { keybindsFor } from "@/lib/keybinds";
import { PlaybackLoop } from "@/lib/playback";
import { levelForRegion } from "@/lib/regions";
import { decodeShareCode } from "@/lib/scenario";
import { loadBriefingSeen } from "@/lib/settings";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useTelemetry } from "@/lib/use-telemetry";
import { HORIZON_DAYS } from "@/sim/interventions";
import type { Level } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";

const isLevel = (value: number): value is Level => value === 0 || value === 1 || value === 2;

function AppShell() {
  useAudioEffects();
  useTelemetry();
  const reducedMotion = useReducedMotion();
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

  const level = useSandbox((s) => s.level);
  const selected = useSandbox((s) => s.selectedPatch);
  const day = useSandbox((s) => s.day);
  const dossierEventId = useSandbox((s) => s.dossierEvent);
  const runEnd = useSandbox((s) => s.runEnd);
  const runEvents = useSandbox((s) => s.events);
  // With a decision open, 1-3 are orders and 4 is the only speed key left.
  const dossierRecord = dossierEventId
    ? runEvents.find((entry) => eventKey(entry) === dossierEventId)
    : undefined;
  const openOrders = (dossierRecord?.actions?.length ?? 0) > 0;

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
    if (open && !wasOpen.current) {
      previousFocus.current = document.activeElement as HTMLElement | null;
      document.getElementById("decision-title")?.focus();
    } else if (!open && wasOpen.current) {
      const target = previousFocus.current;
      if (target && target.isConnected) target.focus();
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
      // A decision with orders is stamped before the day can move: the gate
      // the advance control shows is the same gate the keys obey.
      const openEvent = state.dossierEvent
        ? state.events.find((entry) => eventKey(entry) === state.dossierEvent)
        : undefined;
      const gated =
        openEvent !== undefined &&
        (openEvent.actions?.length ?? 0) > 0 &&
        !state.resolutions.some((entry) => entry.eventId === openEvent.id);
      if (event.key === " ") {
        event.preventDefault();
        // An open decision owns Space: it resolves the day once stamped.
        // With no decision open, Space holds the clock and resumes it.
        if (state.dossierEvent) {
          if (!gated) state.stepPrimary();
        } else if (state.playing) state.hold();
        else state.play();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!gated) state.stepPrimary();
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
          if (state.day >= state.engine.day && !resolved && !windowClosed) {
            if (previewDirective(action, state.config).permanent) {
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
      <RunVerdict />
      <CommandShell
        focused={mapFocused}
        bar={
          <>
            <CommandBar mapFocused={mapFocused} />
            <StatusChipRow />
          </>
        }
        forecast={
          <>
            <DayBeat />
            <ResolutionStrip />
          </>
        }
        dossier={<DossierRail />}
        decision={dossierRecord ? <EventHero event={dossierRecord} /> : undefined}
        queue={
          dossierRecord ? (
            <div className="min-h-0">
              <QueueStrip />
            </div>
          ) : undefined
        }
        log={dossierRecord ? <LogBody virtualize compact className="min-h-0 flex-1" /> : undefined}
        tape={<SessionTape />}
        map={
          <div className="relative flex min-h-0 flex-1 flex-col">
            <MapStage
              focused={mapFocused}
              compact={dossierRecord !== undefined}
              onToggleFocus={() => setMapFocused((value) => !value)}
            />
            {reducedMotion ? null : <div key={day} className="day-sweep" aria-hidden="true" />}
          </div>
        }
        status={<StatusRail />}
        operations={
          <>
            <TeamStrip />
            <OperationsDeck />
          </>
        }
        keys={
          <KeycapBar
            className="mt-auto hidden shrink-0 sm:flex"
            items={keybindsFor({
              mapFocused,
              selected,
              hasOrders: openOrders,
              canRewind: runEnd !== null,
            })}
            trailing={
              <Tooltip>
                <TooltipTrigger
                  render={
                    <a
                      href={`${appConfig.repoUrl}/commit/${__GIT_COMMIT__.replace(/\+$/, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-foreground"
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
            }
          />
        }
      />
      <ArchiveOverlay />
      <BriefingDialog />
      <Toaster />
    </TooltipProvider>
  );
}

export default function App() {
  if (typeof window !== "undefined" && isKitRoute(window.location.search)) {
    return (
      <CommandErrorBoundary>
        <KitGallery />
      </CommandErrorBoundary>
    );
  }
  return (
    <CommandErrorBoundary>
      <AppShell />
    </CommandErrorBoundary>
  );
}
