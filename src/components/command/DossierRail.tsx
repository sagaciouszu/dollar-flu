import { type ReactNode, useMemo } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { useFileNav } from "@/components/command/useFileNav";
import { LogBody } from "@/components/dashboard/LogBody";
import { BracketButton, TabStrip, type TabStripTab } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { mergeArchiveUnlocks } from "@/lib/archive-unlocks";
import { visibleArchive } from "@/lib/archive-view";
import { eventKey } from "@/lib/event-key";
import { mergeFeed } from "@/lib/feed";
import { loadInterruptBudget } from "@/lib/settings";
import { MAX_ACTIVE_PROMISES, MAX_RENEGOTIATIONS } from "@/lib/threads";
import { categoryOf, type TriageCategory, tierOf } from "@/lib/triage";
import { ARCHIVE_ENTRIES, CHAPTERS } from "@/sim/model/archive";
import type { EventRecord } from "@/sim/types";
import {
  handledEventIds,
  ordersOf,
  type RailTab,
  useArchiveActivated,
  useSandbox,
} from "@/store/sandbox";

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
  const resolutions = useSandbox((s) => s.resolutions);
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const { condition } = useSituationReadout();
  const budgetRevision = useSandbox((s) => s.budgetRevision);
  // Re-read when the revision moves; the value itself is storage-backed.
  const budget = useMemo(() => {
    void budgetRevision;
    return loadInterruptBudget();
  }, [budgetRevision]);
  const handled = handledEventIds(resolutions);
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
export function PromisePanel({ idPrefix = "inbox" }: { idPrefix?: string }) {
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
        <h2 id={`${idPrefix}-promise-ledger`} className="hud-meta hud-meta-sub py-1">
          Promises{" "}
          <span className="hud-value tabular-nums">
            {promises.length}/{MAX_ACTIVE_PROMISES}
          </span>
        </h2>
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
          <h2 id={`${idPrefix}-closed-ledger`} className="hud-meta hud-meta-sub py-1">
            Closed <span className="hud-value tabular-nums">{closures.length}</span>
          </h2>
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
  const nav = useFileNav();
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
      {nav.behind && (
        <div
          data-testid="inbox-now"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border py-1 font-data text-xs tracking-widest uppercase"
        >
          <span className="shrink-0 border border-primary px-1 text-primary">NOW</span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {nav.currentEvent?.title ?? "Live watch"}
          </span>
          <BracketButton size="sm" variant="bracket" onClick={nav.returnToLive}>
            Return to live
          </BracketButton>
        </div>
      )}
      <PromisePanel idPrefix={idPrefix} />
      {groups.map((group) => (
        <section
          key={group.category}
          aria-labelledby={`${idPrefix}-${group.category}`}
          className="flex flex-col"
        >
          <h2
            id={`${idPrefix}-${group.category}`}
            className="hud-meta hud-meta-sub border-b border-border/60 py-1"
          >
            {CATEGORY_LABEL[group.category]}{" "}
            <span className="hud-value tabular-nums">
              {String(group.events.length).padStart(2, "0")}
            </span>
          </h2>
          <ul className="flex flex-col">
            {group.events.map((event) => {
              const severity = SEVERITY_META[event.severity];
              const key = eventKey(event);
              const current = key === nav.currentKey;
              const open = key === nav.openKey;
              return (
                <li
                  key={key}
                  data-current={current || undefined}
                  data-open={open || undefined}
                  aria-current={open || current ? "true" : undefined}
                  className="flex items-start gap-2 border-b border-border py-2 last:border-b-0"
                >
                  <span aria-hidden="true" className={`shrink-0 pt-0.5 text-xs ${severity.text}`}>
                    {severity.glyph}
                  </span>
                  <span className="sr-only">{event.severity}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex min-w-0 flex-wrap items-baseline gap-1">
                      <span className="hud-title min-w-0 text-sm font-semibold">{event.title}</span>
                      {current && (
                        <span className="shrink-0 border border-primary px-1 font-data text-xs text-primary uppercase">
                          NOW
                        </span>
                      )}
                      {open && (
                        <span className="shrink-0 border border-border px-1 font-data text-xs text-muted-foreground uppercase">
                          OPEN
                        </span>
                      )}
                    </span>
                    <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
                      D{event.day}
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
 * The archive as the rail browses it: the activated entries by chapter, each
 * one opening the archive overlay at its card. Finding is the rail's job;
 * reading a long entry stays in the overlay.
 */
function ArchivePanel({ idPrefix = "archive" }: { idPrefix?: string }) {
  const openArchive = useSandbox((s) => s.openArchive);
  const activated = mergeArchiveUnlocks(useArchiveActivated());
  const visible = visibleArchive(ARCHIVE_ENTRIES, activated);
  if (visible.length === 0) {
    return (
      <EmptyState
        title="No archive entries"
        body="Entries file as events unfold."
        action={
          <BracketButton size="sm" variant="bracket" onClick={() => openArchive()}>
            OPEN ARCHIVE
          </BracketButton>
        }
      />
    );
  }
  return (
    <div className="flex flex-col">
      {[...CHAPTERS]
        .sort((a, b) => a.order - b.order)
        .map((chapter) => {
          const entries = visible.filter((entry) => entry.chapter === chapter.id);
          if (entries.length === 0) return null;
          return (
            <section
              key={chapter.id}
              aria-labelledby={`${idPrefix}-${chapter.id}`}
              className="flex flex-col"
            >
              <h2
                id={`${idPrefix}-${chapter.id}`}
                className="hud-meta hud-meta-sub border-b border-border/60 py-1"
              >
                {chapter.title} <span className="hud-value tabular-nums">{entries.length}</span>
              </h2>
              <ul className="flex flex-col">
                {entries.map((entry) => (
                  <li key={entry.id} className="border-b border-border/60 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => openArchive(entry.id)}
                      className="flex w-full min-w-0 items-baseline gap-2 py-1.5 text-left transition-colors hover:text-primary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span className="shrink-0 font-data text-xs text-muted-foreground">
                        {entry.id}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm">{entry.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
    </div>
  );
}

/**
 * The permanent left rail: browsing only, behind INBOX / LOG / ARCHIVE tabs.
 * The rail never unmounts - below the board the shell stacks it under the
 * tape - and every panel's empty state carries the action that gets it going
 * again. Inbox counts are queued arrivals only. The log is one component in
 * one place: this tab. The file record on the live page is the file's own
 * memory, not a second log, so the LOG tab is kept rather than pointed at it.
 */
export function DossierRail() {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const day = useSandbox((s) => s.day);
  const stepPrimary = useSandbox((s) => s.stepPrimary);
  const level = useSandbox((s) => s.level);
  const tab = useSandbox((s) => s.railTab);
  const setTab = useSandbox((s) => s.setRailTab);
  const queued = useQueuedEvents();

  const tabs: TabStripTab[] = [
    { id: "inbox", label: `INBOX ${queued.length}` },
    {
      id: "log",
      label:
        "LOG " +
        mergeFeed(events, ordersOf(resolutions)).filter((entry) =>
          entry.event ? entry.event.level <= level && entry.event.day <= day : true,
        ).length,
    },
    { id: "archive", label: "ARCHIVE" },
  ];

  return (
    <aside aria-label="Dossier" className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-1">
      <TabStrip
        className="min-h-0 flex-1"
        tabs={tabs}
        value={tab}
        onValueChange={(id) => setTab(id as RailTab)}
      >
        {tab === "inbox" && (
          <div key="inbox" className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto pt-2 pb-1">
            <InboxPanel />
          </div>
        )}

        {tab === "log" && (
          <div key="log" className="kit-anim-wipe min-h-0 flex-1 pt-2">
            <LogBody
              virtualize
              className="min-h-0 flex-1"
              emptyAction={
                <BracketButton size="sm" variant="bracket" onClick={stepPrimary}>
                  ADVANCE DAY
                </BracketButton>
              }
            />
          </div>
        )}

        {tab === "archive" && (
          <div key="archive" className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto pt-2 pb-1">
            <ArchivePanel />
          </div>
        )}
      </TabStrip>
    </aside>
  );
}
