import { type ReactNode, useEffect, useMemo } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { LogBody } from "@/components/dashboard/LogBody";
import { BracketButton, Dossier, TabStrip, type TabStripTab } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { eventKey } from "@/lib/event-key";
import { mergeFeed } from "@/lib/feed";
import { loadInterruptBudget } from "@/lib/settings";
import { MAX_ACTIVE_PROMISES, MAX_RENEGOTIATIONS } from "@/lib/threads";
import { categoryOf, type TriageCategory, tierOf } from "@/lib/triage";
import type { EventRecord } from "@/sim/types";
import { type RailTab, useSandbox } from "@/store/sandbox";

/** Fixed inbox group order; collapse is a condition, never an event category. */
const CATEGORY_ORDER: TriageCategory[] = [
  "decision",
  "collapse",
  "capacity",
  "trust",
  "money",
  "travel",
  "lore",
];

const CATEGORY_LABEL: Record<TriageCategory, string> = {
  decision: "Decision",
  collapse: "Collapse",
  capacity: "Capacity",
  trust: "Trust",
  money: "Money",
  travel: "Travel",
  lore: "Lore",
};

function EmptyState({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-4">
      <p className="hud-title text-sm font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

/**
 * The queue-tier arrivals for the current view: unhandled, within the day and
 * level shown, and tiered against the player's persisted interruption budget.
 * Newest first, so the inbox and its tab count always agree.
 */
function useQueuedEvents(): EventRecord[] {
  const events = useSandbox((s) => s.events);
  const directives = useSandbox((s) => s.directives);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const { condition } = useSituationReadout();
  const budgetRevision = useSandbox((s) => s.budgetRevision);
  // Re-read when the revision moves; the value itself is storage-backed.
  const budget = useMemo(() => {
    void budgetRevision;
    return loadInterruptBudget();
  }, [budgetRevision]);
  const heldEvents = useSandbox((s) => s.heldEvents);
  const handled = new Set([...directives.map((entry) => entry.eventId), ...heldEvents]);
  return events
    .filter(
      (event) =>
        event.day <= day &&
        event.level <= level &&
        !handled.has(event.id) &&
        (event.nature === "responsive" || tierOf(event, condition, budget) === "queue"),
    )
    .reverse();
}

/**
 * The promise ledger: obligations a delivered follow-up opened, each with its
 * owner and deadline. The count is capped; an overdue promise is settled or
 * bought time for, never re-delivered as the same transmission.
 */
function PromisePanel({ idPrefix = "inbox" }: { idPrefix?: string }) {
  const promises = useSandbox((s) => s.threads.promises);
  const closures = useSandbox((s) => s.threads.closures);
  const day = useSandbox((s) => s.day);
  const renegotiatePromise = useSandbox((s) => s.renegotiatePromise);
  const settlePromise = useSandbox((s) => s.settlePromise);
  if (promises.length === 0 && closures.length === 0) return null;
  return (
    <section
      aria-labelledby={
        promises.length > 0 ? `${idPrefix}-promise-ledger` : `${idPrefix}-closed-ledger`
      }
      className="flex flex-col border-b border-border pb-2"
    >
      {promises.length > 0 && (
        <h3 id={`${idPrefix}-promise-ledger`} className="hud-meta hud-meta-sub py-1">
          Promises{" "}
          <span className="hud-value tabular-nums">
            {promises.length}/{MAX_ACTIVE_PROMISES}
          </span>
        </h3>
      )}
      <ul className="flex flex-col">
        {promises.map((promise) => {
          const overdue = promise.deadlineDay < day;
          return (
            <li
              key={promise.id}
              className="flex flex-col gap-1 border-b border-border/60 py-2 last:border-b-0"
            >
              <span className="hud-title text-sm font-semibold">{promise.title}</span>
              <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                {promise.owner} {"//"} DUE D{promise.deadlineDay}
                {promise.renegotiations > 0 ? ` // RENEGOTIATED ${promise.renegotiations}` : ""}
              </span>
              {overdue && (
                <span className="font-data text-xs uppercase tracking-widest text-warning">
                  ▲ OVERDUE
                </span>
              )}
              <span className="flex flex-wrap gap-2">
                <BracketButton
                  size="sm"
                  variant="bracket"
                  onClick={() => settlePromise(promise.id)}
                >
                  SETTLE
                </BracketButton>
                <BracketButton
                  size="sm"
                  variant="ghost"
                  disabled={promise.renegotiations >= MAX_RENEGOTIATIONS}
                  onClick={() => renegotiatePromise(promise.id)}
                >
                  RENEGOTIATE
                </BracketButton>
              </span>
            </li>
          );
        })}
      </ul>
      {closures.length > 0 && (
        <>
          <h3 id={`${idPrefix}-closed-ledger`} className="hud-meta hud-meta-sub py-1">
            Closed <span className="hud-value tabular-nums">{closures.length}</span>
          </h3>
          <ul className="flex flex-col">
            {closures.map((entry) => (
              <li
                key={`${entry.id}-${entry.day}`}
                className="flex flex-col gap-0.5 border-b border-border/60 py-2 last:border-b-0"
              >
                <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                  CLOSED: {entry.title}
                </span>
                <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                  {entry.cause
                    ? `// because you chose ${entry.cause}`
                    : "// closed by a later choice"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/**
 * The inbox: queued incidents grouped by triage category, newest first inside
 * each group. Every row carries its severity glyph, title, day and a LOCATE
 * action that takes the player to the event's patch, level and dossier. An
 * empty inbox hands the player to the log instead.
 */
export function InboxPanel({ idPrefix = "inbox" }: { idPrefix?: string } = {}) {
  const openDossier = useSandbox((s) => s.openDossier);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const queued = useQueuedEvents();
  const promiseCount = useSandbox((s) => s.threads.promises.length);
  const closureCount = useSandbox((s) => s.threads.closures.length);
  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    events: queued.filter((event) => categoryOf(event) === category),
  })).filter((group) => group.events.length > 0);

  if (queued.length === 0 && promiseCount === 0 && closureCount === 0) {
    return (
      <EmptyState
        title="No queued incidents"
        body="All urgent traffic handled or logged."
        action={
          <BracketButton size="sm" variant="bracket" onClick={() => setRailTab("log")}>
            OPEN LOG
          </BracketButton>
        }
      />
    );
  }

  return (
    <div className="flex flex-col">
      <PromisePanel idPrefix={idPrefix} />
      {groups.map((group) => (
        <section
          key={group.category}
          aria-labelledby={`${idPrefix}-${group.category}`}
          className="flex flex-col"
        >
          <h3
            id={`${idPrefix}-${group.category}`}
            className="hud-meta hud-meta-sub border-b border-border/60 py-1"
          >
            {CATEGORY_LABEL[group.category]}{" "}
            <span className="hud-value tabular-nums">
              {String(group.events.length).padStart(2, "0")}
            </span>
          </h3>
          <ul className="flex flex-col">
            {group.events.map((event) => {
              const severity = SEVERITY_META[event.severity];
              return (
                <li
                  key={eventKey(event)}
                  className="flex items-start gap-2 border-b border-border py-2 last:border-b-0"
                >
                  <span aria-hidden="true" className={`shrink-0 pt-0.5 text-xs ${severity.text}`}>
                    {severity.glyph}
                  </span>
                  <span className="sr-only">{event.severity}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="hud-title text-sm font-semibold">{event.title}</span>
                    <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                      DAY {event.day}
                    </span>
                    {event.attribution && (
                      <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                        {event.attribution}
                      </span>
                    )}
                  </span>
                  <BracketButton
                    size="sm"
                    variant="bracket"
                    onClick={() => openDossier(eventKey(event))}
                    aria-label={`Locate ${event.title}`}
                  >
                    LOCATE
                  </BracketButton>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * The permanent left rail: one dossier at a time behind DOSSIER / INBOX / LOG
 * tabs. The rail itself never unmounts - below lg the shell moves it under the
 * map - and every panel's empty state carries the action that gets it going
 * again. Inbox counts are queued arrivals only. The log is one component in
 * one place at a time: this tab while no decision is open, the decision page
 * while one is.
 */
export function DossierRail() {
  const events = useSandbox((s) => s.events);
  const directives = useSandbox((s) => s.directives);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const day = useSandbox((s) => s.day);
  const openDossier = useSandbox((s) => s.openDossier);
  const stepPrimary = useSandbox((s) => s.stepPrimary);
  const openBriefing = useSandbox((s) => s.openBriefing);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const level = useSandbox((s) => s.level);
  const tab = useSandbox((s) => s.railTab);
  const setTab = useSandbox((s) => s.setRailTab);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const revealNext = useSandbox((s) => s.revealNext);
  const dismissArrivals = useSandbox((s) => s.dismissArrivals);
  const queued = useQueuedEvents();
  const promiseCount = useSandbox((s) => s.threads.promises.length);

  // Opening a dossier from the map, the feed or the inbox brings the rail to it.
  useEffect(() => {
    if (dossierEvent) setTab("dossier");
  }, [dossierEvent, setTab]);

  const selectedEvent = events.find((entry) => eventKey(entry) === dossierEvent);
  const latest = events.filter((entry) => entry.day <= day).slice(-1)[0];

  const tabs: TabStripTab[] = [
    { id: "dossier", label: "DOSSIER" },
    { id: "inbox", label: `INBOX ${queued.length}` },
    {
      id: "log",
      label:
        "LOG " +
        mergeFeed(events, directives).filter((entry) =>
          entry.event ? entry.event.level <= level && entry.event.day <= day : true,
        ).length,
    },
  ];

  return (
    <aside aria-label="Dossier" className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-1">
      <TabStrip
        className="min-h-0 flex-1"
        tabs={tabs}
        value={tab}
        onValueChange={(id) => setTab(id as RailTab)}
      >
        {arrivalQueue.length > 0 && !selectedEvent && (
          <div className="flex items-center gap-2 border border-border/60 px-2 py-1 font-data text-xs uppercase tracking-widest">
            <span aria-hidden="true" className="text-warning">
              ▲
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {arrivalQueue.length} TRANSMISSION{arrivalQueue.length === 1 ? "" : "S"} PENDING
            </span>
            <BracketButton size="sm" variant="bracket" onClick={revealNext}>
              NEXT
            </BracketButton>
            <BracketButton size="sm" variant="ghost" onClick={dismissArrivals}>
              DISMISS
            </BracketButton>
          </div>
        )}

        {promiseCount > 0 && (
          <div className="flex items-center gap-2 border border-border/60 px-2 py-1 font-data text-xs uppercase tracking-widest">
            <span aria-hidden="true" className="text-info">
              ◈
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {promiseCount} PROMISE{promiseCount === 1 ? "" : "S"} ACTIVE / {MAX_ACTIVE_PROMISES}
            </span>
            <BracketButton size="sm" variant="bracket" onClick={() => setTab("inbox")}>
              REVIEW
            </BracketButton>
          </div>
        )}

        {tab === "dossier" && (
          <div
            key={`dossier-${dossierEvent ?? (latest ? eventKey(latest) : "empty")}`}
            className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto px-1 pt-2 pb-1"
          >
            {selectedEvent ? (
              <EmptyState
                title="Decision is on the board"
                body="The open event page carries the full dossier and its orders."
                action={
                  <BracketButton size="sm" variant="bracket" onClick={closeDossier}>
                    CLOSE DECISION
                  </BracketButton>
                }
              />
            ) : latest ? (
              <Dossier
                title={latest.title}
                meta={`D${latest.day} · ${latest.severity} · ${latest.patch ?? "aggregate"}`}
                attribution={
                  [latest.chapter, latest.topic].filter(Boolean).join(" · ") || undefined
                }
              >
                <p className="text-sm text-muted-foreground">{latest.body}</p>
                <BracketButton
                  size="sm"
                  variant="bracket"
                  className="self-start"
                  onClick={() => openDossier(eventKey(latest))}
                >
                  OPEN FULL DOSSIER
                </BracketButton>
              </Dossier>
            ) : (
              <EmptyState
                title="No dossier on file"
                body="No transmissions received."
                action={
                  <div className="flex flex-wrap gap-2">
                    <BracketButton size="sm" variant="bracket" onClick={stepPrimary}>
                      ADVANCE DAY
                    </BracketButton>
                    <BracketButton size="sm" variant="ghost" onClick={openBriefing}>
                      READ BRIEFING
                    </BracketButton>
                  </div>
                }
              />
            )}
          </div>
        )}

        {tab === "inbox" && (
          <div key="inbox" className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto pt-2 pb-1">
            <InboxPanel />
          </div>
        )}

        {tab === "log" && (
          <div key="log" className="kit-anim-wipe min-h-0 flex-1 pt-2">
            {selectedEvent ? (
              <EmptyState
                title="Log is on the board"
                body="The open decision page carries the one log stream."
                action={
                  <BracketButton size="sm" variant="bracket" onClick={closeDossier}>
                    CLOSE DECISION
                  </BracketButton>
                }
              />
            ) : (
              <LogBody
                virtualize
                className="min-h-0 flex-1"
                emptyAction={
                  <BracketButton size="sm" variant="bracket" onClick={stepPrimary}>
                    ADVANCE DAY
                  </BracketButton>
                }
              />
            )}
          </div>
        )}
      </TabStrip>
    </aside>
  );
}
