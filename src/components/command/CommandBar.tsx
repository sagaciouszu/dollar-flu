import { useRef, useState } from "react";
import { ConditionChip, useSituationReadout } from "@/components/command/ConditionInstrument";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { AboutDialog } from "@/components/sandbox/AboutDialog";
import { ComparePanel } from "@/components/sandbox/ComparePanel";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { DebugDialog } from "@/components/sandbox/DebugDialog";
import { Archive, ArrowRight, MoreHorizontal, Pause, Play, SkipBack } from "@/components/shd/icons";
import { BracketButton, CommandBar as KitCommandBar, TerminalDialog } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { appConfig } from "@/config/app";
import { eventKey } from "@/lib/event-key";
import { nextHorizon } from "@/lib/horizon";
import { nextBeat } from "@/lib/live-beat";
import { horizonJumpDays } from "@/lib/pacing";
import { type Speed, useSandbox } from "@/store/sandbox";

const SPEEDS: Speed[] = [1, 4, 16, 64];

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function dateFor(startDate: string, day: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return dateFormatter.format(date);
}

function ShdMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-7 text-primary"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7L12 2.5Z" />
      <path d="M12 6.5 17 9.3v5.4L12 17.5 7 14.7V9.3L12 6.5Z" strokeWidth={0.8} />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Run menu: the dialogs that used to live in the dashboard header. */
export function RunMenu({ label }: { label?: string } = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const launchingRef = useRef(false);
  const runEnd = useSandbox((s) => s.runEnd);
  const openVerdict = useSandbox((s) => s.openVerdict);
  const openArchive = useSandbox((s) => s.openArchive);
  const openBriefing = useSandbox((s) => s.openBriefing);
  const abandonRun = useSandbox((s) => s.abandonRun);
  const launch = (action: () => void) => {
    launchingRef.current = true;
    setMenuOpen(false);
    setTimeout(action, 0);
  };
  return (
    <DropdownMenu
      open={menuOpen}
      onOpenChange={(open) => {
        setMenuOpen(open);
        if (open) launchingRef.current = false;
      }}
    >
      <DropdownMenuTrigger
        render={
          label ? (
            <BracketButton variant="ghost" size="sm" />
          ) : (
            <Button size="icon" variant="ghost" aria-label="Run menu" />
          )
        }
      >
        {label ?? <MoreHorizontal aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex flex-col gap-1 p-1"
        // When an item opens a dialog, let the dialog own focus instead of
        // restoring it to the (now hidden) menu item.
        finalFocus={() => (launchingRef.current ? null : true)}
      >
        {runEnd === null ? (
          <DropdownMenuItem onClick={() => launch(abandonRun)}>Abandon run</DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => launch(openVerdict)}>Run verdict</DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => launch(openBriefing)}>Field briefing</DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => openArchive())}>Archive</DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setCompareOpen(true))}>
          Compare runs
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setAboutOpen(true))}>
          About the model
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setDebugOpen(true))}>
          Debug log
        </DropdownMenuItem>
      </DropdownMenuContent>
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
      <DebugDialog open={debugOpen} onOpenChange={setDebugOpen} />
      <TerminalDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        title="COMPARE RUNS"
        subtitle="Two scenarios, one seed: what the response changed"
        className="max-w-4xl"
      >
        <ComparePanel />
      </TerminalDialog>
    </DropdownMenu>
  );
}

