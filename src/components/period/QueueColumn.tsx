import { useState } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { Radio } from "@/components/shd/icons";
import { activeFlags } from "@/lib/threads";
import { hourOf } from "@/sim/time";
import type { EventSeverity } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { PeriodLog } from "./PeriodLog";
import { pad2, pad3, patchCode, SEV_GLYPH } from "./periodChrome";

type QueueFilter = "ALL" | "ALERTS" | "RETURNS";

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
  open: () => void;
}

/**
 * The queue column: every slip the desk has shown, plus the promised returns.
 * A return is sealed until its hour: dimmed, titled by nothing, and opened
 * only when it is due. Filters are text tabs with counts, never buttons.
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
        slip.deadlineDay !== null ? `DUE D${pad3(slip.deadlineDay)}` : "NO WINDOW",
      ],
      state: slip.disposition,
      due: slip.overdue,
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
      const precluded =
        (entry.requiresFlag !== undefined && !active.has(entry.requiresFlag)) ||
        (entry.excludesFlag !== undefined && active.has(entry.excludesFlag));
      const due = dueAbs <= headAbs;
      return { entry, dueAbs, precluded, due };
    })
    .sort((a, b) => a.dueAbs - b.dueAbs)
    .map(({ entry, dueAbs, precluded, due }) => ({
      key: `return-${entry.id}`,
      title: due ? entry.title : "Return sealed",
      severity: entry.severity,
      patch: null,
      day: entry.dueDay,
      hour: hourOf(entry),
      meta: [
        entry.patch ? patchCode(entry.patch) : "SHD",
        `D${pad3(entry.dueDay)} · ${pad2(hourOf(entry))}:00`,
        due ? "DUE" : `${Math.max(0, Math.ceil((dueAbs - headAbs) / 24))}D AHEAD`,
      ],
      state: precluded ? "PRECLUDED" : due ? "DUE" : "SEALED",
      due: due && !precluded,
      current: false,
      open: () => {
        if (due && !precluded) openReturn(`return-${entry.id}`, entry.flagId);
      },
    }));

  const all = [...slipRows, ...returnRows];
  const counts = {
    ALL: all.length,
    ALERTS: slipRows.filter((row) => row.severity !== "info").length,
    RETURNS: returnRows.length,
  };
  const rows =
    filter === "ALL"
      ? all
      : filter === "ALERTS"
        ? slipRows.filter((row) => row.severity !== "info")
        : returnRows;

  return (
    <>
      <div className="op-col-head">
        <Radio className="op-ico" aria-hidden="true" />
        <h2>Queue</h2>
        <span className="op-count">{pad2(all.length)} ON FILE</span>
      </div>
      <div className="op-qfilter" role="tablist" aria-label="Queue filters">
        {(["ALL", "ALERTS", "RETURNS"] as const).map((name) => (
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
      <PeriodLog />
    </>
  );
}
