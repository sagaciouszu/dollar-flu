import { type ReactNode, useEffect, useMemo } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { DossierBody } from "@/components/dashboard/EventDossier";
import { LogBody } from "@/components/dashboard/EventFeed";
import { BracketButton, Dossier, TabStrip, type TabStripTab } from "@/components/shd/kit";
import { eventKey } from "@/lib/event-key";
import { mergeFeed } from "@/lib/feed";
import { loadInterruptBudget } from "@/lib/settings";
import { categoryOf, type TriageCategory, tierOf } from "@/lib/triage";
import type { EventRecord, EventSeverity } from "@/sim/types";
import { type RailTab, useSandbox } from "@/store/sandbox";

const SEVERITY_GLYPH: Record<EventSeverity, { glyph: string; text: string }> = {
  info: { glyph: "●", text: "text-info" },
  warning: { glyph: "▲", text: "text-warning" },
  danger: { glyph: "■", text: "text-destructive" },
  success: { glyph: "●", text: "text-success" },
};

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
        tierOf(event, condition, budget) === "queue",
    )
    .reverse();
}

/**
 * The inbox: queued incidents grouped by triage category, newest first inside
 * each group. Every row carries its severity glyph, title, day and a LOCATE
 * action that takes the player to the event's patch, level and dossier. An
 * empty inbox hands the player to the log instead.
 */
export function InboxPanel() {
  const openDossier = useSandbox((s) => s.openDossier);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const queued = useQueuedEvents();
  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    events: queued.filter((event) => categoryOf(event) === category),
  })).filter((group) => group.events.length > 0);

  if (queued.length === 0) {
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
      {groups.map((group) => (
        <section
          key={group.category}
          aria-labelledby={`inbox-${group.category}`}
          className="flex flex-col"
        >
          <h3
            id={`inbox-${group.category}`}
            className="hud-meta hud-meta-sub border-b border-border/60 py-1"
          >
            {CATEGORY_LABEL[group.category]}{" "}
            <span className="hud-value tabular-nums">
              {String(group.events.length).padStart(2, "0")}
            </span>
          </h3>
          <ul className="flex flex-col">
            {group.events.map((event) => {
              const severity = SEVERITY_GLYPH[event.severity];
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
 * again. Inbox counts are queued arrivals only; the log is the bounded,
 * virtualised feed.
 */
export function DossierRail() {
  const events = useSandbox((s) => s.events);
  const directives = useSandbox((s) => s.directives);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const day = useSandbox((s) => s.day);
  const openDossier = useSandbox((s) => s.openDossier);
  const stepPrimary = useSandbox((s) => s.stepPrimary);
  const openBriefing = useSandbox((s) => s.openBriefing);
  const level = useSandbox((s) => s.level);
  const tab = useSandbox((s) => s.railTab);
  const setTab = useSandbox((s) => s.setRailTab);
  const arrivalQueue = useSandbox((s) => s.arrivalQueue);
  const revealNext = useSandbox((s) => s.revealNext);
  const dismissArrivals = useSandbox((s) => s.dismissArrivals);
  const queued = useQueuedEvents();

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
        {arrivalQueue.length > 0 && (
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

        {tab === "dossier" && (
          <div
            key={`dossier-${dossierEvent ?? (latest ? eventKey(latest) : "empty")}`}
            className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto pb-1"
          >
            {selectedEvent ? (
              <DossierBody event={selectedEvent} />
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
          <div key="inbox" className="kit-anim-wipe min-h-0 flex-1 overflow-y-auto pb-1">
            <InboxPanel />
          </div>
        )}

        {tab === "log" && (
          <div key="log" className="kit-anim-wipe min-h-0 flex-1">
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
      </TabStrip>
    </aside>
  );
}
