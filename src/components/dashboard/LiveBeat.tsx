import { useMemo } from "react";
import { useFileNav } from "@/components/command/useFileNav";
import { useOrderProjection } from "@/components/command/useOrderProjection";
import { BracketButton, HoldButton, Keycap, StatusTag } from "@/components/shd/kit";
import { HOLD_TO_CONFIRM_MS } from "@/components/shd/kit/HoldButton";
import { previewDirective } from "@/lib/choice";
import { responseWindow } from "@/lib/deadline";
import { type BeatEntry, buildFileRecord, type EchoSlip } from "@/lib/live-beat";
import { shiftTime } from "@/lib/shift";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { HORIZON_DAYS } from "@/sim/interventions";
import { CivilianImpactSummary } from "./CivilianImpactSummary";
import type { EventRecord } from "@/sim/types";
import {
  HOLD_STRAIN_COST,
  HOLD_TRUST_COST,
  resolutionOf,
  useDarkZone,
  useSandbox,
} from "@/store/sandbox";

/** One glyph per slip: a promise is a ring, a door a frame, a record a square. */
const SLIP_GLYPH = {
  PROMISE: "○",
  DOOR: "▣",
  RECORD: "■",
  PRECLUDED: "✕",
} as const;

/**
 * The position bracket: the one full-weight beat on the file. It says where
 * the open file stands against the live edge - NOW for the current file, PAST
 * for an earlier one - and, from anywhere behind it, carries the one action
 * that returns: RETURN TO LIVE. Everything older is a file record line, so
 * the page never has two live transmissions at once.
 */
export function NowBracket({ day, hour = 0 }: { day: number; hour?: number }) {
  const lastArrivalKey = useSandbox((s) => s.lastArrivalKey);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const reduced = useReducedMotion();
  const nav = useFileNav();
  // The arrival's one-shot attention pulse lives here now: it replays once
  // per new arrival, and only while this file is that arrival.
  const arriving = lastArrivalKey !== null && lastArrivalKey === dossierEvent;
  // The word describes the file; the action appears whenever the head too is
  // behind, so a current file on a reviewed day still offers the way back.
  const past = nav.fileBehind;
  const behind = nav.behind;
  return (
    <div
      data-testid="now-bracket"
      data-live={past ? "false" : "true"}
      className="flex flex-wrap items-center gap-x-2 gap-y-1 font-data text-xs tracking-widest uppercase"
    >
      <span
        key={arriving ? lastArrivalKey : "now"}
        data-arriving={arriving ? "true" : undefined}
        className={cn(
          "border px-1",
          past ? "border-warning text-warning" : "border-primary text-primary",
          arriving && !reduced && "kit-anim-flicker",
        )}
      >
        {past ? "PAST" : "NOW"}
      </span>
      <span className="text-muted-foreground">
        D{day} {shiftTime(day, hour)} · {past ? "filed record" : "open file"}
      </span>
      {behind && (
        <BracketButton
          size="sm"
          variant="bracket"
          className="ml-auto"
          onClick={nav.returnToLive}
          aria-label="Return to the live file"
        >
          Return to live <Keycap>N</Keycap>
        </BracketButton>
      )}
    </div>
  );
}

function EchoSlips({ slips }: { slips: EchoSlip[] }) {
  return (
    <div data-testid="echo-slips" className="grid gap-1 sm:grid-cols-2">
      {slips.map((slip) => (
        <span
          key={slip.label + slip.value}
          data-slip={slip.label}
          data-struck={slip.struck ? "true" : undefined}
          className={cn(
            "flex min-w-0 flex-col gap-0.5 border border-border/60 px-2 py-1 font-data text-xs",
            slip.struck ? "text-muted-foreground" : "text-foreground",
          )}
        >
          <span className="flex items-center gap-1 tracking-widest uppercase">
            <span aria-hidden="true">{SLIP_GLYPH[slip.label]}</span>
            {slip.label}
          </span>
          <span
            className={cn(
              "min-w-0 break-words text-muted-foreground",
              slip.struck && "line-through decoration-muted-foreground/70",
            )}
          >
            {slip.value}
          </span>
        </span>
      ))}
    </div>
  );
}

