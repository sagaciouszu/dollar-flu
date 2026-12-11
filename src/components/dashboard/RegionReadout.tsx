import { Crosshair } from "lucide-react";
import { useMemo, useState } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { Frame, FrameHeader, FramePanel } from "@/components/shd/frame";
import {
  BracketButton,
  DataList,
  type DataListColumn,
  type DataListSort,
  Dossier,
  StatLine,
  StatusTag,
  type Tone,
} from "@/components/shd/kit";
import { appConfig } from "@/config/app";
import { downloadCsv, seriesCsv } from "@/lib/export";
import { patchBreadcrumb, patchTier, type RegionRow, regionRows } from "@/lib/regions";
import { formatCompact, toSeries } from "@/lib/series";
import { statusOfLoad } from "@/lib/status";
import { AGGREGATE_IDS, activeOf, sumLeaves } from "@/sim/aggregate";
import type { History } from "@/sim/history";
import type { DiseaseParams, Level, PatchEpi, PatchId, PatchTree } from "@/sim/types";

const ROW_LIMIT = 24;

const LOAD_TONE: Record<string, Tone> = {
  nominal: "default",
  alert: "warning",
  critical: "danger",
  standby: "default",
};

const LOAD_LABEL: Record<string, string> = {
  nominal: "Within capacity",
  alert: "Near capacity",
  critical: "Over capacity",
  standby: "Within capacity",
};

function compareRows(a: RegionRow, b: RegionRow, sort: DataListSort): number {
  const direction = sort.dir === "asc" ? 1 : -1;
  if (sort.id === "name") return a.name.localeCompare(b.name) * direction;
  const key = sort.id as "active" | "rt" | "hospitalLoad";
  return (a[key] - b[key]) * direction;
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
  const [sort, setSort] = useState<DataListSort>({ id: "active", dir: "desc" });
  const rows = useMemo(
    () => regionRows(tree, nodes, epiFor, params, contactModifier),
    [tree, nodes, epiFor, params, contactModifier],
  );
  const visibleRows = useMemo(
    () => [...rows].sort((a, b) => compareRows(a, b, sort)).slice(0, ROW_LIMIT),
    [rows, sort],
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
  const loadStatus = selectedRow ? statusOfLoad(selectedRow.hospitalLoad) : null;

  const columns: Array<DataListColumn<RegionRow>> = [
    {
      id: "name",
      label: "Region",
      render: (row) => <span className="block max-w-44 truncate uppercase">{row.name}</span>,
    },
    {
      id: "active",
      label: "Active",
      align: "right",
      render: (row) => {
        const delta = activeDelta.get(row.id) ?? 0;
        return (
          <span className="inline-flex items-center justify-end gap-1">
            {formatCompact(row.active)}
            <span
              className={`inline-flex min-w-9 justify-end ${
                delta > 0
                  ? "text-destructive"
                  : delta < 0
                    ? "text-success"
                    : "text-muted-foreground/50"
              }`}
            >
              {delta > 0 ? "▲" : delta < 0 ? "▼" : "·"}
              {delta === 0 ? "0" : formatCompact(Math.abs(delta))}
            </span>
          </span>
        );
      },
    },
    {
      id: "rt",
      label: "Rt",
      align: "right",
      render: (row) => (
        <span className={row.rt > 1 ? "text-destructive" : "text-success"}>
          {row.rt.toFixed(2)}
        </span>
      ),
    },
    {
      id: "hospitalLoad",
      label: "Load",
      align: "right",
      render: (row) => (
        <span
          className={
            LOAD_TONE[statusOfLoad(row.hospitalLoad)] === "danger"
              ? "text-destructive"
              : LOAD_TONE[statusOfLoad(row.hospitalLoad)] === "warning"
                ? "text-warning"
                : ""
          }
        >
          {Math.round(row.hospitalLoad * 100)}%
        </span>
      ),
    },
  ];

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
        {selectedRow && tier && loadStatus ? (
          <Dossier
            title={selectedRow.name}
            meta={`${tier} · ${breadcrumb.length > 0 ? breadcrumb.join(" / ") : "Selected region"}`}
            attribution={selectedRow.id}
            level={`${appConfig.levels[level]} level`}
            actions={
              <>
                <StatusTag status={loadStatus}>{LOAD_LABEL[loadStatus]}</StatusTag>
                <BracketButton size="sm" variant="ghost" onClick={() => onSelect(null)}>
                  Clear
                </BracketButton>
                <BracketButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadCsv(
                      `dollar-flu-${selectedRow.id}-day${day}.csv`,
                      seriesCsv(toSeries(history, selectedRow.id, tree)),
                    )
                  }
                >
                  Export CSV
                </BracketButton>
              </>
            }
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <StatLine label="Active" value={formatCompact(selectedRow.active)} />
              <StatLine
                label="Rt"
                value={selectedRow.rt.toFixed(2)}
                tone={selectedRow.rt > 1 ? "danger" : "success"}
              />
              <StatLine
                label="Beds"
                value={`${formatCompact(selectedRow.hospitalized)} / ${formatCompact(selectedRow.capacity)}`}
                meter={selectedRow.hospitalLoad}
                tone={LOAD_TONE[loadStatus]}
              />
              <StatLine label="Deaths" value={formatCompact(selectedRow.deaths)} tone="danger" />
              <StatLine
                label="Immune"
                value={selectedRow.immunePct.toFixed(1)}
                unit="%"
                meter={selectedRow.immunePct / 100}
                tone="success"
              />
              <StatLine label="Population" value={formatCompact(selectedRow.population)} />
            </div>
            <div className="h-5">
              {series.length > 1 && (
                <Sparkline values={series} className="h-5 w-full text-primary/70" />
              )}
            </div>
          </Dossier>
        ) : (
          <Dossier
            title="No region selected"
            meta={`${appConfig.levels[level]} level`}
            attribution={breadcrumb.length > 0 ? breadcrumb.join(" / ") : undefined}
          >
            <p className="text-sm text-muted-foreground">
              Click a region on the map or a row below to inspect it.
            </p>
          </Dossier>
        )}
      </FramePanel>

      <FramePanel className="p-0">
        {rows.length > 0 ? (
          <DataList
            rows={visibleRows}
            columns={columns}
            rowKey={(row) => row.id}
            selectedKey={selected}
            onSelect={(row) => onSelect(row.id)}
            sort={sort}
            onSortChange={setSort}
            className="max-h-40"
          />
        ) : (
          <div className="flex flex-col items-start gap-2 p-3">
            <p className="text-xs text-muted-foreground">No regions at this level.</p>
            {selected && (
              <BracketButton size="sm" variant="bracket" onClick={() => onSelect(null)}>
                Clear selection
              </BracketButton>
            )}
          </div>
        )}
      </FramePanel>
    </Frame>
  );
}
