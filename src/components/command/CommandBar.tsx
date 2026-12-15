import { ConditionChip, useSituationReadout } from "@/components/command/ConditionInstrument";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { RunMenu } from "@/components/command/OperationsDeck";
import { ShiftClock } from "@/components/command/ShiftClock";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { Pause, Play, SkipBack } from "@/components/shd/icons";
import { BracketButton, CommandBar as KitCommandBar } from "@/components/shd/kit";
import { appConfig } from "@/config/app";
import { eventKey } from "@/lib/event-key";
import { nextHorizon } from "@/lib/horizon";
import { nextBeat } from "@/lib/live-beat";
import { horizonJumpDays } from "@/lib/pacing";
import { HORIZON_DAYS } from "@/sim/interventions";
import { type Speed, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const SPEEDS: Speed[] = [1, 4, 16, 64];

/**
 * The console header: the watch's identity, the condition, the head's stamp
 * and chapter, the year line and the shift face, with the playback cluster.
 * The advance control lives in the hour gate; the bar keeps the clock.
 */
export function CommandBar({ mapFocused = false }: { mapFocused?: boolean } = {}) {
  const playing = useSandbox((s) => s.playing);
  const speed = useSandbox((s) => s.speed);
  const day = useSandbox((s) => s.day);
  const play = useSandbox((s) => s.play);
  const pause = useSandbox((s) => s.pause);
  const setSpeed = useSandbox((s) => s.setSpeed);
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
  const hour = useWatch((s) => s.hour);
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
  const chapter =
    events
      .filter((entry) => entry.chapter !== undefined && entry.day <= day)
      .sort((a, b) => a.day - b.day)
      .at(-1)?.chapter ?? "THE WATCH";
  const stamp = `${String(hour).padStart(2, "0")}:00`;

  return (
    <KitCommandBar
      className="wl-bar shrink-0"
      left={
        <div className="wl-brand">
          <span className="wl-mark">
            SHD <b>{"//"}</b> ISAC
          </span>
          <span className="wl-name">{appConfig.name}</span>
        </div>
      }
      center={
        <div data-readout="condition" className="wl-bar-centre">
          <ConditionChip focused={mapFocused} />
          <span className="wl-dayline">
            <b data-testid="clock-day">D{day}</b>
            <span>{stamp}</span>
            <span className="wl-chapter">{chapter.toUpperCase()}</span>
          </span>
          <ShiftClock />
        </div>
      }
      right={
        <>
          <span className="wl-yearline hidden sm:inline-flex">
            <b>{Math.max(0, HORIZON_DAYS - day)} DAYS LEFT</b>
            <span>
              D{day} / D{HORIZON_DAYS}
            </span>
          </span>
          <div className="wl-controls">
            {beat.kind === "rewind" && (
              <BracketButton
                variant="bracket"
                size="sm"
                aria-label="Rewind the run"
                disabled={beat.disabled}
                onClick={rewind}
              >
                <SkipBack aria-hidden="true" />
                <span className="hidden xl:inline">REWIND</span>
              </BracketButton>
            )}
            {jumpDays !== null && (
              <BracketButton
                variant="ghost"
                size="sm"
                className="hidden xl:inline-flex"
                aria-label={`Jump to next horizon in ${jumpDays} days`}
                onClick={() => advanceToHorizon(jumpDays)}
              >
                <span>JUMP</span>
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
            <BracketButton
              variant="ghost"
              size="sm"
              aria-label={`Speed ${speed}×`}
              disabled={!playing}
              className="tabular-nums"
              onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1)}
            >
              {speed}×
            </BracketButton>
            <ControlsDialog />
            <KeycapSheet mapFocused={mapFocused} />
            <RunMenu label="···" />
          </div>
        </>
      }
    />
  );
}