function RecordLine({
  entry,
  current,
  onOpen,
}: {
  entry: BeatEntry;
  current: boolean;
  onOpen: () => void;
}) {
  const kind =
    entry.kind === "transmission"
      ? "TRANSMISSION"
      : entry.kind === "echo" || entry.kind === "precluded"
        ? "ECHO"
        : entry.kind.toUpperCase();
  return (
    <button
      type="button"
      data-testid="record-line"
      data-entry={entry.id}
      aria-current={current ? "true" : undefined}
      aria-label={`${current ? "Now: " : ""}D${entry.day} ${shiftTime(entry.day, entry.hour)} · ${entry.title} · ${entry.openKey === null ? "opens the log" : "opens the file"}`}
      onClick={onOpen}
      className="group flex w-full min-w-0 items-baseline gap-2 py-0.5 text-left text-xs transition-colors hover:text-primary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span aria-hidden="true" className="shrink-0 text-primary">
        ▸
      </span>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        D{entry.day} {shiftTime(entry.day, entry.hour)}
      </span>
      <span className="shrink-0 text-muted-foreground">{kind}</span>
      {current && (
        <span data-now className="shrink-0 border border-primary px-1 text-primary">
          NOW
        </span>
      )}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-foreground underline decoration-muted-foreground/40 decoration-dotted underline-offset-2 group-hover:decoration-solid",
          entry.kind === "precluded" && "line-through",
        )}
      >
        {entry.title}
      </span>
      <span
        data-figure
        className={cn(
          "shrink-0 font-data text-xs tabular-nums",
          entry.kind === "precluded"
            ? "line-through text-muted-foreground"
            : "text-muted-foreground",
        )}
      >
        {entry.figure}
      </span>
    </button>
  );
}

/**
 * The file record: every earlier beat as one line - day, kind, title and one
 * figure - with only the newest echo left open, carrying its promise, door and
 * record slips and striking what it precluded. The tape keeps the run's
 * shape; this is the file's own memory.
 */
