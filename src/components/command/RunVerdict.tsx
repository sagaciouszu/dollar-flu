import { useMemo, useState } from "react";
import { EpidemicCurve } from "@/components/dashboard/EpidemicCurve";
import {
  BracketButton,
  DataList,
  Keycap,
  SectionHeader,
  TerminalDialog,
} from "@/components/shd/kit";
import { copyText } from "@/lib/clipboard";
import { CONDITION_META } from "@/lib/condition";
import { downloadCsv } from "@/lib/export";
import { goalsFromHistory, objectivesMet } from "@/lib/goals";
import { PRESET_LABELS } from "@/lib/labels";
import { runHistoryId } from "@/lib/run-history";
import { encodeShareCode, scenarioFromConfig } from "@/lib/scenario";
import { formatCompact } from "@/lib/series";
import {
  directiveLedger,
  measuresUsed,
  nextRunSuggestion,
  type RunEndReason,
  type RunStats,
  rankForScore,
  runRanking,
  runStats,
  statsToCsv,
  verdictLine,
  whoPaid,
} from "@/lib/verdict";
import { archiveById } from "@/sim/model/archive";
import type { Level } from "@/sim/types";
import {
  handledEventIds,
  ordersOf,
  PATCH_TREE,
  useArchiveActivated,
  useSandbox,
} from "@/store/sandbox";

const REASON_COPY: Record<RunEndReason, { word: string; line: string }> = {
  horizon: {
    word: "HORIZON",
    line: "The clock is out. Seven hundred and twenty days on the record and the outbreak is still standing.",
  },
  contained: {
    word: "CONTAINED",
    line: "Fourteen days with no active case. The chain of transmission is broken.",
  },
  protected: {
    word: "PROTECTED",
    line: "Most of the population is immune. The wave has nowhere left to burn.",
  },
  collapsed: {
    word: "COLLAPSED",
    line: "The system failed. Command continues in aftermath.",
  },
  abandoned: {
    word: "ABANDONED",
    line: "The analyst stood down. The record ends unfinished.",
  },
};

const LEVEL_NAMES: Record<Level, string> = { 0: "WORLD", 1: "US", 2: "NYC" };

const OFFER_TONE: Partial<Record<RunEndReason, string>> = {
  contained: "border-success/70 text-success",
  protected: "border-primary/70 text-primary",
};

/** One line of the flat statistics table. */
interface StatRow {
  id: string;
  label: string;
  value: string;
}

function statRows(stats: RunStats): StatRow[] {
  return [
    { id: "days", label: "Days elapsed", value: String(stats.days) },
    { id: "peak-active", label: "Peak active", value: formatCompact(stats.peakActive) },
    { id: "peak-hospital", label: "Peak hospitalized", value: formatCompact(stats.peakHospital) },
    { id: "deaths", label: "Total deaths", value: formatCompact(stats.totalDeaths) },
    { id: "directives", label: "Directives issued", value: String(stats.directives) },
    { id: "strain", label: "Final strain", value: String(stats.finalStrain) },
    {
      id: "coverage",
      label: "Immune share",
      value: `${Math.round(stats.immuneShare * 100)}%`,
    },
    ...(Object.keys(CONDITION_META) as Array<keyof typeof CONDITION_META>).map((id) => ({
      id: `days-${id}`,
      label: `Days ${CONDITION_META[id].label}`,
      value: String(stats.daysByCondition[id]),
    })),
  ];
}

export interface RunVerdictProps {
  /** Injectable statistics for the empty-level state; defaults to the live run. */
  stats?: RunStats;
}

/**
 * The run verdict: a non-modal offer banner for an early end, and the terminal
 * dialog that lands the story when the run ends. Rendered from App so the
 * shell stays a dumb slot layout. The dialog is re-openable from the run menu;
 * its share code always describes the run's start state, never the live config.
 */
