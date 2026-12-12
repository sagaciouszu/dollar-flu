import { useMemo, useState } from "react";
import {
  BracketButton,
  DataList,
  Keycap,
  SectionHeader,
  TerminalDialog,
} from "@/components/shd/kit";
import { CONDITION_META } from "@/lib/condition";
import { downloadCsv } from "@/lib/export";
import { encodeShareCode, scenarioFromConfig } from "@/lib/scenario";
import { formatCompact } from "@/lib/series";
import { type RunEndReason, type RunStats, runStats, statsToCsv } from "@/lib/verdict";
import { archiveById } from "@/sim/model/archive";
import type { Level } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";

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
    line: "The mass of the populace carries protection. The wave has nowhere left to burn.",
  },
  collapsed: {
    word: "COLLAPSED",
    line: "The system failed. Command continues in aftermath.",
  },
  abandoned: {
    word: "ABANDONED",
    line: "The operator stood down. The record ends unfinished.",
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
    { id: "peak-hospital", label: "Peak hospitalised", value: formatCompact(stats.peakHospital) },
    { id: "deaths", label: "Total deaths", value: formatCompact(stats.totalDeaths) },
    { id: "directives", label: "Directives issued", value: String(stats.directives) },
    { id: "strain", label: "Strain peak", value: String(stats.strainPeak) },
    {
      id: "coverage",
      label: "Vaccine coverage",
      value: `${Math.round(stats.vaccineCoverage * 100)}%`,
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
  const history = useSandbox((s) => s.history);
  const config = useSandbox((s) => s.config);
  const initialConfig = useSandbox((s) => s.initialConfig);
  const directives = useSandbox((s) => s.directives);
  const events = useSandbox((s) => s.events);
  const endRun = useSandbox((s) => s.endRun);
  const dismissPendingEnd = useSandbox((s) => s.dismissPendingEnd);
  const closeVerdict = useSandbox((s) => s.closeVerdict);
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
  const shareCode = useMemo(
    () => encodeShareCode(scenarioFromConfig("Run start", initialConfig)),
    [initialConfig],
  );
  const archiveUnlocks = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ id: string; title: string }> = [];
    for (const event of events) {
      if (!event.archiveId || seen.has(event.archiveId)) continue;
      seen.add(event.archiveId);
      out.push({
        id: event.archiveId,
        title: archiveById(event.archiveId)?.title ?? event.archiveId,
      });
    }
    return out;
  }, [events]);

  // Closing the collapse verdict is continuing: dismissing the dialog must
  // never abandon the run.
  const dismiss = () => {
    if (runEnd === "collapsed" && !aftermath) continueAftermath();
    else closeVerdict();
  };
  const copy = runEnd === null ? null : REASON_COPY[runEnd];
  const rows = useMemo(() => (stats ? statRows(stats) : []), [stats]);

  const copyShare = () => {
    void navigator.clipboard
      ?.writeText(shareCode)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };

  return (
    <>
      {pendingEnd !== null && !verdictOpen && (
        <div
          role="status"
          data-testid="end-offer"
          className={`mx-2 mt-2 flex min-w-0 flex-wrap items-center gap-2 border px-3 py-1.5 font-data text-xs uppercase tracking-[0.14em] ${
            OFFER_TONE[pendingEnd] ?? "border-border text-foreground"
          }`}
        >
          <span aria-hidden="true" className="shrink-0 text-sm leading-none">
            ◈
          </span>
          <span className="min-w-0 truncate">
            {`${REASON_COPY[pendingEnd].word} OFFER // END THE RUN EARLY?`}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <BracketButton variant="solid" size="sm" onClick={() => endRun(pendingEnd)}>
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
        subtitle="SHD after-action summary · statistics from the stored run record"
        className="max-w-3xl"
        footer={
          <>
            <Keycap label="Close">ESC</Keycap>
            {runEnd === "collapsed" && !aftermath ? (
              <BracketButton variant="solid" size="sm" onClick={continueAftermath}>
                CONTINUE IN AFTERMATH
              </BracketButton>
            ) : null}
            <BracketButton variant="bracket" size="sm" className="ml-auto" onClick={dismiss}>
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
                <ul className="flex flex-col gap-1 px-1">
                  {archiveUnlocks.map((entry) => (
                    <li key={entry.id} className="flex min-w-0 items-baseline gap-2 text-sm">
                      <span className="hud-value shrink-0 text-xs text-primary">{entry.id}</span>
                      <span className="min-w-0 truncate text-muted-foreground">{entry.title}</span>
                    </li>
                  ))}
                </ul>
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
          </>
        )}
      </TerminalDialog>
    </>
  );
}
