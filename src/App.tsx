import { useEffect, useRef, useState } from "react";
import { AgingTray, useSlips } from "@/components/command/AgingTray";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { CommandBar } from "@/components/command/CommandBar";
import { CommandErrorBoundary } from "@/components/command/CommandErrorBoundary";
import { CommandShell } from "@/components/command/CommandShell";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { DayBeat, DayReportPage } from "@/components/command/DayReport";
import { HourGate } from "@/components/command/HourGate";
import { MapStage } from "@/components/command/MapStage";
import { ReturnPage } from "@/components/command/ReturnPage";
import { RunVerdict } from "@/components/command/RunVerdict";
import { SessionTape } from "@/components/command/SessionTape";
import { StatusRail } from "@/components/command/StatusRail";
import { ThemeShift } from "@/components/command/ThemeShift";
import { useAudioEffects } from "@/components/command/useAudioEffects";
import { useFileNav } from "@/components/command/useFileNav";
import { YearRuler } from "@/components/command/YearRuler";
import { ArchiveOverlay } from "@/components/dashboard/ArchiveOverlay";
import { DecisionBank, EventHero, ResolutionMemo } from "@/components/dashboard/EventDossier";
import { BracketButton, HudOverlay, isKitRoute, KeycapBar, KitGallery } from "@/components/shd/kit";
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
import { activeOf } from "@/sim/aggregate";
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
  const fileNav = useFileNav();
  const dossierEventId = useSandbox((s) => s.dossierEvent);
  const runEnd = useSandbox((s) => s.runEnd);
  const runEvents = useSandbox((s) => s.events);
  const reportDay = useWatch((s) => s.reportDay);
  const watchView = useWatch((s) => s.view);
  const walkLines = useWatch((s) => s.walkLines);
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
      <RunVerdict />
      <CommandShell
        focused={mapFocused}
        bar={<CommandBar mapFocused={mapFocused} />}
        ruler={<YearRuler />}
        tray={<AgingTray />}
        gate={<HourGate />}
        file={
          reportDay !== null ? (
            <DayReportPage day={reportDay} />
          ) : watchView.kind === "return" ? (
            <ReturnPage returnKey={watchView.key} cause={watchView.cause} />
          ) : dossierRecord ? (
            <EventHero event={dossierRecord} showDecisions={false} />
          ) : (
            <IdleBay />
          )
        }
        orders={dossierRecord && reportDay === null ? <DecisionBank event={dossierRecord} /> : null}
        scope={
          <ScopeSection
            compact={dossierRecord !== undefined}
            focused={mapFocused && dossierRecord === undefined}
            onToggleFocus={() => setMapFocused((value) => !value)}
          />
        }
        instruments={<StatusRail />}
        tape={
          <div className="flex min-h-0 flex-1 flex-col">
            {walkLines.map((line) => (
              <p
                key={line}
                className="border-b border-border px-2 py-1 font-data text-xs tracking-[0.04em] text-muted-foreground"
              >
                {line}
              </p>
            ))}
            <DayBeat />
            <SessionTape />
          </div>
        }
        keys={
          <KeycapBar
            className="mt-auto hidden shrink-0 min-[600px]:flex"
            items={keybindsFor({
              mapFocused,
              selected,
              hasOrders: openOrders,
              canRewind: runEnd !== null,
              reviewing: fileNav.behind,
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

/**
 * The situation scope: the map instrument in the body column, with the scope's
 * own head and foot. It is a permanent contextual instrument, never the hero
 * while a file is open.
 */
function ScopeSection({
  compact,
  focused,
  onToggleFocus,
}: {
  compact: boolean;
  focused: boolean;
  onToggleFocus: () => void;
}) {
  const engine = useSandbox((s) => s.engine);
  const selected = useSandbox((s) => s.selectedPatch);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const reducedMotion = useReducedMotion();
  const { rt } = useSituationReadout();
  const world = engine.aggregate("WORLD");
  const nyc = engine.aggregate("US-NY-NYC");
  const us = engine.aggregate("US");
  const focus = selected ?? (level === 0 ? "WORLD" : level === 1 ? "US" : "US-NY-NYC");
  return (
    <section
      aria-label="Situation scope"
      data-readout="scope"
      className="flex min-h-0 flex-1 flex-col border-t border-border"
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-border px-2.5 py-1 font-data text-xs tracking-[0.08em] text-muted-foreground">
        <span className="min-w-0 truncate">
          SITUATION SCOPE · <b className="font-normal text-foreground">{focus}</b>
        </span>
        <span className="shrink-0">Rt {rt.toFixed(2)}</span>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col px-2 pt-1">
        <MapStage focused={focused} compact={compact} onToggleFocus={onToggleFocus} />
        {reducedMotion ? null : <div key={day} className="day-sweep" aria-hidden="true" />}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-border px-2.5 py-1 font-data text-xs text-muted-foreground">
        <span>
          WORLD{" "}
          <b className="font-normal text-foreground">{activeOf(world).toLocaleString("en-US")}</b>{" "}
          ACTIVE
        </span>
        <span>
          NYC <b className="font-normal text-foreground">{activeOf(nyc).toLocaleString("en-US")}</b>
        </span>
        <span>
          HOSP <b className="font-normal text-foreground">{us.h.toLocaleString("en-US")}</b>
        </span>
      </div>
    </section>
  );
}

/** The bay with no slip open: the last memo, then a designed empty page that hands the queue back. */
function IdleBay() {
  const slips = useSlips();
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const openDossier = useSandbox((s) => s.openDossier);
  const resolutions = useSandbox((s) => s.resolutions);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const day = useSandbox((s) => s.day);
  const last = resolutions[resolutions.length - 1];
  const returns = scheduled.filter((entry) => entry.dueDay >= day).slice(0, 4);
  const next =
    slips.find((slip) => slip.disposition === "ESCALATED") ??
    slips.find((slip) => slip.disposition === "UNREAD") ??
    slips[0];
  const open = (): void => {
    if (!next) return;
    const queued = arrivalQueue.some((entry) => eventKey(entry) === next.key);
    if (queued) revealArrival(next.key);
    else openDossier(next.key);
  };
  return (
    <div data-testid="idle-bay" data-readout="file" className="bay flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2.5 border-b border-border bg-card px-3 py-1.5 font-data text-xs tracking-[0.06em] text-muted-foreground">
        <span className="hud-meta">TRANSMISSION</span>
        <span className="ml-auto hud-meta">
          QUEUE <b className="font-normal text-foreground">{slips.length}</b>
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-start gap-3 overflow-y-auto py-3">
        {last !== undefined && <ResolutionMemo resolution={last} returns={returns} />}
        <span className="hud-meta hud-meta-sub px-4">No slip open</span>
        <h2 className="hud-title px-4 text-xl font-semibold">The bay is clear</h2>
        <p className="hud-secondary max-w-prose px-4">
          The tray holds the queue. Open a slip to read it at full length; its orders wait at the
          foot of the page and its evidence faces it.
        </p>
        {next && (
          <BracketButton variant="bracket" size="sm" className="mx-4" onClick={open}>
            Open · {next.event.title}
          </BracketButton>
        )}
      </div>
    </div>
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
