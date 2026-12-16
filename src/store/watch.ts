import { create } from "zustand";
import { eventKey } from "@/lib/event-key";
import { fileNavOf } from "@/lib/file-nav";
import {
  DEFAULT_SPAN,
  dayHasActivity,
  dayOfHour,
  hourOfAbs,
  quietLine,
  stopAhead,
  stopsOf,
  type WatchSpan,
} from "@/lib/watch-line";
import { HORIZON_DAYS } from "@/sim/interventions";
import { HOURS_PER_DAY, hourOf } from "@/sim/time";
import { useSandbox } from "@/store/sandbox";

export type WatchView = { kind: "file" } | { kind: "return"; key: string; cause?: string };

/** Which desk page the file region carries when nothing is open. */
export type DeskView = "file" | "queue" | "promises" | "archive";

export interface WatchState {
  /** The head's hour inside the run's view day. */
  hour: number;
  span: WatchSpan;
  /** The working row's left edge in absolute hours; null follows the head. */
  windowStart: number | null;
  view: WatchView;
  /** The page under the lines: the open file, or a system index. */
  desk: DeskView;
  /** The day whose report is on the file, or null. */
  reportDay: number | null;
  /** The tape lines the last walk printed, newest first. */
  walkLines: string[];
  setHour: (hour: number) => void;
  scrubTo: (absHour: number) => void;
  setSpan: (span: WatchSpan) => void;
  dragWindow: (start: number) => void;
  walk: () => void;
  openReturn: (key: string, cause?: string) => void;
  closeReturn: () => void;
  setDesk: (desk: DeskView) => void;
  /** Put the head and the file back on the live edge's current file. */
  returnToLive: () => void;
}

const horizonHours = HORIZON_DAYS * HOURS_PER_DAY;

function stopsNow() {
  const s = useSandbox.getState();
  return stopsOf({
    events: s.events,
    resolutions: s.resolutions,
    threads: s.threads,
    day: s.day,
    horizon: HORIZON_DAYS,
  });
}

function unreadEvent() {
  const s = useSandbox.getState();
  return s.events
    .filter(
      (entry) =>
        entry.day <= s.day &&
        !s.openedEvents.has(eventKey(entry)) &&
        eventKey(entry) !== s.dossierEvent &&
        !s.resolutions.some((resolution) => resolution.eventId === entry.id),
    )
    .sort((a, b) => a.day - b.day || hourOf(a) - hourOf(b))[0];
}

/**
 * The watch cursor: the hour inside the day, the working row's span and window,
 * the open return page and the filed report. It never owns run state - the
 * sandbox is the run - it only owns where the head is standing.
 */
