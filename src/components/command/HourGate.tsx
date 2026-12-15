import { useSlips } from "@/components/command/AgingTray";
import { eventKey } from "@/lib/event-key";
import { SHIFT_RELIEF, shiftTime } from "@/lib/shift";
import { absHourOf, stampOf, stopAhead, stopsOf } from "@/lib/watch-line";
import { HORIZON_DAYS } from "@/sim/interventions";
import { hourOf } from "@/sim/time";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function dateFor(startDate: string, day: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return dateFormatter.format(date).toUpperCase();
}

/**
 * The hour gate: the advance control. It walks the day by hour and stops at
 * the next scheduled stop; an open transmission shuts it until the file is
 * issued, and a filed day report hands it back.
 */
export function HourGate() {
  const day = useSandbox((s) => s.day);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const config = useSandbox((s) => s.config);
  const runEnd = useSandbox((s) => s.runEnd);
  const slips = useSlips();
  const hour = useWatch((s) => s.hour);
  const reportDay = useWatch((s) => s.reportDay);
  const walk = useWatch((s) => s.walk);

  const openEvent = dossierEvent
    ? events.find((entry) => eventKey(entry) === dossierEvent)
    : undefined;
  const headAbs = openEvent ? absHourOf(openEvent.day, hourOf(openEvent)) : absHourOf(day, hour);
  const openUnissued =
    openEvent !== undefined &&
    (openEvent.actions?.length ?? 0) > 0 &&
    !resolutions.some((entry) => entry.eventId === openEvent.id);
  const slip = openEvent ? slips.find((entry) => entry.event.id === openEvent.id) : undefined;
  const stops = stopsOf({ events, resolutions, threads, day, horizon: HORIZON_DAYS });
  const ahead = stopAhead({ stops, from: headAbs, day, horizon: HORIZON_DAYS });
  const gapHours = ahead ? Math.max(0, ahead.absHour - headAbs) : 0;

  const stamp = stampOf(headAbs);
  const stampDay = openEvent?.day ?? day;
  const stampHour = openEvent ? hourOf(openEvent) : hour;
  const date = dateFor(config.startDate, stampDay);
  const face = shiftTime(stampDay, stampHour);
  const reported = reportDay !== null;

  const button = reported
    ? "RESUME THE WATCH"
    : openUnissued
      ? `ISSUE TO CLOSE ${stamp}`
      : ahead?.kind === "midnight"
        ? `CLOSE DAY D${String(day).padStart(3, "0")}`
        : ahead
          ? `NEXT BEAT ${stampOf(ahead.absHour)}`
          : "THE YEAR IS DONE";
  const why = reported
    ? `DAY REPORT FILED · D${String(reportDay ?? 0).padStart(3, "0")}`
    : openUnissued
      ? slip?.windowDays == null
        ? "OPEN TRANSMISSION"
        : `OPEN TRANSMISSION · ${slip.windowDays}H WINDOW`
      : runEnd !== null
        ? "RUN ENDED"
        : gapHours > 1
          ? `IDLE HOURS COMPRESS · ${gapHours}H`
          : "WATCH RUNNING";

  return (
    <div className="wl-gate" data-blocked={openUnissued || undefined}>
      <span className="wl-gate-read">
        <span className="wl-gate-dia" aria-hidden="true">
          ◈
        </span>
        <b>{stamp}</b>
        <span className="wl-gate-date">{date}</span>
        <span className="wl-gate-shift">
          SHIFT {face} · RELIEF {SHIFT_RELIEF}
        </span>
      </span>
      <button
        type="button"
        className="wl-gate-btn"
        data-live={!openUnissued && !reported && ahead !== null}
        disabled={openUnissued || (!reported && ahead === null)}
        onClick={walk}
      >
        {button}
        <span className="wl-gate-go" aria-hidden="true">
          ▸
        </span>
        <kbd className="wl-kbd">SPACE</kbd>
      </button>
      <span className="wl-gate-why" role="status">
        {why}
      </span>
      <span className="wl-gate-next">
        NEXT{" "}
        <b>
          {ahead
            ? `${stampOf(ahead.absHour)} · ${Math.max(1, Math.round(gapHours))}H`
            : "END OF YEAR"}
        </b>
      </span>
    </div>
  );
}
