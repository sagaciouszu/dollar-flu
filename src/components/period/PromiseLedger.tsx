import { useMemo } from "react";
import { CheckIcon, Clock, X } from "@/components/shd/icons";
import { branchFor } from "@/data/threads";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { hourOf } from "@/sim/time";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { pad3 } from "./periodChrome";

type LedgerState = "open" | "due" | "later" | "kept" | "would" | "precluded";

interface LedgerItem {
  id: string;
  title: string;
  meta: string;
  state: LedgerState;
  reason?: string;
}

const STATE_WORD: Record<LedgerState, string> = {
  open: "Open",
  due: "Due",
  later: "Sealed",
  kept: "Kept",
  would: "On sign",
  precluded: "Precluded",
};

function lamp(state: LedgerState): "check" | "clock" | "x" {
  if (state === "kept") return "check";
  if (state === "precluded") return "x";
  return "clock";
}

/**
 * The promise ledger: every scheduled return, every open obligation, and -
 * while an order is selected but unsigned - what that order would promise on
 * sign and how many returns it would preclude. The alternative order is never
 * previewed: its consequences are not the player's to know yet. The projection
 * reads the branch table, never the engine.
 */
export function PromiseLedger() {
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const threads = useSandbox((s) => s.threads);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const selectedOrder = useSandbox((s) => s.selectedOrder);
  const resolutions = useSandbox((s) => s.resolutions);
  const hour = useWatch((s) => s.hour);

  const ledger = useMemo(() => {
    const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
    const headAbs = day * 24 + hour;
    const list: LedgerItem[] = [];
    const preview: LedgerItem[] = [];
    let precludedOnSign = 0;

    for (const record of threads.promises) {
      const due = record.deadlineDay <= day;
      list.push({
        id: `promise-${record.id}`,
        title: record.title,
        meta: `D${pad3(record.deadlineDay)} · ${record.owner}`,
        state: due ? "due" : "open",
      });
    }

    for (const entry of threads.scheduled) {
      const dueAbs = entry.dueDay * 24 + hourOf(entry);
      // A precluded return is not an upcoming event: it keeps no title and no
      // day, even once its hour has passed without it arriving.
      if (isReturnPrecluded(entry, active)) {
        list.push({
          id: `sched-${entry.id}`,
          title: "Return precluded",
          meta: "gate closed",
          state: "precluded",
          reason: "The gate that promised it is closed",
        });
        continue;
      }
      list.push({
        id: `sched-${entry.id}`,
        title: dueAbs <= headAbs ? entry.title : "Return scheduled",
        meta: `D${pad3(entry.dueDay)} · ${String(hourOf(entry)).padStart(2, "0")}:00`,
        state: dueAbs <= headAbs ? "due" : "later",
      });
    }

    const event = dossierEvent
      ? events.find((entry) => (entry.repeatKey ?? entry.id) === dossierEvent)
      : undefined;
    const actions = event?.actions ?? [];
    const resolved = event ? resolutions.some((entry) => entry.eventId === event.id) : false;
    // Only an order the player selected is previewed: never the first option
    // by default, and never an order they did not choose.
    const chosen = actions.find((id) => id === selectedOrder);
    if (chosen && !resolved) {
      const branch = branchFor(chosen, config.seed);
      if (branch) {
        for (const followUp of branch.followUps.slice(0, 4)) {
          preview.push({
            id: `would-${followUp.id}`,
            title: followUp.title,
            meta: `D${pad3(day + followUp.afterDays)} · on sign`,
            state: "would",
          });
        }
        // Say that signing closes a gate, never which return it closes.
        precludedOnSign = threads.scheduled.filter(
          (entry) => entry.excludesFlag === branch.flagId,
        ).length;
      }
    }
    return { owed: list, preview, precludedOnSign };
  }, [threads, day, hour, dossierEvent, events, selectedOrder, resolutions, config]);
  const { owed: items, preview, precludedOnSign } = ledger;

  const tracked = items.filter(
    (item) => item.state === "open" || item.state === "due" || item.state === "later",
  ).length;
  const precluded = items.filter((item) => item.state === "precluded").length;

  return (
    <section className="q-view" aria-label="Promises">
      <p className="q-kicker">
        PROMISES · {tracked} TRACKED · {precluded} PRECLUDED
      </p>
      <h1 className="q-title-idx">What the desk owes</h1>
      <ol className="op-promises">
        {items.length === 0 ? (
          <li className="op-p-empty">NO PROMISES ON THE WALL</li>
        ) : (
          items.map((item) => <PromiseRow item={item} key={item.id} />)
        )}
      </ol>
      {(preview.length > 0 || precludedOnSign > 0) && (
        <section
          aria-label="If you sign"
          className="flex flex-col gap-1 border-t border-border/60 pt-2"
        >
          <p className="hud-meta hud-meta-sub">
            IF YOU SIGN{preview.length > 0 ? ` · ${preview.length} AHEAD · NOT YET OWED` : ""}
          </p>
          {preview.length > 0 && (
            <ol data-testid="promise-preview" className="op-promises">
              {preview.map((item) => (
                <PromiseRow item={item} key={item.id} />
              ))}
            </ol>
          )}
          {precludedOnSign > 0 && (
            <p className="hud-meta hud-meta-sub" data-testid="sign-precludes">
              {`${precludedOnSign} SCHEDULED RETURN${precludedOnSign === 1 ? "" : "S"} PRECLUDED ON SIGN`}
            </p>
          )}
        </section>
      )}
    </section>
  );
}

/** One ledger row: lamp, title, meta, state word and why, shared by owed and preview. */
function PromiseRow({ item }: { item: LedgerItem }) {
  return (
    <li className="op-promise" data-state={item.state}>
      <span className="p-lamp" aria-hidden="true">
        {lamp(item.state) === "check" ? (
          <CheckIcon className="op-ico op-sm" />
        ) : lamp(item.state) === "x" ? (
          <X className="op-ico op-sm" />
        ) : (
          <Clock className="op-ico op-sm" />
        )}
      </span>
      <span>
        <span className="p-txt">{item.title}</span>
        <span className="p-meta">{item.meta}</span>
      </span>
      <span className="p-state">{STATE_WORD[item.state]}</span>
      {item.reason && <span className="p-reason">{item.reason}</span>}
    </li>
  );
}