export const useWatch = create<WatchState>()((set, get) => ({
  hour: 0,
  span: DEFAULT_SPAN,
  windowStart: null,
  view: { kind: "file" },
  desk: "file",
  reportDay: null,
  walkLines: [],
  setHour: (hour) =>
    set({ hour: Math.max(0, Math.min(HOURS_PER_DAY - 1, Math.round(hour))), reportDay: null }),
  scrubTo: (absHour) => {
    const s = useSandbox.getState();
    const maxAbs = s.engine.day * HOURS_PER_DAY + HOURS_PER_DAY - 1;
    const clamped = Math.max(0, Math.min(maxAbs, Math.round(absHour)));
    const targetDay = dayOfHour(clamped);
    if (targetDay !== s.day) s.seek(targetDay);
    set({ hour: hourOfAbs(clamped), reportDay: null, view: { kind: "file" }, desk: "file" });
  },
  setSpan: (span) => set({ span }),
  dragWindow: (start) =>
    set({ windowStart: Math.max(0, Math.min(horizonHours, Math.round(start))) }),
  openReturn: (key, cause) =>
    set({ view: { kind: "return", key, cause }, reportDay: null, desk: "file" }),
  closeReturn: () => set({ view: { kind: "file" } }),
  setDesk: (desk) => set({ desk }),
  returnToLive: () => {
    const s = useSandbox.getState();
    const nav = fileNavOf({
      events: s.events,
      resolutions: s.resolutions,
      level: s.level,
      day: s.day,
      engineDay: s.engine.day,
      openKey: s.dossierEvent,
    });
    // Move the head first: seeking back closes a dossier the target predates,
    // and the live file is opened after it, never before.
    if (s.day !== nav.liveDay) s.seek(nav.liveDay);
    if (nav.currentKey === null) {
      s.closeDossier();
      set({ hour: 0, reportDay: null, view: { kind: "file" }, desk: "file" });
      return;
    }
    s.openDossier(nav.currentKey);
    set({
      hour: nav.currentEvent === null ? 0 : hourOf(nav.currentEvent),
      reportDay: null,
      view: { kind: "file" },
      desk: "file",
    });
  },
  walk: () => {
    const first = get();
    if (first.reportDay !== null)
      set({ reportDay: null, view: { kind: "file" }, desk: "file", walkLines: [] });
    const open = useSandbox
      .getState()
      .events.find((entry) => eventKey(entry) === useSandbox.getState().dossierEvent);
    const openUnissued =
      open !== undefined &&
      !useSandbox.getState().resolutions.some((entry) => entry.eventId === open.id);
    if (openUnissued) {
      // A transmission with orders shuts the gate; one with nothing to issue
      // is read and closed, so the walk never deadlocks on it.
      if ((open.actions?.length ?? 0) > 0) return;
      useSandbox.getState().closeDossier();
    }
    const startAbs = useSandbox.getState().day * HOURS_PER_DAY + get().hour;
    let from = startAbs;
    for (let guard = 0; guard < 40; guard += 1) {
      const s = useSandbox.getState();
      if (s.runEnd !== null) return;
      // The head stops at the oldest transmission it has not read yet, even
      // one stamped before the head (a day files its beats as it closes).
      const unread = unreadEvent();
      if (unread !== undefined) {
        set({ hour: hourOf(unread), reportDay: null, view: { kind: "file" }, desk: "file" });
        s.openDossier(eventKey(unread));
        return;
      }
      const ahead = stopAhead({
        stops: stopsNow(),
        from,
        day: s.day,
        horizon: HORIZON_DAYS,
      });
      if (ahead === null) return;
      if (ahead.kind === "midnight") {
        s.pause();
        const closedDay = s.day;
        s.stepOnce();
        if (useSandbox.getState().runEnd !== null) return;
        // The step collects the closed day's beats, so activity is read after it.
        const after = useSandbox.getState();
        const active = dayHasActivity({
          day: closedDay,
          events: after.events,
          resolutions: after.resolutions,
          threads: after.threads,
        });
        set({ hour: 0, view: { kind: "file" }, desk: "file" });
        from = after.day * HOURS_PER_DAY;
        if (active) {
          set({
            reportDay: closedDay,
            walkLines: [`CLOSED · Day report filed · D${String(closedDay).padStart(3, "0")}`],
          });
          return;
        }
        continue;
      }
      set({
        hour: hourOfAbs(ahead.absHour),
        reportDay: null,
        view: ahead.kind === "return" ? { kind: "return", key: ahead.key } : { kind: "file" },
        walkLines: quietLine(startAbs, ahead.absHour)
          ? [quietLine(startAbs, ahead.absHour) as string]
          : [],
      });
      if (ahead.kind === "event") {
        const event = useSandbox
          .getState()
          .events.find(
            (entry) =>
              entry.day === dayOfHour(ahead.absHour) &&
              hourOf(entry) === hourOfAbs(ahead.absHour) &&
              !useSandbox.getState().resolutions.some((r) => r.eventId === entry.id),
          );
        if (event) useSandbox.getState().openDossier(eventKey(event));
      }
      return;
    }
  },
}));
