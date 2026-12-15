import { ConditionChip, useSituationReadout } from "@/components/command/ConditionInstrument";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { RunMenu } from "@/components/command/OperationsDeck";
import { ShiftClock } from "@/components/command/ShiftClock";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { ArrowRight, Pause, Play, SkipBack } from "@/components/shd/icons";
import { BracketButton, Keycap, CommandBar as KitCommandBar } from "@/components/shd/kit";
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

/**
 * The console header: brand and the watch's sub-line, the case number, the
 * condition chip and the shift clock, then the day, the one advance control and
 * the playback cluster. The clock is the shift's face; the day count is data.
 */
export function CommandBar({ mapFocused = false }: { mapFocused?: boolean } = {}) {
  const playing = useSandbox((s) => s.playing);
  const speed = useSandbox((s) => s.speed);
  const day = useSandbox((s) => s.day);
  const seed = useSandbox((s) => s.config.seed);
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
      className="watch-bar shrink-0"
      left={
        <div className="flex min-w-0 flex-col">
          <h1 className="font-display text-base leading-none font-semibold tracking-[0.2em] uppercase">
            SHD
            <span className="px-1 text-muted-foreground">{"//"}</span>
            ISAC
          </h1>
          <span className="mt-px block font-data text-xs tracking-[0.1em] text-muted-foreground uppercase">
            {appConfig.name} · Watch desk
          </span>
        </div>
      }
      center={
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 md:gap-x-4">
          <span className="hidden font-data text-xs tracking-[0.08em] text-muted-foreground md:inline">
            CASE {seed}
          </span>
          <ConditionChip focused={mapFocused} />
          <ShiftClock />
        </div>
      }
      right={
        <>
          <div className="flex shrink-0 items-baseline gap-2">
            <span
              data-testid="clock-day"
              className="hud-glow font-data text-base whitespace-nowrap tabular-nums text-primary sm:text-lg"
            >
              D{day}
            </span>
            <span className="hidden font-data text-xs text-muted-foreground sm:inline">
              {dateFor(config.startDate, day)}
            </span>
          </div>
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
            <Keycap className="hidden sm:inline">SPACE</Keycap>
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
          <RunMenu label="···" />
        </>
      }
    />
  );
}
