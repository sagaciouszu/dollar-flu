import { type KeyboardEvent, useMemo, useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { BracketButton, TickRule } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { escalationLine } from "@/lib/aging";
import { eventKey } from "@/lib/event-key";
import {
  buildSessionTape,
  type TapePip,
  type TapePipKind,
  type TapeQueue,
} from "@/lib/session-tape";
import { shiftTime } from "@/lib/shift";
import { cn } from "@/lib/utils";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";

const KIND_WORD: Record<TapePipKind, string> = {
  event: "event",
  decision: "decision",
  echo: "echo",
};

const SHAPE: Record<TapePipKind, string> = {
  event: "rounded-full border",
  decision: "border",
  echo: "rotate-45 border",
};

/** A mark's shape carries its kind with the colour: circle, square, diamond. */
function PipShape({ kind, className }: { kind: TapePipKind; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-shape={kind}
      className={cn("block h-2 w-2 border-current", SHAPE[kind], className)}
    />
  );
}

const stateTone = (pip: TapePip): string => {
  if (pip.state === "future") return "text-muted-foreground/40";
  if (pip.state === "open") return "text-primary";
  return "text-muted-foreground";
};

const stateWord = (pip: TapePip): string => {
  if (pip.state === "future") return "queued, awaiting sweep";
  if (pip.precluded) return "precluded";
  if (pip.state === "open") return "open, read head";
  return "past";
};

const pipLabel = (pip: TapePip): string =>
  `Day ${pip.day} ${shiftTime(pip.day, pip.hour)}, ${KIND_WORD[pip.kind]}, ${stateWord(pip)}: ${pip.label}` +
  (pip.cause ? ` · ${pip.cause}` : "");

const arcPath = (from: number, to: number): string => {
  const bend = (from - to) * 0.32;
  return `M ${to} 8 C ${to + bend} 1, ${from - bend} 1, ${from} 8`;
};

const padDay = (day: number): string => String(Math.max(0, day)).padStart(3, "0");

/** Arrow keys, Home and End walk a row of controls; Enter stays the button's own. */
function moveAlong(event: KeyboardEvent<HTMLElement>, selector: string): void {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  const index = controls.indexOf(document.activeElement as HTMLElement);
  if (index === -1) return;
  event.preventDefault();
  const next =
    event.key === "ArrowRight"
      ? Math.min(controls.length - 1, index + 1)
      : event.key === "ArrowLeft"
        ? Math.max(0, index - 1)
        : event.key === "Home"
          ? 0
          : controls.length - 1;
  controls[next]?.focus();
}

function TapeLegend() {
  return (
    <ul
      aria-hidden="true"
      className="hidden items-center gap-3 font-data text-xs tracking-widest text-muted-foreground uppercase sm:flex"
    >
      {(["event", "decision", "echo"] as const).map((kind) => (
        <li key={kind} className="flex items-center gap-1">
          <PipShape kind={kind} />
          {KIND_WORD[kind]}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <span className="relative flex h-2 w-2 items-center justify-center">
          <PipShape kind="echo" />
          <span className="absolute h-px w-3 rotate-45 bg-current" />
        </span>
        precluded
      </li>
    </ul>
  );
}

/**
 * The arrival queue as the tape carries it: how many wait, which is next, and
 * one OPEN. The queue strip is gone as a surface; its count and its head live
 * here, and a precluded arrival is already a struck mark on the tape.
 */
function TapeQueueLine({ queue, onOpen }: { queue: TapeQueue; onOpen: () => void }) {
  return (
    <div
      data-testid="tape-queue"
      className="flex min-w-0 flex-col gap-0.5 border-t border-border/40 pt-1 font-data text-xs tracking-widest uppercase"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-foreground">Queue</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{queue.pending} pending</span>
        <BracketButton
          size="sm"
          variant="bracket"
          className="ml-auto shrink-0"
          disabled={queue.next === null}
          onClick={onOpen}
        >
          {queue.next === null ? "Clear" : "Open"}
        </BracketButton>
      </div>
      {queue.next === null ? (
        <span className="truncate text-muted-foreground">No pending transmission</span>
      ) : (
        <span className="flex min-w-0 items-center gap-1">
          <span aria-hidden="true" className={SEVERITY_META[queue.next.severity].text}>
            {SEVERITY_META[queue.next.severity].glyph}
          </span>
          <span className="sr-only">{queue.next.severity}</span>
          <span className="min-w-0 flex-1 truncate text-foreground">{queue.next.title}</span>
          <span className="shrink-0 tabular-nums text-muted-foreground">
            D{queue.next.day} {shiftTime(queue.next.day, queue.next.hour)}
          </span>
        </span>
      )}
    </div>
  );
}

/**
 * The session tape: the run as one track of marks. A circle is an event, a
 * square a decision, a diamond an echo, and an arc returns each echo to the
 * decision that opened it. The amber read head parks on the open file. Past
 * marks open their file, future marks answer queued, and a precluded echo is
 * struck. It carries the arrival queue too: the pending count and the next
 * transmission to open.
 *
 * At board width it is the day ledger down the left edge: one row per day,
 * the read head marked, the queued intake tagged, the horizon named. Below
 * 1008 it is a compact strip: one line at 320 (head, next, queue, horizon,
 * open echoes) and the full pip track from 600.
 */
export function SessionTape() {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const escalating = useSlips().filter((slip) => slip.disposition === "ESCALATED");
  const [readout, setReadout] = useState<string | null>(null);

  const engineDay = engine.day;
  const tape = useMemo(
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
      }),
    [events, resolutions, threads, arrivalQueue, day, engineDay, dossierEvent],
  );
  const { pips, arcs, head, next, openEchoes, horizon, queue } = tape;
  const remaining = Math.max(0, horizon - engineDay);
  const queuedKeys = new Set(arrivalQueue.map(eventKey));

  const activate = (pip: TapePip): void => {
    if (queuedKeys.has(pip.fileKey ?? "")) {
      setReadout(`D${pip.day} · QUEUED · OPENING THE ARRIVAL`);
      if (pip.fileKey) revealArrival(pip.fileKey);
      return;
    }
    if (pip.state === "future") {
      setReadout(`D${pip.day} · QUEUED · AWAITING SWEEP`);
      return;
    }
    if (pip.precluded) setReadout(`D${pip.day} · PRECLUDED · ${pip.cause ?? "NO FILE"}`);
    if (pip.fileKey === null) {
      if (!pip.precluded) setReadout(`D${pip.day} · NO FILE`);
      return;
    }
    openDossier(pip.fileKey);
    if (!pip.precluded) setReadout(`D${pip.day} · OPEN · ${pip.label}`);
  };

  const openHead = (): void => {
    const pip = head.pipId === null ? null : pips.find((entry) => entry.id === head.pipId);
    if (pip) activate(pip);
    else setReadout(`D${head.day} · LIVE · NO FILE OPEN`);
  };
  const openNext = (): void => {
    if (next) activate(next);
    else setReadout("TAPE END · NO NEXT MARK");
  };
  const openEcho = (): void => {
    const echo =
      pips.find((pip) => pip.kind === "echo" && pip.state === "future" && !pip.precluded) ??
      pips.find((pip) => pip.kind === "echo");
    if (echo) activate(echo);
    else setReadout("NO ECHO ON TAPE");
  };
  const announceHorizon = (): void => setReadout(`HORIZON D${horizon} · ${remaining} DAYS OUT`);
  const openQueue = (): void => {
    if (queue.next === null) {
      setReadout("QUEUE CLEAR · NO PENDING TRANSMISSION");
      return;
    }
    setReadout(`D${queue.next.day} · QUEUE · ${queue.next.title}`);
    revealArrival(queue.next.key);
  };

  const ledger = useMemo(() => {
    const rows = new Map<number, TapePip[]>();
    for (const pip of pips) {
      const group = rows.get(pip.day) ?? [];
      group.push(pip);
      rows.set(pip.day, group);
    }
    return [...rows.entries()].sort((a, b) => a[0] - b[0]);
  }, [pips]);

  // The ledger is the run's shape, not a calendar: past and open days in
  // full, the next few ahead, and one line for the rest to the horizon.
  const pastOrOpen = ledger.filter(([, group]) => !group.every((pip) => pip.state === "future"));
  const ahead = ledger.filter(([, group]) => group.every((pip) => pip.state === "future"));
  const shownLedger = [...pastOrOpen, ...ahead.slice(0, 3)];
  const aheadRest = ahead.length - Math.min(3, ahead.length);

  const headAlign =
    head.position <= 4
      ? "translate-x-0 items-start"
      : head.position >= 96
        ? "-translate-x-full items-end"
        : "-translate-x-1/2 items-center";

  return (
    <section
      aria-label="Session tape"
      data-testid="session-tape"
      data-readout="tape"
      className="flex min-w-0 flex-col gap-1 border-t border-border/60 pt-1 board:min-h-0 board:flex-1 board:border-t-0 board:pt-0"
    >
      <div data-testid="tape-strip" className="flex min-w-0 flex-col gap-1 board:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="hud-meta hud-value hidden shrink-0 sm:inline">SESSION TAPE</span>
          <TickRule className="hidden min-w-2 flex-1 sm:block" />
          <p
            role="status"
            aria-live="polite"
            data-testid="tape-readout"
            className="sr-only min-w-0 font-data text-xs tracking-widest text-muted-foreground uppercase sm:not-sr-only sm:truncate"
          >
            {readout ??
              `${head.word} D${head.day} ${shiftTime(head.day, head.hour)} · ${head.label}`}
          </p>
        </div>

        <div
          role="toolbar"
          aria-label="Tape marks"
          data-testid="tape-ruler"
          className="relative hidden h-10 sm:block"
          onKeyDown={(event) => moveAlong(event, "[data-tape-pip]")}
        >
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-border"
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
          >
            {arcs.map((arc) => (
              <path
                key={arc.id}
                data-testid="tape-arc"
                data-from={arc.from}
                data-to={arc.to}
                data-from-day={arc.fromDay}
                data-to-day={arc.toDay}
                data-precluded={arc.precluded ? "true" : undefined}
                data-future={arc.future ? "true" : undefined}
                d={arcPath(arc.fromPosition, arc.toPosition)}
                fill="none"
                stroke="currentColor"
                strokeWidth={1}
                strokeDasharray={arc.future || arc.precluded ? "1 2" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border/70"
          />
          <span
            aria-hidden="true"
            data-testid="tape-horizon"
            className="absolute inset-y-0 right-0 z-[1] w-px bg-border"
          />
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 z-[1] font-data text-xs tracking-widest text-muted-foreground uppercase"
          >
            D{horizon} · HORIZON
          </span>

          {pips.map((pip) => (
            <button
              key={pip.id}
              type="button"
              data-tape-pip
              data-testid="tape-pip"
              data-pip={pip.id}
              data-kind={pip.kind}
              data-state={pip.state}
              data-day={pip.day}
              data-precluded={pip.precluded ? "true" : undefined}
              aria-current={pip.state === "open" ? "true" : undefined}
              aria-label={pipLabel(pip)}
              onClick={() => activate(pip)}
              style={{ left: `${pip.position}%` }}
              className={cn(
                "absolute top-1/2 z-[1] flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
                stateTone(pip),
              )}
            >
              <PipShape kind={pip.kind} />
              {pip.precluded && (
                <span
                  aria-hidden="true"
                  data-strike
                  className="absolute h-px w-3 rotate-45 bg-current"
                />
              )}
            </button>
          ))}

          <div
            aria-hidden="true"
            data-testid="tape-head"
            data-word={head.word}
            className={cn("pointer-events-none absolute inset-y-0 z-[2] flex flex-col", headAlign)}
            style={{ left: `${head.position}%` }}
          >
            <span className="font-data text-xs tracking-widest text-primary uppercase">
              {head.word}
            </span>
            <span className="w-px flex-1 bg-primary" />
          </div>
        </div>

        <TapeLegend />

        <div
          role="toolbar"
          aria-label="Tape summary"
          data-testid="tape-line"
          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-data text-xs tracking-wider text-muted-foreground uppercase sm:hidden"
          onKeyDown={(event) => moveAlong(event, "[data-tape-control]")}
        >
          <button
            type="button"
            data-tape-control
            onClick={openHead}
            className="min-w-0 flex-1 truncate text-left outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            Head <b className="font-normal text-foreground">D{head.day}</b>{" "}
            {shiftTime(head.day, head.hour)}
            {readout && <span className="text-muted-foreground"> · {readout}</span>}
          </button>
          <button
            type="button"
            data-tape-control
            onClick={openNext}
            className="shrink-0 outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            Next <b className="font-normal text-foreground">{next ? `D${next.day}` : "–"}</b>
            {next && <> {shiftTime(next.day, next.hour)}</>}
            {next?.state === "future" && <span className="sr-only"> queued, awaiting sweep</span>}
          </button>
          <button
            type="button"
            data-tape-control
            onClick={openQueue}
            className="shrink-0 outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            Queue <b className="font-normal text-foreground">{queue.pending}</b>
          </button>
          <button
            type="button"
            data-tape-control
            onClick={announceHorizon}
            className="shrink-0 outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            Horizon <b className="font-normal text-foreground">{remaining}D</b>
          </button>
          <button
            type="button"
            data-tape-control
            onClick={openEcho}
            aria-label={`${openEchoes} open echoes`}
            className="shrink-0 outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            Echo <b className="font-normal text-foreground">{openEchoes}</b>
          </button>
        </div>
      </div>

      {escalating.length > 0 && (
        <ol
          aria-label="Escalations"
          data-testid="tape-escalations"
          className="flex flex-col border-t border-border/60 font-data text-xs"
        >
          {escalating.map((slip) => (
            <li
              key={slip.key}
              className="grid grid-cols-[34px_58px_minmax(0,1fr)] gap-1.5 border-b border-dotted border-border px-2.5 py-0.5 text-muted-foreground"
            >
              <span className="tabular-nums">{slip.received}</span>
              <span className="text-destructive">ESCALATE</span>
              <span className="min-w-0 break-words">
                {escalationLine(slip).replace(/^ESCALATE · /, "")}
              </span>
            </li>
          ))}
        </ol>
      )}

      <nav
        data-testid="tape-ledger"
        className="hidden min-h-0 flex-col gap-1 board:flex"
        aria-label="Session tape"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="hud-meta hud-value">Session tape</span>
          <span className="font-data text-xs tracking-widest text-muted-foreground uppercase">
            D{horizon} · horizon
          </span>
        </div>
        <ol
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
          onKeyDown={(event) => moveAlong(event, "[data-tape-day]")}
        >
          {shownLedger.map(([rowDay, group]) => {
            const open = group.some((pip) => pip.state === "open");
            const queued = group.some((pip) => queuedKeys.has(pip.fileKey ?? ""));
            const future = group.every((pip) => pip.state === "future");
            const precluded = group.some((pip) => pip.precluded);
            const word = open
              ? head.word === "READ"
                ? "open"
                : "now"
              : precluded
                ? "precluded"
                : queued
                  ? "queued"
                  : future
                    ? "ahead"
                    : "past";
            const first = group.find((pip) => pip.fileKey !== null) ?? group[0];
            return (
              <li key={rowDay} className="border-b border-border/40 last:border-b-0">
                <button
                  type="button"
                  data-tape-day
                  data-day={rowDay}
                  data-state={word}
                  aria-current={open ? "true" : undefined}
                  aria-label={`D${padDay(rowDay)} · ${group.map((pip) => `${shiftTime(pip.day, pip.hour)} ${pip.label}`).join(" · ")} · ${word}`}
                  onClick={() => first && activate(first)}
                  className={cn(
                    "grid w-full min-w-0 grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-2 border-b border-dotted border-border/60 border-l-2 py-0.5 pl-1 text-left font-data text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
                    open
                      ? "border-l-primary text-primary"
                      : "border-l-transparent text-muted-foreground",
                  )}
                >
                  <span className="shrink-0 tabular-nums">
                    {shiftTime(rowDay, group[0]?.hour ?? 0)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {group
                      .map((pip) =>
                        group.length > 1
                          ? `${shiftTime(pip.day, pip.hour)} ${pip.label}`
                          : pip.label,
                      )
                      .join(" · ")}
                  </span>
                  <span className="shrink-0 tracking-widest uppercase">{word}</span>
                </button>
              </li>
            );
          })}
          {aheadRest > 0 && (
            <li className="px-1 py-0.5 font-data text-xs tracking-widest text-muted-foreground uppercase">
              {aheadRest} ahead {"//"} horizon D{HORIZON_DAYS}
            </li>
          )}
        </ol>
      </nav>
      <TapeQueueLine queue={queue} onOpen={openQueue} />
    </section>
  );
}
