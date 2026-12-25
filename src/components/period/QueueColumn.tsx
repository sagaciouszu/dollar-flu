import { useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { hourOf } from "@/sim/time";
import type { EventSeverity } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { pad2, pad3, patchCode, SEV_GLYPH } from "./periodChrome";

/** Severity is the queue's one targeting axis (owner call, 25 Dec): the desk
 * reads one city, so borough/world filters stay on the map, not here. */
type QueueFilter = "ALL" | "DANGER" | "WARNING" | "QUIET";

interface Row {
  key: string;
  title: string;
  severity: EventSeverity;
  patch: string | null;
  day: number;
  hour: number;
  meta: string[];
  state: string;
  due: boolean;
  current: boolean;
  /** The file carries orders: it asks for a decision, not just a read. */
  orders: boolean;
  open: () => void;
}

/**
 * The queue column: every slip the desk has shown, plus the promised returns.
 * A return is sealed until its hour: dimmed, titled by nothing, and opened
 * only when it is due. A precluded return keeps no day: it is not ahead.
 * Filters are severity text tabs with counts, never buttons. Quiet covers
 * info and success reads; returns count in their own severity.
 */
export function QueueColumn() {
  const slips = useSlips();
  const day = useSandbox((s) => s.day);
  const threads = useSandbox((s) => s.threads);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const openReturn = useWatch((s) => s.openReturn);
  const hour = useWatch((s) => s.hour);
  const [filter, setFilter] = useState<QueueFilter>("ALL");

  const headAbs = day * 24 + hour;
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));

  const slipRows: Row[] = slips.map((slip) => {
    const queued = arrivalQueue.some((entry) => (entry.repeatKey ?? entry.id) === slip.key);
    const windowWord = slip.overdue
      ? "WINDOW CLOSED"
      : slip.windowDays === null
        ? "NO WINDOW"
        : `${slip.remainingDays ?? 0}D LEFT`;
    return {
      key: slip.key,
      title: slip.event.title,
      severity: slip.event.severity,
      patch: slip.event.patch ?? null,
      day: slip.event.day,
      hour: hourOf(slip.event),
      meta: [
        patchCode(slip.event.patch),
        `D${pad3(slip.event.day)}`,
        `AGE ${slip.ageHours}H`,
        windowWord,
        ...(slip.deadlineDay !== null ? [`DUE D${pad3(slip.deadlineDay)}`] : []),
      ],
      state: slip.disposition,
      due: slip.overdue,
      orders: (slip.event.actions?.length ?? 0) > 0,
      current: dossierEvent === slip.key,
      open: () => {
        if (queued) revealArrival(slip.key);
        else openDossier(slip.key);
      },
    };
  });

  const returnRows: Row[] = threads.scheduled
    .map((entry) => {
      const dueAbs = entry.dueDay * 24 + hourOf(entry);
      const precluded = isReturnPrecluded(entry, active);
      const due = dueAbs <= headAbs;
      return { entry, dueAbs, precluded, due };
    })
    .sort((a, b) => a.dueAbs - b.dueAbs)
    .map(({ entry, dueAbs, precluded, due }) => ({
      key: `return-${entry.id}`,
      title: precluded ? "Return precluded" : due ? entry.title : "Return sealed",
      severity: entry.severity,
      patch: precluded ? null : (entry.patch ?? null),
      day: entry.dueDay,
      hour: hourOf(entry),
      // A precluded return keeps no day and no countdown: it is not ahead.
      meta: precluded
        ? ["GATE CLOSED"]
        : [
            entry.patch ? patchCode(entry.patch) : "SHD",
            `D${pad3(entry.dueDay)} · ${pad2(hourOf(entry))}:00`,
            due ? "DUE" : `${Math.max(0, Math.ceil((dueAbs - headAbs) / 24))}D AHEAD`,
          ],
      state: precluded ? "PRECLUDED" : due ? "DUE" : "SEALED",
      due: due && !precluded,
      orders: false,
      current: false,
      open: () => {
        if (due && !precluded) openReturn(`return-${entry.id}`, entry.flagId);
      },
    }));

  // Decisions first: a file that carries orders never hides under a read.
  const decisionsFirst = (rows: Row[]) =>
    [...rows].sort((a, b) => Number(b.orders) - Number(a.orders));
  const all = [...slipRows, ...returnRows];
  const counts = {
    ALL: all.length,
    DANGER: all.filter((row) => row.severity === "danger").length,
    WARNING: all.filter((row) => row.severity === "warning").length,
    QUIET: all.filter((row) => row.severity === "info" || row.severity === "success").length,
  };
  const rows = decisionsFirst(
    filter === "ALL"
      ? all
      : filter === "DANGER"
        ? all.filter((row) => row.severity === "danger")
        : filter === "WARNING"
          ? all.filter((row) => row.severity === "warning")
          : all.filter((row) => row.severity === "info" || row.severity === "success"),
  );

  return (
    <>
      <p className="q-kicker">QUEUE · {pad2(all.length)} ON FILE · ONE OPEN AT A TIME</p>
      <h1 className="q-title-idx">The queue</h1>
      <div className="op-qfilter">
        <span role="tablist" aria-label="Queue filters" className="flex gap-[10px]">
          {(["ALL", "DANGER", "WARNING", "QUIET"] as const).map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={filter === name}
              className={filter === name ? "on" : undefined}
              onClick={() => setFilter(name)}
            >
              {name} {pad2(counts[name])}
            </button>
          ))}
        </span>
      </div>
      <ol className="op-queue">
        {rows.length === 0 ? (
          <li className="op-qempty">NO TRANSMISSIONS IN THIS FILTER</li>
        ) : (
          rows.map((row) => (
            <li key={row.key}>
              <button
                className="op-qrow"
                type="button"
                data-sev={row.severity}
                data-state={row.state.toLowerCase()}
                aria-current={row.current ? "true" : undefined}
                onClick={row.open}
              >
                <span className="op-q-ico" aria-hidden="true">
                  {SEV_GLYPH[row.severity]}
                </span>
                <span className="op-qmain">
                  <span className="op-qtitle">{row.title}</span>
                  <span className="op-qmeta">
                    {row.meta
                      .map((part, index) => ({ id: `${row.key}-${index}`, part }))
                      .map((meta) => (
                        <span key={meta.id}>{meta.part}</span>
                      ))}
                    <span className={row.due ? "due" : "re"}>{row.state}</span>
                  </span>
                </span>
              </button>
            </li>
          ))
        )}
      </ol>
    </>
  );
}
