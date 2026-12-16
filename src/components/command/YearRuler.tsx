import { useEffect, useMemo, useRef, useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { branchFor } from "@/data/threads";
import type { Slip } from "@/lib/aging";
import { eventKey } from "@/lib/event-key";
import { buildSessionTape, type TapePip } from "@/lib/session-tape";
import type { ScheduledTransmission } from "@/lib/threads";
import {
  absHourOf,
  dayOfHour,
  nextStop,
  stampOf,
  stopAhead,
  stopsOf,
  WATCH_SPANS,
  type WatchSpan,
  windowRange,
} from "@/lib/watch-line";
import { activeOf } from "@/sim/aggregate";
import { ACT_LABELS } from "@/sim/events/runtime";
import { HORIZON_DAYS } from "@/sim/interventions";
import { STORIES } from "@/sim/stories";
import { HOURS_PER_DAY, hourOf } from "@/sim/time";
import type { ActId } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const HORIZON_HOURS = HORIZON_DAYS * HOURS_PER_DAY;

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Month boundaries as day offsets from the run's start date. */
function monthStarts(startDate: string): { day: number; label: string }[] {
  const start = new Date(`${startDate}T00:00:00Z`);
  const marks: { day: number; label: string }[] = [];
  let last = "";
  for (let day = 0; day <= HORIZON_DAYS; day += 1) {
    const date = new Date(start.getTime() + day * 86400000);
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    if (key !== last) {
      last = key;
      marks.push({ day, label: MONTHS[date.getUTCMonth()] });
    }
  }
  return marks;
}

interface ActBand {
  act: ActId;
  from: number;
  to: number;
  label: string;
}

/** Act bands from the programme's own acts, made contiguous at their gaps. */
function actBands(events: readonly { day: number; act?: ActId }[]): ActBand[] {
  const byAct = new Map<ActId, { from: number; to: number }>();
  for (const event of events) {
    if (event.act === undefined) continue;
    const band = byAct.get(event.act);
    if (!band) byAct.set(event.act, { from: event.day, to: event.day });
    else {
      band.from = Math.min(band.from, event.day);
      band.to = Math.max(band.to, event.day);
    }
  }
  const acts = [...byAct.keys()].sort((a, b) => a - b);
  return acts.map((act, index) => {
    const band = byAct.get(act) as { from: number; to: number };
    const nextFrom =
      index + 1 < acts.length ? (byAct.get(acts[index + 1])?.from ?? HORIZON_DAYS) : HORIZON_DAYS;
    return {
      act,
      from: index === 0 ? 0 : band.from,
      to: index + 1 < acts.length ? Math.max(band.to, nextFrom) : HORIZON_DAYS,
      label: ACT_LABELS[act],
    };
  });
}

function useTrackWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof ResizeObserver === "undefined") {
      setWidth(Math.round(element.getBoundingClientRect().width));
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(element);
    setWidth(Math.round(element.getBoundingClientRect().width));
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

const pad = (n: number, size: number): string => String(n).padStart(size, "0");

export function YearRuler() {
  const day = useSandbox((s) => s.day);
  const engineDay = useSandbox((s) => s.engine.day);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const history = useSandbox((s) => s.history);
  const level = useSandbox((s) => s.level);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const selectedOrder = useSandbox((s) => s.selectedOrder);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const config = useSandbox((s) => s.config);
  const openDossier = useSandbox((s) => s.openDossier);
  const slips = useSlips();
  const hour = useWatch((s) => s.hour);
  const span = useWatch((s) => s.span);
  const reportDay = useWatch((s) => s.reportDay);
  const view = useWatch((s) => s.view);
  const setSpan = useWatch((s) => s.setSpan);
  const scrubTo = useWatch((s) => s.scrubTo);

  const openEvent = dossierEvent
    ? events.find((entry) => eventKey(entry) === dossierEvent)
    : undefined;
  const headAbs = openEvent ? absHourOf(openEvent.day, hourOf(openEvent)) : absHourOf(day, hour);
  const [trackRef, trackWidth] = useTrackWidth<HTMLDivElement>();
  const [overviewRef, overviewWidth] = useTrackWidth<HTMLDivElement>();
  const [dragging, setDragging] = useState(false);
  const [readout, setReadout] = useState<string | null>(null);
  const drag = useRef<{ startX: number; startAbs: number } | null>(null);

  const stops = useMemo(
    () => stopsOf({ events, resolutions, threads, day, horizon: HORIZON_DAYS }),
    [events, resolutions, threads, day],
  );
  const aheadHour = stopAhead({ stops, from: headAbs, day, horizon: HORIZON_DAYS });
  const ahead = nextStop(stops, headAbs);
  const window = windowRange({
    anchor: headAbs,
    span,
    start: null,
    horizonHours: HORIZON_HOURS,
  });
  const pxPerHour = trackWidth > 0 ? trackWidth / (span * HOURS_PER_DAY) : 0;
  const xOf = (abs: number): number => (abs - window.start) * pxPerHour;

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

  const visibleEvents = useMemo(
    () => events.filter((entry) => entry.level <= level),
    [events, level],
  );
  const scheduledProgramme = useMemo(
    () =>
      (config.story === undefined ? [] : STORIES[config.story].beats)
        .filter((beat) => beat.atDay !== undefined)
        .map((beat) => ({
          id: beat.id,
          day: beat.atDay as number,
          hour: hourOf(beat),
          title: beat.title,
          severity: beat.severity,
          major: beat.actions !== undefined,
        })),
    [config.story],
  );
  const arrivedIds = useMemo(() => new Set(events.map((entry) => entry.id)), [events]);
  const acts = useMemo(() => actBands(events), [events]);
  const months = useMemo(() => monthStarts(config.startDate), [config.startDate]);

  const activeSeries = useMemo(() => {
    const points: { day: number; active: number }[] = [];
    for (const recorded of history.days) {
      const snapshot = history.at(recorded);
      const world = snapshot?.aggregates.get("WORLD");
      if (world) points.push({ day: recorded, active: activeOf(world) });
    }
    return points;
  }, [history]);

  const maxActive = activeSeries.reduce((max, point) => Math.max(max, point.active), 1);
  const logMax = Math.log10(maxActive + 1);

  const projection = useMemo(() => {
    if (!openEvent || !selectedOrder || !openEvent.actions?.includes(selectedOrder)) return null;
    const branch = branchFor(selectedOrder, config.seed);
    if (!branch) return null;
    return branch.followUps.map((followUp) => ({
      id: followUp.id,
      title: followUp.title,
      absHour: absHourOf(openEvent.day + followUp.afterDays, hourOf(followUp)),
    }));
  }, [openEvent, selectedOrder, config.seed]);

  const promises = threads.scheduled;

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    // Marks own their click: a press on one never starts a scrub.
    if ((event.target as Element).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startAbs: headAbs };
    setDragging(true);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!drag.current || pxPerHour <= 0) return;
    const delta = (drag.current.startX - event.clientX) / pxPerHour;
    const next = Math.round(drag.current.startAbs + delta);
    if (next !== absHourOf(useSandbox.getState().day, useWatch.getState().hour)) scrubTo(next);
  };
  const endDrag = (): void => {
    drag.current = null;
    setDragging(false);
  };

  const onOverviewPointer = (event: React.PointerEvent<HTMLDivElement>): void => {
    if ((event.target as Element).closest("button")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    scrubDay(Math.round(ratio * HORIZON_DAYS));
  };
  const scrubDay = (targetDay: number): void => {
    scrubTo(targetDay * HOURS_PER_DAY);
  };
  const onSliderKey = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    scrubTo(headAbs + direction * (event.shiftKey ? HOURS_PER_DAY : 1));
  };

  const announce = (line: string): void => setReadout(line);

  /** A mark that opens a file: move the head to its hour first, then open. */
  const openPip = (pip: TapePip): void => {
    // The head moves only for a mark that has happened: seeking a future hour
    // would advance the run, and the future stays sealed.
    if (pip.state !== "future") scrubTo(absHourOf(pip.day, pip.hour));
    if (pip.kind === "echo") {
      // An echo points back at the decision that opened it, even sealed.
      const target =
        pip.arcTo === null ? undefined : tape.pips.find((entry) => entry.id === pip.arcTo);
      const key = target?.fileKey ?? pip.fileKey;
      if (key !== null) openDossier(key);
      announce(
        `D${pip.day} · ECHO · ${pip.state === "future" ? "SEALED" : pip.precluded ? "PRECLUDED" : "RETURNED"}${pip.cause === null ? "" : ` · ${pip.cause}`}`,
      );
      return;
    }
    if (pip.state === "future") {
      // The future stays sealed: the hour and the kind, never the title.
      announce(`D${pip.day} · SCHEDULED ${pip.kind.toUpperCase()} · AWAITING SWEEP`);
      return;
    }
    if (pip.fileKey !== null) openDossier(pip.fileKey);
    announce(`D${pip.day} · ${pip.kind === "decision" ? "ORDER" : "FILE"} · ${pip.label}`);
  };

  const jumpAct = (band: ActBand): void => {
    const abs = band.from * HOURS_PER_DAY;
    scrubTo(abs);
    announce(`ACT ${band.act + 1} · ${band.label} · JUMPED TO ${stampOf(abs)}`);
  };

  const openSlip = (slip: Slip): void => {
    scrubTo(absHourOf(slip.receivedDay, hourOf(slip.event)));
    openDossier(slip.key);
    announce(
      `D${slip.receivedDay} · WINDOW · ${slip.event.title}${slip.deadlineDay === null ? "" : ` · DUE D${slip.deadlineDay}`}`,
    );
  };

  const openPromise = (promise: ScheduledTransmission): void => {
    const flag = threads.flags.find((entry) => entry.id === promise.flagId);
    const source =
      flag === undefined ? undefined : events.find((entry) => entry.id === flag.sourceEventId);
    // A promise still ahead of the run is never fast-forwarded to: only its
    // decision opens, and the head stays where it is.
    if (promise.dueDay <= engineDay) scrubTo(absHourOf(promise.dueDay, hourOf(promise)));
    if (source !== undefined) openDossier(eventKey(source));
    announce(
      `D${promise.dueDay} · PROMISE DUE · ${source === undefined ? "AWAITING RETURN" : "OPENING THE DECISION"}`,
    );
  };

  const windowHours = window.end - window.start;
  const gridStyle = {
    "--wl-dayw": `${pxPerHour * HOURS_PER_DAY}px`,
    "--wl-hourw": `${pxPerHour}px`,
  } as React.CSSProperties;

  const curvePath = (() => {
    if (trackWidth <= 0 || activeSeries.length === 0) return "";
    const points = activeSeries
      .map((point) => {
        const x = xOf(point.day * HOURS_PER_DAY);
        const y = 26 - (Math.log10(point.active + 1) / logMax) * 24;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter((_, index) => index < activeSeries.length);
    return points.length > 1 ? `M${points.join(" L")}` : "";
  })();

  const overviewCurve = (() => {
    if (overviewWidth <= 0) return "";
    const counts = new Array(HORIZON_DAYS + 1).fill(0);
    for (const event of visibleEvents) counts[Math.max(0, Math.min(HORIZON_DAYS, event.day))] += 1;
    let max = 1;
    for (const count of counts) max = Math.max(max, count);
    const points = counts.map((count, index) => {
      const x = (index / HORIZON_DAYS) * overviewWidth;
      const y = 20 - (count / max) * 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `M0,20 L${points.join(" L")} L${overviewWidth},20 Z`;
  })();

  const nowLabel = stampOf(headAbs);
  const nextLabel =
    ahead !== null
      ? stampOf(ahead.absHour)
      : aheadHour !== null
        ? aheadHour.kind === "midnight"
          ? `D${String(day + 1).padStart(3, "0")} · 00:00`
          : stampOf(aheadHour.absHour)
        : "END OF YEAR";
  const windowLabel = `D${pad(dayOfHour(window.start) + 1, 3)}-D${pad(dayOfHour(window.end), 3)}`;

  return (
    <section className="wl-ruler" aria-label="The year">
      <div className="wl-ruler-head">
        <span>
          <b>YEAR</b> · THE WATCH LINE
        </span>
        <span>
          {reportDay === null && view.kind === "return" ? <b>RE: RETURN</b> : <b>{nowLabel}</b>}
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a span group of buttons is the ruler's scale switch; a fieldset would add form semantics nothing submits. */}
        <span className="wl-spans" role="group" aria-label="Working row span">
          {WATCH_SPANS.map((option: WatchSpan) => (
            <button
              key={option}
              type="button"
              className="wl-span"
              aria-pressed={span === option}
              onClick={() => setSpan(option)}
            >
              {option}D
            </button>
          ))}
        </span>
      </div>

      <div
        ref={trackRef}
        className="wl-track-wrap"
        data-dragging={dragging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="wl-track">
          {/* The scrub handle is the slider; the marks over it are buttons,
              and a slider may not own focusable children. */}
          <div
            className="wl-slider"
            role="slider"
            tabIndex={0}
            aria-label="Run position in hours"
            aria-valuemin={0}
            aria-valuemax={HORIZON_HOURS}
            aria-valuenow={headAbs}
            aria-valuetext={`Day ${day}, ${pad(hour, 2)}:00`}
            onKeyDown={onSliderKey}
            data-testid="ruler-slider"
          />
          <div className="wl-months" aria-hidden="true">
            {months.map((month) => {
              const x = xOf(month.day * HOURS_PER_DAY);
              if (x < -20 || x > trackWidth) return null;
              return (
                <span key={month.day} className="wl-month" style={{ left: `${x}px` }}>
                  {month.label}
                </span>
              );
            })}
          </div>
          <div className="wl-acts">
            {acts.map((band) => {
              const left = xOf(band.from * HOURS_PER_DAY);
              const width = Math.max(0, xOf(band.to * HOURS_PER_DAY) - left);
              return (
                <button
                  key={band.act}
                  type="button"
                  className="wl-act-line"
                  data-testid="ruler-act"
                  data-act={band.act}
                  style={{ left: `${left}px`, width: `${width}px` }}
                  aria-label={`Act ${band.act + 1}, ${band.label}: jump to ${stampOf(band.from * HOURS_PER_DAY)}`}
                  title={`ACT ${band.act + 1} · ${band.label.toUpperCase()} · JUMP TO ${stampOf(band.from * HOURS_PER_DAY)}`}
                  onClick={() => jumpAct(band)}
                >
                  <span aria-hidden="true">{band.label}</span>
                </button>
              );
            })}
          </div>
          <div
            className="wl-grid"
            data-dense={pxPerHour < 2}
            style={gridStyle}
            aria-hidden="true"
          />
          <svg className="wl-curve" width={trackWidth} height={26} aria-hidden="true">
            <title>Active cases across the year, log scale</title>
            <path
              d={curvePath}
              fill="none"
              stroke="var(--wl-muted)"
              strokeWidth={1}
              opacity={0.55}
            />
          </svg>
          <div className="wl-pips">
            {tape.pips.map((pip) => {
              const abs = absHourOf(pip.day, pip.hour);
              if (abs < window.start || abs > window.end) return null;
              const height = pip.kind === "echo" ? 8 : pip.kind === "decision" ? 18 : 12;
              const label =
                pip.state === "future"
                  ? `D${pip.day} · SCHEDULED ${pip.kind.toUpperCase()} · AWAITING SWEEP`
                  : `D${pip.day} · ${pip.kind.toUpperCase()} · ${pip.label}${pip.cause === null ? "" : ` · ${pip.cause}`}${pip.precluded ? " · PRECLUDED" : ""}`;
              return (
                <button
                  key={pip.id}
                  type="button"
                  className="wl-pip"
                  data-testid="ruler-pip"
                  data-pip={pip.id}
                  data-kind={pip.kind}
                  data-state={
                    pip.kind === "echo"
                      ? pip.precluded
                        ? "precluded"
                        : pip.state === "past"
                          ? "done"
                          : "pending"
                      : pip.state === "open"
                        ? "open"
                        : pip.kind === "decision"
                          ? "issued"
                          : pip.state === "future"
                            ? "pending"
                            : "past"
                  }
                  data-major={
                    pip.kind === "event" &&
                    events.find((entry) => eventKey(entry) === pip.fileKey)?.actions?.length
                      ? "true"
                      : undefined
                  }
                  data-precluded={pip.precluded || undefined}
                  aria-label={label}
                  title={label}
                  onClick={() => openPip(pip)}
                  style={{ left: `${xOf(abs)}px`, "--h": `${height}px` } as React.CSSProperties}
                />
              );
            })}
            {scheduledProgramme
              .filter((entry) => !arrivedIds.has(entry.id))
              .map((entry) => {
                const abs = absHourOf(entry.day, entry.hour);
                if (abs < window.start || abs > window.end) return null;
                const label = `D${entry.day} · SCHEDULED · AWAITING SWEEP`;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className="wl-pip"
                    data-testid="ruler-scheduled"
                    data-kind="scheduled"
                    data-state={abs <= headAbs ? "past" : "pending"}
                    data-major={entry.major || undefined}
                    aria-label={label}
                    title={label}
                    onClick={() => announce(label)}
                    style={
                      {
                        left: `${xOf(abs)}px`,
                        "--h": `${entry.major ? 18 : 10}px`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
          </div>
          <div className="wl-marks">
            {slips.map((slip) => {
              const from = absHourOf(slip.receivedDay, hourOf(slip.event));
              const to = slip.deadlineDay === null ? null : absHourOf(slip.deadlineDay, 23);
              if (to === null || to < window.start || from > window.end) return null;
              const color = slip.overdue ? "var(--wl-red)" : "var(--wl-yellow)";
              const left = xOf(from);
              const label = `Response window: ${slip.event.title}${slip.deadlineDay === null ? "" : `, due D${slip.deadlineDay}`}${slip.overdue ? ", overdue" : ""}`;
              return (
                <button
                  key={slip.key}
                  type="button"
                  className="wl-window-hit"
                  data-testid="ruler-window"
                  style={{ left: `${left}px`, width: `${Math.max(24, xOf(to) - left)}px`, color }}
                  aria-label={label}
                  title={label}
                  onClick={() => openSlip(slip)}
                >
                  <span className="wl-window-bar" />
                  <span
                    className="wl-window-mark"
                    style={{ left: `${Math.max(0, xOf(to) - left)}px` }}
                  />
                </button>
              );
            })}
          </div>
          {projection && projection.length > 0 && (
            <>
              <div
                className="wl-proj-band"
                title="Projected follow-ups after your order - no detail until they land"
                style={{
                  left: `${xOf(absHourOf(openEvent?.day ?? day, hourOf(openEvent ?? { id: "x" })))}px`,
                  width: `${Math.max(0, xOf(projection[projection.length - 1].absHour) - xOf(absHourOf(openEvent?.day ?? day, hourOf(openEvent ?? { id: "x" }))))}px`,
                }}
                aria-hidden="true"
              />
              {projection.map((entry) => (
                <span
                  key={entry.id}
                  className="wl-proj-dia"
                  style={{ left: `${xOf(entry.absHour)}px` }}
                  title="Projected follow-up - files when it lands"
                  aria-hidden="true"
                />
              ))}
            </>
          )}
          <svg className="wl-threads" width={trackWidth} height={18} aria-hidden="true">
            {tape.arcs
              .filter((arc) => !arc.precluded)
              .map((arc) => {
                const fromAbs = (arc.fromPosition / 100) * HORIZON_HOURS;
                const toAbs = (arc.toPosition / 100) * HORIZON_HOURS;
                const x1 = xOf(toAbs);
                const x2 = xOf(fromAbs);
                const mid = (x1 + x2) / 2;
                return (
                  <g key={arc.id}>
                    <path
                      className="wl-thread"
                      d={`M${x1},18 Q${mid},${18 - Math.min(16, Math.abs(x2 - x1) / 3)} ${x2},18`}
                      data-solid={arc.future ? "false" : "true"}
                    >
                      <title>
                        {arc.future
                          ? "Echo thread · sealed"
                          : "Echo thread · return to its decision"}
                      </title>
                    </path>
                    <rect className="wl-thread-cap" x={x1 - 1} y={17} width={2} height={2} />
                  </g>
                );
              })}
          </svg>
          <div
            className="wl-under-head"
            style={{
              left: `${xOf(absHourOf(day, 0))}px`,
              width: openEvent
                ? `${Math.max(1, (slips.find((slip) => slip.event.id === openEvent.id)?.windowDays ?? 2) * HOURS_PER_DAY * pxPerHour)}px`
                : `${HOURS_PER_DAY * pxPerHour}px`,
            }}
            aria-hidden="true"
          />
          <div className="wl-head" style={{ left: `${xOf(headAbs)}px` }} aria-hidden="true" />
        </div>
      </div>

      <div ref={overviewRef} className="wl-overview">
        <div
          className="wl-ov-slider"
          role="slider"
          tabIndex={0}
          aria-label="The run, whole year"
          aria-valuemin={0}
          aria-valuemax={HORIZON_DAYS}
          aria-valuenow={day}
          aria-valuetext={`Day ${day}`}
          onKeyDown={onSliderKey}
          onPointerDown={onOverviewPointer}
          data-testid="overview-slider"
        />
        {acts.map((band) => (
          <button
            key={band.act}
            type="button"
            className="wl-ov-act"
            data-testid="overview-act"
            data-act={band.act}
            style={{
              left: `${(band.from / HORIZON_DAYS) * 100}%`,
              width: `${((band.to - band.from) / HORIZON_DAYS) * 100}%`,
            }}
            aria-label={`Act ${band.act + 1}, ${band.label}: jump to day ${band.from}`}
            title={`ACT ${band.act + 1} · ${band.label.toUpperCase()} · JUMP TO D${band.from}`}
            onClick={() => jumpAct(band)}
          >
            <span aria-hidden="true">{band.label}</span>
          </button>
        ))}
        <svg
          className="wl-ov-density"
          viewBox={`0 0 ${overviewWidth} 20`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <title>Transmission density across the year</title>
          <path
            d={overviewCurve}
            fill="color-mix(in srgb, var(--foreground) 8%, transparent)"
            stroke="color-mix(in srgb, var(--foreground) 18%, transparent)"
            strokeWidth={0.5}
          />
        </svg>
        {slips.map((slip) => (
          <button
            key={slip.key}
            type="button"
            className="wl-ov-mark"
            data-testid="overview-window"
            style={{ left: `${((slip.deadlineDay ?? slip.receivedDay) / HORIZON_DAYS) * 100}%` }}
            aria-label={`Response window: ${slip.event.title}${slip.deadlineDay === null ? "" : `, due D${slip.deadlineDay}`}`}
            title={`RESPONSE WINDOW · ${slip.event.title}${slip.deadlineDay === null ? "" : ` · DUE D${slip.deadlineDay}`}`}
            onClick={() => openSlip(slip)}
          />
        ))}
        {promises.map((promise) => (
          <button
            key={promise.id}
            type="button"
            className="wl-ov-dia"
            data-testid="overview-promise"
            data-filled={threads.returns.some((entry) => entry.id === promise.id) || undefined}
            style={{ left: `${(promise.dueDay / HORIZON_DAYS) * 100}%` }}
            aria-label={`Promise due day ${promise.dueDay}: open the decision that made it`}
            title={`PROMISE DUE · D${promise.dueDay} · OPENS THE DECISION`}
            onClick={() => openPromise(promise)}
          />
        ))}
        <span
          className="wl-ov-window"
          title="The working row's window"
          style={{
            left: `${(window.start / HORIZON_HOURS) * 100}%`,
            width: `${(windowHours / HORIZON_HOURS) * 100}%`,
          }}
        />
        <span className="wl-ov-head" title={nowLabel} />
        <span className="wl-ov-horizon" title={`Horizon D${HORIZON_DAYS}`} />
      </div>

      <ul className="wl-legend" aria-label="Ruler key">
        {[
          "PIP OPENS ITS FILE",
          "ECHO AND THREAD SHOW ITS DECISION",
          "PROMISE JUMPS TO ITS HOUR",
          "BAR IS THE RESPONSE WINDOW",
          "CURVE IS ACTIVE CASES",
          "ACT WORD JUMPS TO ITS START",
          "DIAMOND PROJECTS A FOLLOW-UP",
          "SCHEDULED STAYS SEALED",
        ].map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <div className="wl-ruler-meta">
        <span>
          NOW <b>{nowLabel}</b>
        </span>
        <span>
          NEXT <b>{nextLabel}</b>
        </span>
        <span>
          WINDOW <b>{windowLabel}</b>
        </span>
        <span
          role="status"
          aria-live="polite"
          data-testid="ruler-readout"
          className={readout === null ? "sr-only" : "basis-full text-foreground"}
        >
          {readout}
        </span>
      </div>
    </section>
  );
}
