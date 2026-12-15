import { ConditionChip, useSituationReadout } from "@/components/command/ConditionInstrument";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { ArrowRight, Pause, Play, SkipBack } from "@/components/shd/icons";
import { BracketButton, CommandBar as KitCommandBar } from "@/components/shd/kit";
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
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const engineDay = useSandbox((s) => s.engine.day);
  const runEnd = useSandbox((s) => s.runEnd);
  const rewind = useSandbox((s) => s.rewind);
  const interventions = useSandbox((s) => s.config.interventions);
  const { condition } = useSituationReadout();
  const openEvent = events.find((entry) => eventKey(entry) === dossierEvent);
  const beat = nextBeat({
    ended: runEnd !== null,
    openEvent,
    resolutions,
    scheduled,
    day,
    engineDay,
  });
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
          <ControlsDialog />
          <KeycapSheet mapFocused={mapFocused} />
        </>
      }
    />
  );
}