export function CommandBar({ mapFocused = false }: { mapFocused?: boolean } = {}) {
  const playing = useSandbox((s) => s.playing);
  const speed = useSandbox((s) => s.speed);
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const play = useSandbox((s) => s.play);
  const pause = useSandbox((s) => s.pause);
  const setSpeed = useSandbox((s) => s.setSpeed);
  const stepPrimary = useSandbox((s) => s.stepPrimary);
  const advanceToHorizon = useSandbox((s) => s.advanceToHorizon);
  const openArchive = useSandbox((s) => s.openArchive);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const engineDay = useSandbox((s) => s.engine.day);
  const runEnd = useSandbox((s) => s.runEnd);
  const rewind = useSandbox((s) => s.rewind);
  const openEvent = events.find((entry) => eventKey(entry) === dossierEvent);
  const beat = nextBeat({
    ended: runEnd !== null,
    openEvent,
    resolutions,
    scheduled,
    day,
    engineDay,
  });
  const interventions = useSandbox((s) => s.config.interventions);
  const { condition } = useSituationReadout();
  const next = nextHorizon({ day, interventions, scheduled, condition });
  const jumpDays = playing
    ? null
    : horizonJumpDays({
        queued: arrivalQueue.length + (dossierEvent === null ? 0 : 1),
        nextDays: next?.days ?? null,
      });

  return (
    <KitCommandBar
      left={
        <>
          <ShdMark />
          <div className="flex min-w-0 flex-col">
            <h1 className="hidden font-display text-xl leading-none font-semibold uppercase tracking-tight sm:block">
              {appConfig.name}
            </h1>
            <span className="flex items-center gap-1 truncate font-data text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <span className="text-primary" aria-hidden="true">
                ▸
              </span>
              <span>{"SHD // ISAC"}</span>
              <span className="hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline">{appConfig.tagline}</span>
            </span>
          </div>
        </>
      }
      center={
        <div className="flex min-w-0 items-center gap-2 overflow-hidden md:gap-3">
          <div className="flex shrink-0 flex-col items-end leading-none">
            <span
              data-testid="clock-day"
              className="hud-glow font-data text-lg whitespace-nowrap tabular-nums text-primary sm:text-xl"
            >
              DAY {String(day).padStart(3, "0")}
            </span>
            <span className="hidden font-data text-xs text-muted-foreground sm:inline">
              {dateFor(config.startDate, day)}
            </span>
          </div>
          <ConditionChip focused={mapFocused} />
        </div>
      }
      right={
        <>
          <BracketButton
            variant="bracket"
            size="sm"
            aria-label={beat.kind === "rewind" ? "Rewind the run" : "Advance day"}
            disabled={beat.disabled}
            onClick={beat.kind === "rewind" ? rewind : stepPrimary}
          >
            {beat.kind === "rewind" ? (
              <SkipBack aria-hidden="true" />
            ) : (
              <ArrowRight aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{beat.label.toUpperCase()}</span>
          </BracketButton>
          {jumpDays !== null && (
            <BracketButton
              variant="ghost"
              size="sm"
              aria-label={`Jump to next horizon in ${jumpDays} days`}
              onClick={() => advanceToHorizon(jumpDays)}
            >
              <span className="hidden sm:inline">JUMP</span>
              <span className="tabular-nums">{jumpDays}D</span>
            </BracketButton>
          )}
          <BracketButton
            variant="ghost"
            size="sm"
            aria-label={playing ? "Pause autoplay" : "Play autoplay"}
            aria-pressed={playing}
            onClick={playing ? pause : play}
          >
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </BracketButton>
          <fieldset aria-label="Speed" className="m-0 hidden items-center border-0 p-0 md:flex">
            {SPEEDS.map((option) => (
              <BracketButton
                key={option}
                variant="ghost"
                size="sm"
                aria-pressed={speed === option}
                aria-label={`Speed ${option}×`}
                disabled={!playing}
                className={speed === option ? "text-primary" : "text-muted-foreground"}
                onClick={() => setSpeed(option)}
              >
                {option}×
              </BracketButton>
            ))}
          </fieldset>
          <BracketButton
            variant="ghost"
            size="sm"
            className="hidden md:inline-flex"
            aria-label="Archive"
            onClick={() => openArchive()}
          >
            <Archive aria-hidden="true" />
            <span className="hidden md:inline">Archive</span>
          </BracketButton>
          <ControlsDialog />
          <KeycapSheet mapFocused={mapFocused} />
          <RunMenu />
        </>
      }
    />
  );
}