export function RunVerdict({ stats: injectedStats }: RunVerdictProps = {}) {
  const runEnd = useSandbox((s) => s.runEnd);
  const verdictOpen = useSandbox((s) => s.verdictOpen);
  const aftermath = useSandbox((s) => s.aftermath);
  const pendingEnd = useSandbox((s) => s.pendingEnd);
  const pendingOffer = pendingEnd === "dismissed" ? null : pendingEnd;
  const history = useSandbox((s) => s.history);
  const config = useSandbox((s) => s.config);
  const initialConfig = useSandbox((s) => s.initialConfig);
  const resolutions = useSandbox((s) => s.resolutions);
  const events = useSandbox((s) => s.events);
  const directives = useMemo(() => ordersOf(resolutions), [resolutions]);
  const archiveActivated = useArchiveActivated();
  const endRun = useSandbox((s) => s.endRun);
  const rewind = useSandbox((s) => s.rewind);
  const runHistory = useSandbox((s) => s.runHistory);
  const applyPreset = useSandbox((s) => s.applyPreset);
  const dismissPendingEnd = useSandbox((s) => s.dismissPendingEnd);
  const closeVerdict = useSandbox((s) => s.closeVerdict);
  const openArchive = useSandbox((s) => s.openArchive);
  const continueAftermath = useSandbox((s) => s.continueAftermath);
  const [copied, setCopied] = useState(false);

  // The verdict stays mounted all run, but the statistics walk the whole
  // history: only pay for them while the dialog is actually open.
  const liveStats = useMemo(
    () =>
      verdictOpen ? runStats({ history, tree: PATCH_TREE, directives, events, config }) : null,
    [verdictOpen, history, directives, events, config],
  );
  const stats = injectedStats ?? liveStats;
  const population = PATCH_TREE.nodes.get("WORLD")?.population ?? 1;
  const ranking = useMemo(
    () => (stats ? runRanking({ stats, config, population }) : null),
    [stats, config, population],
  );
  const goals = useMemo(() => goalsFromHistory({ history, config }), [history, config]);
  // The scorecard compares against the run filed just before this one. An
  // entry from before the scorecard existed has no dimension scores: no delta.
  const priorRun = useMemo(() => {
    if (!stats || runEnd === null) return null;
    const currentId = runHistoryId(config.seed, stats.days, runEnd);
    const index = runHistory.findIndex((entry) => entry.id === currentId);
    const last = index >= 0 ? runHistory[index + 1] : runHistory[0];
    return last?.dimensions?.length ? last : null;
  }, [stats, runEnd, runHistory, config.seed]);
  const ledger = useMemo(
    () => (verdictOpen ? directiveLedger({ history, tree: PATCH_TREE, directives }) : []),
    [verdictOpen, history, directives],
  );
  const paid = useMemo(
    () => (verdictOpen ? whoPaid({ history, tree: PATCH_TREE, events }) : null),
    [verdictOpen, history, events],
  );
  // Unanswered decision traffic: what the run was warned about and let pass.
  const missed = useMemo(() => {
    if (!verdictOpen) return [];
    const handled = handledEventIds(resolutions);
    return events
      .filter((event) => (event.actions?.length ?? 0) > 0 && !handled.has(event.id))
      .sort((a, b) => a.day - b.day)
      .slice(0, 5);
  }, [verdictOpen, events, resolutions]);
  const measures = useMemo(() => (verdictOpen ? measuresUsed(config) : []), [verdictOpen, config]);
  const shareCode = useMemo(
    () => encodeShareCode(scenarioFromConfig("Run start", initialConfig)),
    [initialConfig],
  );
  // The run-scoped activated set is the single source: the verdict lists
  // exactly the archive entries this run unlocked, in arrival order.
  const archiveUnlocks = useMemo(
    () =>
      Array.from(archiveActivated, (id) => ({
        id,
        title: archiveById(id)?.title ?? id,
      })),
    [archiveActivated],
  );

  // Closing the collapse verdict is continuing: dismissing the dialog must
  // never abandon the run.
  const dismiss = () => {
    if (runEnd === "collapsed" && !aftermath) continueAftermath();
    else closeVerdict();
  };
  const copy = runEnd === null ? null : REASON_COPY[runEnd];
  const rows = useMemo(() => (stats ? statRows(stats) : []), [stats]);

  const copyShare = () => {
    void copyText(shareCode).then(setCopied);
  };

  return (
    <>
      {pendingOffer !== null && !verdictOpen && (
        <div
          data-testid="end-offer"
          className={`mx-2 mt-2 flex min-w-0 flex-wrap items-center gap-2 border px-3 py-1.5 font-data text-xs uppercase tracking-[0.14em] ${
            OFFER_TONE[pendingOffer] ?? "border-border text-foreground"
          }`}
        >
          <span aria-hidden="true" className="shrink-0 text-sm leading-none">
            ◈
          </span>
          <span className="min-w-0 truncate" role="status" aria-live="polite">
            {`${REASON_COPY[pendingOffer].word} OFFER // END THE RUN EARLY?`}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <BracketButton variant="solid" size="sm" onClick={() => endRun(pendingOffer)}>
              END RUN
            </BracketButton>
            <BracketButton variant="ghost" size="sm" onClick={dismissPendingEnd}>
              CONTINUE
            </BracketButton>
          </div>
        </div>
      )}

      <TerminalDialog
        open={verdictOpen && copy !== null}
        onOpenChange={(open) => {
          if (!open) dismiss();
        }}
        title="RUN VERDICT"
        subtitle="City Emergency after-action summary · statistics from the stored run record"
        className="max-w-4xl"
        footer={
          <>
            <Keycap label="Close">ESC</Keycap>
            {runEnd === "collapsed" && !aftermath ? (
              <BracketButton
                variant="solid"
                size="sm"
                className="h-auto max-w-full whitespace-normal text-left"
                onClick={continueAftermath}
              >
                CONTINUE IN AFTERMATH
              </BracketButton>
            ) : null}
            <BracketButton
              variant="bracket"
              size="sm"
              className="h-auto max-w-full whitespace-normal text-left"
              aria-label="Rewind the run to its start"
              onClick={rewind}
            >
              REWIND
            </BracketButton>
            <BracketButton
              variant="bracket"
              size="sm"
              className="ml-auto h-auto max-w-full whitespace-normal text-left"
              onClick={dismiss}
            >
              RETURN TO BOARD
            </BracketButton>
          </>
        }
      >
        {copy && stats && (
          <>
            <div className="flex flex-col gap-1">
              <span className="hud-meta hud-meta-sub">RUN ENDED</span>
              <span
                data-testid="verdict-reason"
                className="hud-title text-2xl leading-none font-semibold uppercase tracking-tight text-primary"
              >
                {copy.word}
              </span>
              <p className="max-w-prose text-sm text-muted-foreground">{copy.line}</p>
            </div>

            {ranking && (
              <div data-testid="verdict-rank" className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="hud-title text-lg font-semibold">RANK {ranking.rank}</span>
                  <span className="font-data text-xs tabular-nums text-muted-foreground">
                    {ranking.score} / 100
                  </span>
                  <span className="text-sm text-muted-foreground">{verdictLine(ranking)}</span>
                  {priorRun && (
                    <span className="hud-meta hud-meta-sub ml-auto">
                      VS LAST RUN · {priorRun.rank}
                    </span>
                  )}
                </div>
                <div
                  data-testid="verdict-scorecard"
                  className="grid grid-cols-2 gap-x-4 gap-y-2 font-data"
                >
                  {ranking.dimensions.map((dimension) => {
                    const before = priorRun?.dimensions?.find((entry) => entry.id === dimension.id);
                    const delta = before ? dimension.score - before.score : null;
                    return (
                      <div
                        key={dimension.id}
                        data-dimension={dimension.id}
                        data-score={dimension.score}
                        data-delta={delta ?? "none"}
                        className="flex min-w-0 flex-col border-t border-border pt-1"
                      >
                        <span className="hud-meta hud-meta-sub">{dimension.label}</span>
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <b className="hud-primary text-xl leading-none">
                            {rankForScore(dimension.score)}
                          </b>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {dimension.score}
                          </span>
                          <span
                            className={`text-xs tabular-nums ${
                              delta === null || delta === 0
                                ? "text-muted-foreground"
                                : delta > 0
                                  ? "text-success"
                                  : "text-destructive"
                            }`}
                          >
                            {delta === null
                              ? "NO PRIOR"
                              : delta === 0
                                ? "="
                                : `${delta > 0 ? "+" : ""}${delta}`}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="max-w-prose text-sm text-muted-foreground">
                  {nextRunSuggestion(ranking)}
                </p>
              </div>
            )}

            <section aria-label="Epidemic curve" className="flex flex-col gap-1">
              <EpidemicCurve />
            </section>

            <details data-testid="verdict-record" className="flex flex-col gap-1">
              <summary className="hud-meta hud-meta-sub cursor-pointer">FULL RECORD</summary>

              {runHistory.length > 0 && (
                <div data-testid="verdict-history" className="flex flex-col gap-1">
                  <span className="hud-meta hud-meta-sub">Prior runs</span>
                  <div className="flex flex-col gap-0.5 font-data text-xs text-muted-foreground">
                    {runHistory.slice(0, 6).map((entry) => (
                      <span key={entry.id}>
                        D{entry.day} {"//"} {REASON_COPY[entry.reason].word} {"//"} RANK{" "}
                        <span className="text-foreground">{entry.rank}</span> {entry.score} ·{" "}
                        {entry.presetId ? PRESET_LABELS[entry.presetId] : "SHARED CODE"}
                      </span>
                    ))}
                  </div>
                  {runHistory.find((entry) => entry.presetId !== null) && (
                    <BracketButton
                      variant="ghost"
                      size="sm"
                      className="self-start"
                      onClick={() => {
                        const entry = runHistory.find((run) => run.presetId !== null);
                        if (entry?.presetId) applyPreset(entry.presetId, entry.seed);
                      }}
                    >
                      REPLAY SEED {runHistory.find((entry) => entry.presetId !== null)?.seed}
                    </BracketButton>
                  )}
                </div>
              )}

              <div data-testid="verdict-goals" className="flex flex-col gap-1">
                <span className="font-data text-xs uppercase tracking-widest text-foreground">
                  Objectives — {objectivesMet(goals)} of {goals.length} held
                </span>
                <div className="flex flex-col gap-0.5 font-data text-xs text-muted-foreground">
                  {goals.map((goal) => (
                    <span key={goal.id}>
                      {goal.label} {"//"} <span className="text-foreground">{goal.score}</span> ·{" "}
                      {goal.note}
                    </span>
                  ))}
                </div>
              </div>

              <section aria-label="Directives ledger" className="flex flex-col gap-1">
                <SectionHeader title="DIRECTIVES LEDGER" />
                {ledger.length === 0 ? (
                  <p className="hud-meta hud-meta-sub px-1">NO DIRECTIVES ISSUED</p>
                ) : (
                  <DataList
                    rows={ledger}
                    columns={[
                      { id: "day", label: "Day", render: (row) => `D${row.day}` },
                      { id: "order", label: "Order", render: (row) => row.label },
                      { id: "target", label: "Target", render: (row) => row.target },
                      { id: "cost", label: "Cost", render: (row) => row.cost },
                      {
                        id: "outcome",
                        label: "Outcome",
                        align: "right",
                        render: (row) => row.outcome,
                      },
                    ]}
                    rowKey={(row) => row.key}
                  />
                )}
              </section>

              {paid && (
                <section aria-label="Who paid" className="flex flex-col gap-1">
                  <SectionHeader
                    title="WHO PAID"
                    actions={
                      <span className="hud-meta hud-value tabular-nums">
                        {formatCompact(paid.totalDeaths)} DEAD
                      </span>
                    }
                  />
                  {paid.places.length === 0 && paid.events.length === 0 ? (
                    <p className="hud-meta hud-meta-sub px-1">NO NAMED LOSSES</p>
                  ) : (
                    <div className="grid gap-3 px-1 sm:grid-cols-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="hud-meta hud-meta-sub">PLACES</span>
                        {paid.places.length === 0 ? (
                          <span className="text-xs text-muted-foreground">NONE</span>
                        ) : (
                          <ul className="flex flex-col gap-0.5">
                            {paid.places.map((place) => (
                              <li
                                key={place.id}
                                className="flex items-baseline justify-between gap-2 text-sm"
                              >
                                <span className="min-w-0 truncate">{place.name}</span>
                                <span className="font-data text-xs tabular-nums text-muted-foreground">
                                  {formatCompact(place.deaths)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="hud-meta hud-meta-sub">TRANSMISSIONS</span>
                        {paid.events.length === 0 ? (
                          <span className="text-xs text-muted-foreground">NONE</span>
                        ) : (
                          <ul className="flex flex-col gap-0.5">
                            {paid.events.map((entry) => (
                              <li
                                key={`${entry.day}-${entry.title}`}
                                className="flex min-w-0 gap-2 text-sm"
                              >
                                <span className="shrink-0 font-data text-xs text-muted-foreground">
                                  D{entry.day}
                                </span>
                                <span className="min-w-0 truncate">{entry.title}</span>
                                <span className="ml-auto shrink-0 font-data text-xs uppercase tracking-widest text-muted-foreground">
                                  {entry.place}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {missed.length > 0 && (
                <section aria-label="Signals missed" className="flex flex-col gap-1">
                  <SectionHeader
                    title="SIGNALS MISSED"
                    actions={
                      <span className="hud-meta hud-value tabular-nums">
                        {missed.length} UNANSWERED
                      </span>
                    }
                  />
                  <ul className="flex flex-col gap-0.5 px-1">
                    {missed.map((event) => (
                      <li
                        key={event.id}
                        className="flex items-baseline justify-between gap-2 text-sm"
                      >
                        <span className="min-w-0 truncate">{event.title}</span>
                        <span className="font-data text-xs tabular-nums text-muted-foreground">
                          D{event.day}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="px-1 text-xs text-muted-foreground">
                    These transmissions asked for an order. None came.
                  </p>
                </section>
              )}

              <section aria-label="Measures used" className="flex flex-col gap-1">
                <SectionHeader title="MEASURES USED" />
                {measures.length === 0 ? (
                  <p className="hud-meta hud-meta-sub px-1">NO MEASURES ENACTED</p>
                ) : (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
                    {measures.map((measure) => (
                      <li key={`${measure.kind}-${measure.startDay}`}>
                        <span className="text-foreground">{measure.label}</span> D{measure.startDay}
                        {measure.endDay === undefined ? "+" : `-D${measure.endDay}`}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-label="Run statistics" className="flex flex-col gap-1">
                <SectionHeader
                  title="RUN STATISTICS"
                  actions={
                    <BracketButton
                      variant="ghost"
                      size="sm"
                      onClick={() => downloadCsv("dollar-flu-verdict.csv", statsToCsv(stats))}
                    >
                      EXPORT CSV
                    </BracketButton>
                  }
                />
                <DataList
                  rows={rows}
                  columns={[
                    { id: "metric", label: "Metric", render: (row) => row.label },
                    {
                      id: "value",
                      label: "Value",
                      align: "right",
                      render: (row) => row.value,
                    },
                  ]}
                  rowKey={(row) => row.id}
                />
              </section>

              <section aria-label="By level" className="flex flex-col gap-1">
                <SectionHeader title="BY LEVEL" />
                {stats.levels.length === 0 ? (
                  <p className="hud-meta hud-meta-sub px-1">NO DATA</p>
                ) : (
                  <DataList
                    rows={stats.levels}
                    columns={[
                      { id: "level", label: "Level", render: (row) => LEVEL_NAMES[row.level] },
                      {
                        id: "deaths",
                        label: "Deaths",
                        align: "right",
                        render: (row) => formatCompact(row.deaths),
                      },
                      {
                        id: "peak",
                        label: "Peak active",
                        align: "right",
                        render: (row) => formatCompact(row.peakActive),
                      },
                    ]}
                    rowKey={(row) => String(row.level)}
                  />
                )}
              </section>

              <section aria-label="Archive unlocked" className="flex flex-col gap-1">
                <SectionHeader title="ARCHIVE UNLOCKED" />
                {archiveUnlocks.length === 0 ? (
                  <p className="hud-meta hud-meta-sub px-1">NO DATA</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 px-1">
                    <span className="hud-value tabular-nums">
                      {archiveUnlocks.length} FILED THIS RUN
                    </span>
                    <BracketButton variant="ghost" size="sm" onClick={() => openArchive()}>
                      OPEN ARCHIVE
                    </BracketButton>
                  </div>
                )}
              </section>

              <section aria-label="Share run start" className="flex flex-col gap-1">
                <SectionHeader title="SHARE RUN START" />
                <div className="flex min-w-0 items-center gap-2 px-1">
                  <code
                    data-testid="share-code"
                    className="min-w-0 flex-1 truncate border border-border/60 px-2 py-1 font-data text-xs text-muted-foreground"
                  >
                    {shareCode}
                  </code>
                  <BracketButton variant="ghost" size="sm" onClick={copyShare}>
                    {copied ? "COPIED" : "COPY"}
                  </BracketButton>
                </div>
              </section>
            </details>
          </>
        )}
      </TerminalDialog>
    </>
  );
}
