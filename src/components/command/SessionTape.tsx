import { type KeyboardEvent, useMemo, useState } from "react";
import { TickRule } from "@/components/shd/kit";
import { buildSessionTape, type TapePip, type TapePipKind } from "@/lib/session-tape";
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
  `Day ${pip.day}, ${KIND_WORD[pip.kind]}, ${stateWord(pip)}: ${pip.label}` +
  (pip.cause ? ` · ${pip.cause}` : "");

const edgeAlign = (position: number): string =>
  position <= 1 ? "translate-x-0" : position >= 99 ? "-translate-x-full" : "-translate-x-1/2";

const arcPath = (from: number, to: number): string => {
  const bend = (from - to) * 0.32;
  return `M ${to} 8 C ${to + bend} 1, ${from - bend} 1, ${from} 8`;
};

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
      className="hidden items-center gap-3 font-data text-xs tracking-widest text-muted-foreground uppercase min-[600px]:flex"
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
 * The session tape: the run as one horizontal track of marks. A circle is an
 * event, a square a decision, a diamond an echo, and an arc returns each echo
 * to the decision that opened it. The amber read head parks on the open file.
 * Past marks open their file, future marks answer queued, and a precluded echo
 * is struck. Below 600 it is one line - head, next, horizon, open echoes - and
 * the marks return at 600.
 */
export function SessionTape() {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const [readout, setReadout] = useState<string | null>(null);

  const engineDay = engine.day;
  const tape = useMemo(
    () =>
      buildSessionTape({
        events,
        resolutions,
        threads,
        day,
        engineDay,
        horizon: HORIZON_DAYS,
        openEventKey: dossierEvent,
      }),
    [events, resolutions, threads, day, engineDay, dossierEvent],
  );
  const { pips, arcs, head, next, openEchoes, horizon } = tape;
  const remaining = Math.max(0, horizon - engineDay);

  const activate = (pip: TapePip): void => {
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
      className="flex min-w-0 flex-col gap-1 border-t border-border/60 pt-1"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="hud-meta hud-value hidden shrink-0 min-[600px]:inline">SESSION TAPE</span>
        <TickRule className="hidden min-w-2 flex-1 min-[600px]:block" />
        <p
          role="status"
          aria-live="polite"
          data-testid="tape-readout"
          className="sr-only min-w-0 font-data text-xs tracking-widest text-muted-foreground uppercase min-[600px]:not-sr-only min-[600px]:truncate"
        >
          {readout ?? `${head.word} D${head.day} · ${head.label}`}
        </p>
      </div>

      <div
        role="toolbar"
        aria-label="Tape marks"
        data-testid="tape-ruler"
        className="relative hidden h-10 min-[600px]:block"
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
              "absolute top-1/2 z-[1] flex h-6 w-6 -translate-y-1/2 items-center justify-center outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
              edgeAlign(pip.position),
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
        className="flex min-w-0 items-center gap-2 font-data text-xs tracking-wider text-muted-foreground uppercase min-[600px]:hidden"
        onKeyDown={(event) => moveAlong(event, "[data-tape-control]")}
      >
        <button
          type="button"
          data-tape-control
          onClick={openHead}
          className="min-w-0 flex-1 truncate text-left outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
        >
          {readout ?? (
            <>
              Head <b className="font-normal text-foreground">D{head.day}</b>
            </>
          )}
        </button>
        <button
          type="button"
          data-tape-control
          onClick={openNext}
          className="shrink-0 outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
        >
          Next <b className="font-normal text-foreground">{next ? `D${next.day}` : "–"}</b>
          {next?.state === "future" && <span className="sr-only"> queued, awaiting sweep</span>}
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
    </section>
  );
}
