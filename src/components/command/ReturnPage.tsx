import { TextLink } from "@/components/shd/kit";
import { eventKey } from "@/lib/event-key";
import { shiftTime } from "@/lib/shift";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { hourOf } from "@/sim/time";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const stamp = (day: number, hour: number): string =>
  `D${String(day).padStart(3, "0")} · ${shiftTime(day, hour)}`;

/**
 * The RE: page: a promised return opened at its hour, with the cause that
 * promised it, the thread's length, the archive reference and the way back to
 * the stamp. Escape closes it; the back-link moves the head to the cause.
 */
export function ReturnPage({ returnKey, cause }: { returnKey: string; cause?: string }) {
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const returns = useSandbox((s) => s.threads.returns);
  const flags = useSandbox((s) => s.threads.flags);
  const events = useSandbox((s) => s.events);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const closeReturn = useWatch((s) => s.closeReturn);
  const setHour = useWatch((s) => s.setHour);
  const seek = useSandbox((s) => s.seek);
  const openDossier = useSandbox((s) => s.openDossier);
  const openArchive = useSandbox((s) => s.openArchive);

  const id = returnKey.startsWith("return-") ? returnKey.slice("return-".length) : returnKey;
  const planned = scheduled.find((entry) => entry.id === id);
  const filed = returns.find((entry) => entry.id === id);
  if (!planned && !filed) {
    return (
      <article className="wl-file" aria-label="Return">
        <header className="wl-file-head">
          <div className="wl-stamp-row">
            <span className="wl-stamp re">RE:</span>
          </div>
          <h1 className="wl-file-title">The return is gone</h1>
        </header>
        <p className="wl-attrib">The thread closed before the head reached it.</p>
        <button type="button" className="wl-text-link" onClick={closeReturn}>
          ◂ BACK TO THE FILE
        </button>
      </article>
    );
  }
  const dueDay = planned?.dueDay ?? filed?.day ?? day;
  const dueHour = planned ? hourOf(planned) : 0;
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  const precluded = planned !== undefined && isReturnPrecluded(planned, active);
  // A return still ahead of the head, or one whose gate has closed, is sealed:
  // the page shows that something was promised, never its title, cause, text
  // or archive id.
  if (planned !== undefined && (dueDay > day || precluded)) {
    return (
      <article className="wl-file" aria-label="Return">
        <header className="wl-file-head">
          <div className="wl-stamp-row">
            <span className="wl-stamp re">RE:</span>
            <span className="wl-stamp-meta">
              {precluded ? (
                "PRECLUDED"
              ) : (
                <>
                  <b>{stamp(dueDay, dueHour)}</b> · SEALED
                </>
              )}
            </span>
          </div>
          <h1 className="wl-file-title">{precluded ? "Return precluded" : "Return sealed"}</h1>
          <p className="wl-attrib">
            {precluded
              ? "THE GATE CLOSED BEFORE ITS HOUR."
              : "THE THREAD IS OPEN. THE PAGE OPENS AT ITS HOUR."}
          </p>
        </header>
        <div className="wl-file-foot">
          <button type="button" className="wl-text-link" onClick={closeReturn}>
            ◂ BACK TO THE FILE
          </button>
          <span className="wl-key-hint">
            <kbd className="wl-kbd">ESC</kbd> CLOSE
          </span>
        </div>
      </article>
    );
  }
  const title = planned?.title ?? filed?.title ?? "Return";
  const body = planned?.body ?? "";
  const hour = dueHour;
  const flagId = planned?.flagId ?? filed?.flagId ?? cause ?? "";
  const flag = flags.find((entry) => entry.id === flagId);
  const sourceEvent =
    flag === undefined ? undefined : events.find((entry) => entry.id === flag.sourceEventId);
  const threadDays = flag === undefined ? null : Math.max(0, dueDay - flag.day);
  const promise = threads.promises.find((entry) => entry.id === filed?.promiseId);

  const goToCause = (): void => {
    if (!sourceEvent) return;
    seek(sourceEvent.day);
    setHour(hourOf(sourceEvent));
    openDossier(eventKey(sourceEvent));
    closeReturn();
  };

  return (
    <article className="wl-file" aria-label="Return">
      <header className="wl-file-head">
        <div className="wl-stamp-row">
          <span className="wl-stamp re">RE:</span>
          <span className="wl-stamp-meta">
            <b>{stamp(dueDay, hour)}</b> · RETURN
          </span>
        </div>
        <h1 className="wl-file-title">{title}</h1>
        <p className="wl-attrib">
          CAUSE{" "}
          <button type="button" className="wl-cause" onClick={goToCause} disabled={!sourceEvent}>
            {sourceEvent
              ? stamp(sourceEvent.day, hourOf(sourceEvent))
              : flag
                ? `D${String(flag.day).padStart(3, "0")}`
                : "UNFILED"}{" "}
            · {flag?.label ?? (flagId.toUpperCase() || "UNKNOWN")}
          </button>
          {threadDays !== null && (
            <>
              {" · "}THREAD +{threadDays}D · {threadDays * 24}H
            </>
          )}
        </p>
      </header>
      <div className="wl-body">
        {body.split("\n\n").map((paragraph) => (
          <p key={paragraph.slice(0, 32)}>{paragraph}</p>
        ))}
        {body === "" && <p>The return filed with no body. The record is the promise.</p>}
      </div>
      <div className="wl-link-row">
        {planned?.archiveId && (
          <TextLink kind="archive" onClick={() => openArchive(planned.archiveId)}>
            Read the archive entry
          </TextLink>
        )}
        {promise && (
          <span>
            PROMISE <b>{promise.title}</b> · DUE D{promise.deadlineDay}
          </span>
        )}
      </div>
      <div className="wl-file-foot">
        <button type="button" className="wl-text-link" onClick={closeReturn}>
          ◂ BACK TO THE FILE
        </button>
        <span className="wl-key-hint">
          <kbd className="wl-kbd">ESC</kbd> CLOSE
        </span>
      </div>
    </article>
  );
}
