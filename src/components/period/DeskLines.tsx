import { useSlips } from "@/components/command/AgingTray";
import { mergeArchiveUnlocks } from "@/lib/archive-unlocks";
import { activeFlags } from "@/lib/threads";
import { useArchiveActivated, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { PeriodLog } from "./PeriodLog";
import { pad3 } from "./periodChrome";

/**
 * The desk lines: every system that is not the open file, folded to one quiet
 * line. Queue and promises swap the page; the archive opens its registry.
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

  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  const openReturns = threads.scheduled.filter(
    (entry) =>
      !(entry.requiresFlag !== undefined && !active.has(entry.requiresFlag)) &&
      !(entry.excludesFlag !== undefined && active.has(entry.excludesFlag)),
  );
  const onFile = slips.length + openReturns.length;
  const oldest = slips.length ? Math.min(...slips.map((slip) => slip.ageHours)) : 0;
  const dueDays = [
    ...openReturns.map((entry) => entry.dueDay),
    ...threads.promises.map((entry) => entry.deadlineDay),
  ].filter((due) => due >= day);
  const next = dueDays.length ? Math.min(...dueDays) : null;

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
        onClick={() => toggle("queue")}
      >
        Queue <b>{onFile}</b> on file
        {onFile > 0 && (
          <>
            {" "}
            · oldest <b>{oldest}H</b>
          </>
        )}
      </button>
      <button
        type="button"
        className="q-line"
        aria-expanded={desk === "promises"}
        aria-controls="file"
        onClick={() => toggle("promises")}
      >
        Promises <b>{dueDays.length}</b>
        {next !== null && (
          <>
            {" "}
            · next <b>D{pad3(next)}</b>
          </>
        )}
      </button>
      <button
        type="button"
        className="q-line"
        aria-haspopup="dialog"
        aria-expanded={archiveOpen}
        onClick={() => openArchive()}
      >
        Archive <b>{activated.size}</b> filed
      </button>
      <PeriodLog compact />
    </nav>
  );
}
