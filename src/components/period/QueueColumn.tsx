import { useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { hourOf } from "@/sim/time";
import type { EventSeverity } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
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
 * The queue column: every slip the desk has shown. Scheduled returns are
 * not rows here (iterative round 8): the promise ledger solely owns them,
 * sealed, due and precluded alike, so their counts live in one place.
 * Filters are severity text tabs with counts, never buttons. Quiet covers
 * info and success reads.
 */
export function QueueColumn() {
  const slips = useSlips();
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const revealArrival = useSandbox((s) => s.revealArrival);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const [filter, setFilter] = useState<QueueFilter>("ALL");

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

  // Decisions first: a file that carries orders never hides under a read.
  const decisionsFirst = (rows: Row[]) =>
    [...rows].sort((a, b) => Number(b.orders) - Number(a.orders));
  const counts = {
    ALL: slipRows.length,
    DANGER: slipRows.filter((row) => row.severity === "danger").length,
    WARNING: slipRows.filter((row) => row.severity === "warning").length,
    QUIET: slipRows.filter((row) => row.severity === "info" || row.severity === "success").length,
  };
  const rows = decisionsFirst(
    filter === "ALL"
      ? slipRows
      : filter === "DANGER"
        ? slipRows.filter((row) => row.severity === "danger")
        : filter === "WARNING"
          ? slipRows.filter((row) => row.severity === "warning")
          : slipRows.filter((row) => row.severity === "info" || row.severity === "success"),
  );

  return (
    <>
      <p className="q-kicker">QUEUE · {pad2(slipRows.length)} ON FILE · ONE OPEN AT A TIME</p>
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
