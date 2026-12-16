import { useMemo } from "react";
import { BookOpen } from "@/components/shd/icons";
import { buildSessionTape, type TapePip } from "@/lib/session-tape";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { pad2, pad3 } from "./periodChrome";

function toneOf(pip: TapePip): string {
  if (pip.kind === "decision") return "amber";
  if (pip.kind === "echo" && pip.precluded) return "bad";
  return "";
}

function wordOf(pip: TapePip): string {
  if (pip.kind === "decision") return "ISSUED";
  if (pip.kind === "echo") return pip.precluded ? "PRECLUDED" : "RETURN";
  return pip.state === "open" ? "OPEN" : "FILED";
}

/**
 * The period log under the queue: the run's own tape, past and open marks
 * only, newest first. It is a reading of the tape, never a second copy.
 */
export function PeriodLog({ compact = false }: { compact?: boolean }) {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const engineDay = useSandbox((s) => s.engine.day);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);

  const pips = useMemo(
    () =>
      buildSessionTape({
        events,
        resolutions,
        threads,
        queue: arrivalQueue,
        day,
        engineDay,
        horizon: HORIZON_DAYS,
        openEventKey: dossierEvent,
      }).pips,
    [events, resolutions, threads, arrivalQueue, day, engineDay, dossierEvent],
  );
  const lines = pips
    .filter((pip) => pip.state !== "future")
    .sort((a, b) => b.day - a.day || b.hour - a.hour)
    .slice(0, 14);
  if (compact) {
    const newest = lines[0];
    return (
      <span className="q-tape" data-readout="tape">
        {newest
          ? `D${pad3(newest.day)} ${pad2(newest.hour)}:00 · ${wordOf(newest)} · ${newest.label}`
          : "NO MARKS ON THE TAPE"}
      </span>
    );
  }
  return (
    <div className="op-logblock" data-readout="tape">
      <div className="op-col-head op-small">
        <BookOpen className="op-ico" aria-hidden="true" />
        <h2>Period log</h2>
        <span className="op-count">{pad2(lines.length)}</span>
      </div>
      <ol className="op-log" aria-live="polite">
        {lines.map((pip) => (
          <li key={pip.id} data-tone={toneOf(pip) || undefined}>
            <span className="d">
              D{pad3(pip.day)} {pad2(pip.hour)}:00
            </span>
            <span>
              {wordOf(pip)} · {pip.label}
            </span>
          </li>
        ))}
        {lines.length === 0 && <li>NO MARKS ON THE TAPE</li>}
      </ol>
    </div>
  );
}