export function FileRecord() {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openDossier = useSandbox((s) => s.openDossier);
  const setRailTab = useSandbox((s) => s.setRailTab);
  const nav = useFileNav();
  const record = useMemo(
    () =>
      buildFileRecord({
        events,
        resolutions,
        threads,
        day,
        openEventKey: dossierEvent,
      }),
    [events, resolutions, threads, day, dossierEvent],
  );
  const open = (entry: BeatEntry): void => {
    // Every line is a link: a beat with a file opens it, and a beat filed
    // without one hands the player to the log that still holds it.
    if (entry.openKey !== null) openDossier(entry.openKey);
    else setRailTab("log");
  };
  // One entry is NOW even when a file left several lines (a transmission and
  // its order share a key): the newest line is the live one.
  const currentEntryId =
    nav.currentKey === null
      ? null
      : ([...record.entries].reverse().find((entry) => entry.openKey === nav.currentKey)?.id ??
        null);
  const isCurrent = (entry: BeatEntry): boolean => entry.id === currentEntryId;

  return (
    <section
      aria-label="File record"
      data-testid="file-record"
      className="flex flex-col gap-1 border-t border-border/60 pt-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 font-data text-xs tracking-widest uppercase">
        <span className="text-foreground">File record</span>
        <span className="flex items-center gap-2">
          {nav.behind && (
            <BracketButton size="sm" variant="bracket" onClick={nav.returnToLive}>
              Return to live
            </BracketButton>
          )}
          <span className="text-muted-foreground tabular-nums">{record.total} entries</span>
        </span>
      </div>
      {record.entries.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-2 border border-border/40 py-6 text-center">
          <span className="hud-meta hud-meta-sub">No earlier beat</span>
          <p className="max-w-56 text-xs text-muted-foreground">
            The record starts here. Every transmission you handle is filed below, one line a page,
            until the run ends.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col">
          {record.entries.map((entry) =>
            entry.expanded ? (
              <li
                key={entry.id}
                data-testid="record-echo"
                data-echo={entry.id}
                className="flex flex-col gap-1 border-b border-border/60 py-1 last:border-b-0"
              >
                <button
                  type="button"
                  aria-current={isCurrent(entry) ? "true" : undefined}
                  aria-label={`D${entry.day} ${shiftTime(entry.day, entry.hour)} · ${entry.title} · opens the file`}
                  onClick={() => open(entry)}
                  className="group flex w-full min-w-0 items-baseline gap-2 text-left text-xs transition-colors hover:text-primary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span aria-hidden="true" className="shrink-0 text-primary">
                    ▸
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    D{entry.day} {shiftTime(entry.day, entry.hour)}
                  </span>
                  <span className="shrink-0 text-primary">ECHO</span>
                  {isCurrent(entry) && (
                    <span data-now className="shrink-0 border border-primary px-1 text-primary">
                      NOW
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-foreground underline decoration-muted-foreground/40 decoration-dotted underline-offset-2 group-hover:decoration-solid">
                    {entry.title}
                  </span>
                  <span data-figure className="shrink-0 font-data text-xs text-muted-foreground">
                    {entry.figure}
                  </span>
                </button>
                {entry.slips && <EchoSlips slips={entry.slips} />}
              </li>
            ) : (
              <li key={entry.id} className="border-b border-border/40 last:border-b-0">
                <RecordLine entry={entry} current={isCurrent(entry)} onOpen={() => open(entry)} />
              </li>
            ),
          )}
        </ol>
      )}
      {record.hidden > 0 && (
        <button
          type="button"
          onClick={() => setRailTab("log")}
          className="group flex items-center gap-2 self-start font-data text-xs tracking-widest text-muted-foreground uppercase transition-colors hover:text-primary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span aria-hidden="true" className="text-primary">
            ▸
          </span>
          {record.hidden} earlier on the tape
          <span className="underline decoration-muted-foreground/40 decoration-dotted underline-offset-2 group-hover:decoration-solid">
            open the log
          </span>
        </button>
      )}
    </section>
  );
}

/**
 * The ending beat: the record's last line, naming the horizon. Rewind lives
 * on the primary control in the bar, the one place the run restarts from.
 */
export function EndingBeat() {
  const runEnd = useSandbox((s) => s.runEnd);
  if (runEnd === null) return null;
  const word = runEnd.toUpperCase();
  return (
    <section
      aria-label="End of record"
      data-testid="ending-beat"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-border/60 px-2 py-1 font-data text-xs tracking-widest uppercase"
    >
      <span className="text-foreground">Run ended · {word}</span>
      <span className="text-muted-foreground">Horizon D{HORIZON_DAYS} named</span>
    </section>
  );
}

/**
 * The one-telegraph ladder: every order is a row with its one-line price, and
 * selecting a row shows a single priced table with its detail. The same
 * number never appears three times - the row prices in words and percentages,
 * the table owns the exact Rt move and the commitment.
 */
export function OrderLadder({ event }: { event: EventRecord }) {
  const selectedOrder = useSandbox((s) => s.selectedOrder);
  const selectOrder = useSandbox((s) => s.selectOrder);
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const resolutions = useSandbox((s) => s.resolutions);
  const level = useSandbox((s) => s.level);
  const actions = event.actions ?? [];
  const resolution = resolutionOf(resolutions, event.id);
  const issued = resolution?.kind === "order" ? resolution : undefined;
  const held = resolution?.kind === "hold";
  const window = responseWindow(event.day, event.deadlineDays, engine.day);
  const windowClosed = window?.closed ?? false;
  const reviewing = day < engine.day;
  const selected = actions.find((id) => id === selectedOrder) ?? actions[0] ?? null;
  const preview = selected === null ? null : previewDirective(selected, config);
  const projection = useOrderProjection();

  if (level === 0 || event.level === 0) {
    return (
      <p
        data-testid="read-only-note"
        className="border-t border-border/60 pt-2 font-data text-xs tracking-[0.14em] text-muted-foreground uppercase"
      >
        READ-ONLY {"//"} INTELLIGENCE
      </p>
    );
  }

  if (actions.length === 0 && !issued && !held && !reviewing) return null;

  return (
    <div
      data-testid="order-card"
      className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-2"
    >
      {actions.length > 0 && (
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1">
            <span className="hud-meta">Your move</span>
            <span className="hud-meta hud-meta-sub">
              {issued ? "ORDER ISSUED" : held ? "HELD" : `${actions.length + 1} OPTIONS`}
            </span>
          </div>
          {window && (
            <div className="flex flex-wrap items-center gap-2">
              <StatusTag
                status={windowClosed ? "critical" : window.remainingDays <= 1 ? "alert" : "standby"}
              >
                {windowClosed
                  ? "WINDOW CLOSED"
                  : `RESPONSE WINDOW // ${window.remainingDays}D LEFT`}
              </StatusTag>
              <span className="text-xs text-muted-foreground">
                {windowClosed
                  ? "Orders can no longer be issued. The hold remains available."
                  : `Order by day ${window.deadlineDay}.`}
              </span>
            </div>
          )}
          {(issued !== undefined || held) && (
            <div className="flex items-center gap-2 py-2">
              <StatusTag status={issued ? "nominal" : "standby"}>
                {issued ? "ISSUED" : "HELD"}
              </StatusTag>
              <span className="hud-title min-w-0 truncate text-sm">
                {issued?.label ?? "No order"}
              </span>
            </div>
          )}
          {issued === undefined && !held && (
            <fieldset aria-label="Orders" className="m-0 flex min-w-0 flex-col border-0 p-0">
              {actions.map((id, index) => {
                const item = previewDirective(id, config);
                const active = id === selected;
                return (
                  <button
                    key={id}
                    type="button"
                    data-order-id={id}
                    aria-pressed={active}
                    onClick={() => selectOrder(id)}
                    className={cn(
                      "flex min-w-0 flex-col gap-1 whitespace-normal border-b border-border/40 py-2 text-left transition-colors last:border-b-0 hover:bg-primary/5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
                      active && "bg-primary/10",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="flex size-5 shrink-0 items-center justify-center border border-primary/50 font-data text-xs text-primary"
                      >
                        {index + 1}
                      </span>
                      <span className="hud-title min-w-0 flex-1 truncate text-base text-primary">
                        {item.label}
                      </span>
                      <span className="shrink-0 font-data text-xs tracking-widest text-muted-foreground uppercase">
                        {item.permanent ? "Hold" : "Press"}
                      </span>
                    </span>
                    <span
                      data-price
                      className="flex min-w-0 flex-wrap gap-x-2 font-data text-xs tracking-widest uppercase"
                    >
                      <span className="whitespace-normal text-foreground">{item.effect}</span>
                      <span className="text-warning">{item.cost}</span>
                      <span className="text-muted-foreground">{item.forecast}</span>
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                data-hold-row="true"
                disabled={reviewing}
                onClick={() => {
                  const state = useSandbox.getState();
                  state.closeDossier();
                  state.holdEvent(event.id);
                }}
                className="flex min-w-0 flex-col gap-1 whitespace-normal py-2 text-left transition-colors last:border-b-0 hover:bg-primary/5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center border border-muted-foreground/50 font-data text-xs text-muted-foreground"
                  >
                    0
                  </span>
                  <span className="hud-title min-w-0 flex-1 truncate text-base text-muted-foreground">
                    No order
                  </span>
                  <span className="shrink-0 font-data text-xs tracking-widest text-muted-foreground uppercase">
                    Logged
                  </span>
                </span>
                <span className="flex min-w-0 flex-wrap gap-x-2 font-data text-xs tracking-widest uppercase">
                  <span className="text-warning">{`TRUST -${Math.round(HOLD_TRUST_COST * 100)}%`}</span>
                  <span className="text-warning">{`STRAIN +${HOLD_STRAIN_COST}`}</span>
                  <span className="text-muted-foreground">the situation continues</span>
                </span>
              </button>
            </fieldset>
          )}
          {selected !== null && preview !== null && issued === undefined && !held && (
            <div className="wl-tel border border-border/60 font-data text-xs">
              <dl data-testid="telegraph" aria-label="Order telegraph" className="wl-tel-grid">
                <div className="col-span-full flex items-baseline justify-between gap-2 border-b border-border/40 px-2 py-1">
                  <dt className="tracking-widest text-muted-foreground uppercase">Telegraph</dt>
                  <dd className="min-w-0 truncate text-foreground">{preview.label}</dd>
                </div>
                <div className="wl-tel-cell">
                  <dt className="wl-tel-label">Rt</dt>
                  <dd className="wl-tel-value tabular-nums">
                    {projection.rtBefore === null || projection.rtAfter === null ? (
                      <span className="wl-tel-same">NO CONTACT EFFECT</span>
                    ) : (
                      <>
                        {projection.rtBefore.toFixed(2)} <span className="wl-tel-arrow">→</span>{" "}
                        <span
                          className={
                            projection.rtAfter < projection.rtBefore ? "wl-tel-to" : "wl-tel-same"
                          }
                        >
                          {projection.rtAfter.toFixed(2)}
                        </span>
                      </>
                    )}
                  </dd>
                </div>
                <div className="wl-tel-cell">
                  <dt className="wl-tel-label">
                    {projection.trustTarget === "publicHealth" ? "Public health" : "Government"}
                  </dt>
                  <dd className="wl-tel-value tabular-nums">
                    {Math.round(
                      (projection.trustTarget === "publicHealth"
                        ? projection.publicHealthBefore
                        : projection.governmentBefore) * 100,
                    )}
                    % <span className="wl-tel-arrow">→</span>{" "}
                    <span
                      className={
                        (projection.trustTarget === "publicHealth"
                          ? projection.publicHealthAfter
                          : projection.governmentAfter) <
                        (projection.trustTarget === "publicHealth"
                          ? projection.publicHealthBefore
                          : projection.governmentBefore)
                          ? "wl-tel-warn"
                          : "wl-tel-same"
                      }
                    >
                      {Math.round(
                        (projection.trustTarget === "publicHealth"
                          ? projection.publicHealthAfter
                          : projection.governmentAfter) * 100,
                      )}
                      %
                    </span>
                  </dd>
                </div>
                <div className="wl-tel-cell">
                  <dt className="wl-tel-label">Strain</dt>
                  <dd className="wl-tel-value tabular-nums">
                    {Math.round(projection.strainBefore)} <span className="wl-tel-arrow">→</span>{" "}
                    <span
                      className={
                        projection.strainAfter > projection.strainBefore
                          ? "wl-tel-warn"
                          : "wl-tel-same"
                      }
                    >
                      {Math.round(projection.strainAfter)}
                    </span>
                    {projection.strainAfter30d !== null && (
                      <span className="wl-tel-same">
                        {" "}
                        · 30D ≈ {Math.round(projection.strainAfter30d)}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="wl-tel-cell">
                  <dt className="wl-tel-label">Condition</dt>
                  <dd className="wl-tel-value">
                    <span className="wl-tel-same">{projection.conditionBefore.label}</span>{" "}
                    <span className="wl-tel-arrow">→</span>{" "}
                    <span
                      className={
                        projection.conditionAfter !== null &&
                        projection.conditionAfter.id !== projection.conditionBefore.id
                          ? "wl-tel-warn"
                          : "wl-tel-same"
                      }
                    >
                      {projection.conditionAfter?.label ?? projection.conditionBefore.label}
                    </span>
                  </dd>
                </div>
              </dl>
              {projection.ledger !== null && (
                <div>
                  <div className="wl-moral-cost flex flex-col gap-1 px-2 py-1 font-data text-xs border-t border-primary/10">
                    <span className="tracking-widest text-xs text-muted-foreground uppercase">
                      Moral cost
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="w-24 shrink-0 tracking-widest text-muted-foreground uppercase">
                        TRUST
                      </span>
                      <span className="min-w-0 text-primary">
                        {projection.trustDeltaBefore}% → {projection.trustDeltaAfter}%
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="w-24 shrink-0 tracking-widest text-muted-foreground uppercase">
                        STRAIN
                      </span>
                      <span className="min-w-0 text-warning">
                        {projection.strainDeltaBefore} → {projection.strainDeltaAfter}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="w-24 shrink-0 tracking-widest text-muted-foreground uppercase">
                        CONDITION
                      </span>
                      <span className="min-w-0">
                        {projection.conditionDeltaBefore?.label ?? "—"} →{" "}
                        {projection.conditionDeltaAfter?.label ?? "—"}
                      </span>
                    </div>
                  </div>
                  <div
                    data-testid="guard-ledger"
                    className="flex flex-col gap-1 border-t border-border/40 px-2 py-1 font-data text-xs"
                  >
                    {(
                      [
                        ["Now", projection.ledger.now],
                        ["After", projection.ledger.after],
                        ["Foreclosed", projection.ledger.foreclosed],
                      ] as const
                    ).map(([label, text]) => (
                      <p key={label} className="flex min-w-0 gap-2">
                        <span className="w-24 shrink-0 tracking-widest text-muted-foreground uppercase">
                          {label}
                        </span>
                        <span className="min-w-0 text-foreground">{text}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}
              <div className="wl-tel-fore">
                <span>
                  WINDOW{" "}
                  <b>
                    {window === null ? "NONE" : windowClosed ? "CLOSED" : `D${window.deadlineDay}`}
                  </b>
                </span>
                <span>
                  COMMITMENT{" "}
                  <b>
                    {preview.permanent ? "STANDING · CANNOT BE RE-DECIDED" : "MEASURE · RENEWABLE"}
                  </b>
                </span>
                <span>
                  COST <b>{preview.cost}</b>
                </span>
                {preview.disabledReason && (
                  <span className="wl-tel-refused">REFUSED {preview.disabledReason}</span>
                )}
              </div>
            </div>
          )}
          {reviewing && (
            <p className="text-xs tracking-widest text-muted-foreground uppercase">
              Past day. Return to live to issue.
            </p>
          )}

          <CivilianImpactSummary />
        </div>
      )}

      {(issued || held || reviewing) && (
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag status={issued ? "nominal" : "standby"}>
            {issued ? "Issued" : held ? "Held" : "Reviewing"}
          </StatusTag>
          {reviewing && !issued && !held && <StatusTag status="standby">Past day</StatusTag>}
        </div>
      )}
    </div>
  );
}

/**
 * The mode-aware issue bar: it follows the selected order - press to issue a
 * measure, hold Enter for a standing order - and it is pinned inside the file,
 * above the keycaps, never fixed to the page.
 */
export function IssueBar({ event }: { event: EventRecord }) {
  const selectedOrder = useSandbox((s) => s.selectedOrder);
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const resolutions = useSandbox((s) => s.resolutions);
  const level = useSandbox((s) => s.level);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const darkZone = useDarkZone();
  const actions = event.actions ?? [];
  const action = actions.find((id) => id === selectedOrder) ?? actions[0];
  if (action === undefined || level === 0 || event.level === 0) return null;
  const preview = previewDirective(action, config, darkZone);
  const resolution = resolutionOf(resolutions, event.id);
  const window = responseWindow(event.day, event.deadlineDays, engine.day);
  const disabled =
    day < engine.day ||
    (window?.closed ?? false) ||
    resolution !== undefined ||
    preview.disabledReason !== null;
  const issue = () => {
    closeDossier();
    issueDirective(action, {
      eventId: event.id,
      level: event.level,
      patch: event.patch,
      day: event.day,
      deadlineDays: event.deadlineDays,
    });
  };
  return (
    <div
      data-testid="issue-bar"
      data-mode={preview.permanent ? "hold" : "press"}
      className="sticky bottom-0 z-20 flex min-w-0 shrink-0 flex-wrap items-center gap-2 border-t border-border/60 bg-background/95 px-2 py-1 backdrop-blur"
    >
      <span className="hud-meta hud-meta-sub hidden shrink-0 sm:inline">
        {preview.permanent ? "Standing order" : "Measure"}
      </span>
      {preview.permanent ? (
        <HoldButton
          variant="solid"
          size="sm"
          className="h-auto min-h-7 max-w-full whitespace-normal text-left"
          data-hold-id={action}
          disabled={disabled}
          onConfirm={issue}
          reason="A standing order changes the run's rules and cannot be re-decided. Hold to confirm."
        >
          {`Hold to issue · ${preview.label}`}
        </HoldButton>
      ) : (
        <BracketButton
          variant="solid"
          size="sm"
          className="h-auto min-h-7 max-w-full whitespace-normal text-left"
          disabled={disabled}
          onClick={issue}
        >
          {`Issue · ${preview.label}`}
        </BracketButton>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-1 font-data text-xs tracking-widest text-muted-foreground uppercase">
        {preview.permanent ? `Hold ${HOLD_TO_CONFIRM_MS}ms` : "Press"}
        <Keycap>ENTER</Keycap>
      </span>
      {disabled && (
        <span className="w-full font-data text-xs tracking-widest text-warning uppercase">
          {day < engine.day
            ? "Past day · return to live"
            : (window?.closed ?? false)
              ? "Window closed"
              : resolution !== undefined
                ? "Decision recorded"
                : preview.disabledReason}
        </span>
      )}
    </div>
  );
}
