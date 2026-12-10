import { Crosshair, X } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { Badge } from "@/components/reui/badge";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import { RegionTable } from "@/components/shd/RegionTable";
import { Button } from "@/components/ui/button";
import { appConfig } from "@/config/app";
import { downloadCsv, seriesCsv } from "@/lib/export";
import { patchBreadcrumb, patchTier, regionRows } from "@/lib/regions";
import { formatCompact, toSeries } from "@/lib/series";
import { AGGREGATE_IDS, activeOf, sumLeaves } from "@/sim/aggregate";
import type { History } from "@/sim/history";
import type { DiseaseParams, Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

const ROW_LIMIT = 24;

function StatLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className="font-data text-xs tabular-nums">{value}</span>
    </div>
  );
}

export interface RegionReadoutProps {
  tree: PatchTree;
  level: Level;
  nodes: PatchId[];
  epiFor: (id: PatchId) => PatchEpi;
  params: DiseaseParams;
  contactModifier: number;
  selected: PatchId | null;
  onSelect: (id: PatchId | null) => void;
  history: History;
  day: number;
}

export function RegionReadout({
  tree,
  level,
  nodes,
  epiFor,
  params,
  contactModifier,
  selected,
  onSelect,
  history,
  day,
}: RegionReadoutProps) {
  const rows = useMemo(
    () => regionRows(tree, nodes, epiFor, params, contactModifier),
    [tree, nodes, epiFor, params, contactModifier],
  );
  const selectedRow = useMemo(
    () => (selected ? regionRows(tree, [selected], epiFor, params, contactModifier)[0] : null),
    [tree, selected, epiFor, params, contactModifier],
  );

  const series = useMemo(() => {
    if (!selected) return [];
    const known =
      tree.leaves.includes(selected) || (AGGREGATE_IDS as readonly string[]).includes(selected);
    if (!known) return [];
    return toSeries(history, selected, tree)
      .filter((point) => point.day <= day)
      .map((point) => point.active)
      .slice(-60);
  }, [selected, tree, history, day]);

  // Day-over-day change in active cases, shown beside each row's count.
  const activeDelta = useMemo(() => {
    const previous = history.at(day - 1);
    const deltas = new Map<PatchId, number>();
    if (!previous) return deltas;
    for (const row of rows) {
      const state =
        previous.patches.get(row.id) ??
        previous.aggregates.get(row.id) ??
        sumLeaves(tree, previous.patches, row.id);
      deltas.set(row.id, row.active - activeOf(state));
    }
    return deltas;
  }, [history, day, rows, tree]);

  const tier = selected ? patchTier(selected) : null;
  const breadcrumb = selected ? patchBreadcrumb(tree, selected) : [];

  return (
    <Frame stacked dense className="shrink-0">
      <FrameHeader>
        <SectionHeading
          icon={Crosshair}
          title="Regional Readout"
          right={
            <span>
              {appConfig.levels[level]} ·{" "}
              {rows.length > ROW_LIMIT ? `${ROW_LIMIT} of ${rows.length}` : rows.length}
            </span>
          }
        />
      </FrameHeader>

      <FramePanel className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Selected region
              </span>
              {tier && <Badge variant="outline">{tier}</Badge>}
            </span>
            <span className="truncate font-display text-base font-semibold uppercase tracking-tight">
              {selectedRow?.name ?? "None"}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {breadcrumb.length > 0 ? breadcrumb.join(" / ") : "Pick a region to inspect"}
            </span>
            <span className="flex h-4 items-center gap-2 font-data text-xs uppercase tracking-widest">
              {selected && (
                <>
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => onSelect(null)}
                  >
                    Clear
                  </button>
                  <span className="text-muted-foreground/60">/</span>
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() =>
                      downloadCsv(
                        `dollar-flu-${selected}-day${day}.csv`,
                        seriesCsv(toSeries(history, selected, tree)),
                      )
                    }
                  >
                    + Export CSV
                  </button>
                </>
              )}
            </span>
          </div>
          {selected && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Clear selection"
              onClick={() => onSelect(null)}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>

        <div className="min-h-24">
          {selectedRow ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <StatLine label="Active" value={formatCompact(selectedRow.active)} />
              <StatLine
                label="Rt"
                value={
                  <Badge variant={selectedRow.rt > 1 ? "destructive-light" : "success-light"}>
                    {selectedRow.rt.toFixed(2)}
                  </Badge>
                }
              />
              <StatLine
                label="Beds"
                value={`${formatCompact(selectedRow.hospitalized)} / ${formatCompact(selectedRow.capacity)}`}
              />
              <StatLine label="Deaths" value={formatCompact(selectedRow.deaths)} />
              <StatLine label="Immune" value={`${selectedRow.immunePct.toFixed(1)}%`} />
              <StatLine label="Population" value={formatCompact(selectedRow.population)} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Click a region on the map or a row below to inspect it.
            </p>
          )}
        </div>

        <div className="h-5">
          {series.length > 1 && (
            <Sparkline values={series} className="h-5 w-full text-primary/70" />
          )}
        </div>
      </FramePanel>

      <FramePanel className="p-0">
        {rows.length > 0 ? (
          <RegionTable
            rows={rows}
            selected={selected}
            onSelect={onSelect}
            activeDelta={activeDelta}
            limit={ROW_LIMIT}
          />
        ) : (
          <p className="p-3 text-xs text-muted-foreground">No regions at this level.</p>
        )}
      </FramePanel>
    </Frame>
  );
}
