import { useEffect, useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { SHDMark } from "@/components/shd/marks";
import { mergeArchiveUnlocks } from "@/lib/archive-unlocks";
import { DESK_LINE_MODE_EVENT, loadDeskLineMode } from "@/lib/settings";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { useArchiveActivated, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

/**
 * The desk lines: every system that is not the open file, folded to one quiet
 * line of counts. Queue and promises swap the page; the archive opens its
 * registry. Counts only (iterative round 8): the queue count is exactly the
 * queue column's ALL count, and the promises count is exactly the ledger's
 * tracked count - precluded returns count in the ledger alone.
 */
export function DeskLines() {
  const slips = useSlips();
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const openArchive = useSandbox((s) => s.openArchive);
  const archiveOpen = useSandbox((s) => s.archiveOpen);
  const activated = mergeArchiveUnlocks(useArchiveActivated());
  const desk = useWatch((s) => s.desk);
  const setDesk = useWatch((s) => s.setDesk);
  const [mode, setMode] = useState(loadDeskLineMode);
  useEffect(() => {
    const refresh = (): void => setMode(loadDeskLineMode());
    window.addEventListener(DESK_LINE_MODE_EVENT, refresh);
    return () => window.removeEventListener(DESK_LINE_MODE_EVENT, refresh);
  }, []);
  const showMark = mode !== "words";
  const showWord = mode !== "marks";

  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  const openReturns = threads.scheduled.filter((entry) => !isReturnPrecluded(entry, active));
  const queueCount = slips.length;
  const promisesCount = threads.promises.length + openReturns.length;

  const toggle = (page: "queue" | "promises"): void => {
    setDesk(desk === page ? "file" : page);
  };

  return (
    <nav className="q-lines" aria-label="Desk">
      <button
        type="button"
        className="q-line"
        aria-expanded={desk === "queue"}
        aria-controls="file"
        aria-label={mode === "marks" ? `Queue, ${queueCount} on file` : undefined}
        onClick={() => toggle("queue")}
      >
        {showMark && <SHDMark name="file" size={12} className="self-center" />}
        {showWord && <>Queue </>}
        <b>{queueCount}</b>
        {showWord && " on file"}
      </button>
      <button
        type="button"
        className="q-line"
        aria-expanded={desk === "promises"}
        aria-controls="file"
        aria-label={mode === "marks" ? `Promises, ${promisesCount}` : undefined}
        onClick={() => toggle("promises")}
      >
        {showMark && <SHDMark name="promise" size={12} className="self-center" />}
        {showWord && <>Promises </>}
        <b>{promisesCount}</b>
      </button>
      <button
        type="button"
        className="q-line"
        aria-haspopup="dialog"
        aria-expanded={archiveOpen}
        aria-label={mode === "marks" ? `Archive, ${activated.size}` : undefined}
        onClick={() => openArchive()}
      >
        {showMark && <SHDMark name="archive" size={12} className="self-center" />}
        {showWord && <>Archive </>}
        <b>{activated.size}</b>
      </button>
    </nav>
  );
}
