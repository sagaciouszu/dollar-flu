import { type ColumnDef, useTable } from "@tanstack/react-table";
import { Crosshair, X } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { SectionHeading } from "@/components/dashboard/SectionHeading";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { Badge } from "@/components/reui/badge";
import {
  DataGrid,
  type DataGridFeatures,
  dataGridFeatures,
} from "@/components/reui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Frame, FrameHeader, FramePanel } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";
import { appConfig } from "@/config/app";
import { downloadCsv, seriesCsv } from "@/lib/export";
import { patchBreadcrumb, patchTier, type RegionRow, regionRows } from "@/lib/regions";
import { formatCompact, toSeries } from "@/lib/series";
import { AGGREGATE_IDS, activeOf } from "@/sim/aggregate";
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
  const visibleRows = useMemo(() => rows.slice(0, ROW_LIMIT), [rows]);
  const selectedRow = useMemo(
    () => (selected ? regionRows(tree, [selected], epiFor, params, contactModifier)[0] : null),
    [tree, selected, epiFor, params, contactModifier],
  );

  const series = useMemo(() => {
    if (!selected) return [];
    const known =
      tree.leaves.includes(selected) || (AGGREGATE_IDS as readonly string[]).includes(selected);
    if (!known) return [];
    return toSeries(history, selected)
      .filter((point) => point.day <= day)
      .map((point) => point.active)
      .slice(-60);
  }, [selected, tree, history, day]);

  const columns = useMemo<ColumnDef<DataGridFeatures, RegionRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => <DataGridColumnHeader title="Region" column={column} />,
        cell: ({ row }) => (
          <button
            type="button"
            className={`max-w-36 truncate text-left hover:text-primary ${
              row.original.id === selected ? "text-primary" : ""
            }`}
            title={row.original.name}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(row.original.id);
            }}
          >
            {row.original.name}
          </button>
        ),
        size: 150,
      },
      {
        accessorKey: "active",
        header: ({ column }) => <DataGridColumnHeader title="Active" column={column} />,
        cell: ({ row }) => {
          const previous = history.at(day - 1);
          const previousState = previous
            ? (previous.patches.get(row.original.id) ?? previous.aggregates.get(row.original.id))
            : undefined;
          const delta = previousState ? row.original.active - activeOf(previousState) : 0;
          return (
            <span className="flex items-center justify-end gap-1 tabular-nums">
              {formatCompact(row.original.active)}
              {delta !== 0 && (
                <span className={delta > 0 ? "text-destructive" : "text-success"}>
                  {delta > 0 ? "▲" : "▼"}
                </span>
              )}
            </span>
          );
        },
        meta: {
          headerClassName: "text-end [&>div]:justify-end",
          cellClassName: "text-end tabular-nums",
        },
        size: 64,
      },
      {
        accessorKey: "rt",
        header: ({ column }) => <DataGridColumnHeader title="Rt" column={column} />,
        cell: ({ row }) => (
          <Badge variant={row.original.rt > 1 ? "destructive-light" : "success-light"}>
            {row.original.rt.toFixed(2)}
          </Badge>
        ),
        meta: {
          headerClassName: "text-end [&>div]:justify-end",
          cellClassName: "text-end",
        },
        size: 64,
      },
      {
        accessorKey: "hospitalLoad",
        header: ({ column }) => <DataGridColumnHeader title="Load" column={column} />,
        cell: ({ row }) => (
          <span className={row.original.hospitalLoad > 1 ? "text-destructive" : undefined}>
            {Math.round(row.original.hospitalLoad * 100)}%
          </span>
        ),
        meta: {
          headerClassName: "text-end [&>div]:justify-end",
          cellClassName: "text-end tabular-nums",
        },
        size: 56,
      },
    ],
    [selected, onSelect, history, day],
  );

  const table = useTable({
    features: dataGridFeatures,
    data: visibleRows,
    columns,
    getRowId: (row) => row.id,
    initialState: { sorting: [{ id: "active", desc: true }] },
  });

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
              {appConfig.levels[level]} · {Math.min(rows.length, ROW_LIMIT)}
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
            {selected && (
              <span className="flex items-center gap-2 font-data text-xs uppercase tracking-widest">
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
                      seriesCsv(toSeries(history, selected)),
                    )
                  }
                >
                  + Export CSV
                </button>
              </span>
            )}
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

        {series.length > 1 && <Sparkline values={series} className="h-5 w-full text-primary/70" />}
      </FramePanel>

      <FramePanel className="p-0">
        <DataGrid
          table={table}
          recordCount={visibleRows.length}
          onRowClick={(row) => onSelect(row.id)}
          emptyMessage="No regions at this level."
          tableLayout={{ dense: true, rowBorder: true, headerBorder: true }}
          tableClassNames={{ bodyRow: "cursor-pointer" }}
        >
          <DataGridScrollArea className="h-36">
            <DataGridTable />
          </DataGridScrollArea>
        </DataGrid>
      </FramePanel>
    </Frame>
  );
}
