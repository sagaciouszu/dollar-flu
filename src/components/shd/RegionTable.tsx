import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import type { RegionRow } from "@/lib/regions";
import { formatCompact } from "@/lib/series";
import { statusOfLoad } from "@/lib/status";
import type { PatchId } from "@/sim/types";

type SortKey = "name" | "active" | "rt" | "hospitalLoad";

interface RegionTableProps {
  rows: RegionRow[];
  selected: PatchId | null;
  onSelect: (id: PatchId) => void;
  /** Change in active cases since the previous day, per region. */
  activeDelta?: Map<PatchId, number>;
  limit?: number;
}

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "name", label: "Region", numeric: false },
  { key: "active", label: "Active", numeric: true },
  { key: "rt", label: "Rt", numeric: true },
  { key: "hospitalLoad", label: "Load", numeric: true },
];

const LOAD_COLOR = {
  nominal: "text-info",
  alert: "text-warning",
  critical: "text-destructive",
  standby: "text-muted-foreground",
};

/**
 * The regional readout as a terminal table: four columns, click a header to
 * sort, click a row to inspect it. It replaces the 12k-line spreadsheet engine
 * that only ever served this one list.
 */
export function RegionTable({ rows, selected, onSelect, activeDelta, limit }: RegionTableProps) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: "active",
    desc: true,
  });

  const sorted = useMemo(() => {
    const direction = sort.desc ? -1 : 1;
    const list = [...rows].sort((a, b) => {
      if (sort.key === "name") return a.name.localeCompare(b.name) * direction;
      return (a[sort.key] - b[sort.key]) * direction;
    });
    return limit ? list.slice(0, limit) : list;
  }, [rows, sort, limit]);

  const toggle = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, desc: !current.desc }
        : { key, desc: COLUMNS.find((column) => column.key === key)?.numeric ?? true },
    );
  };

  return (
    <div className="shd-table max-h-36 overflow-y-auto">
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-[46%]" />
          <col className="w-[20%]" />
          <col className="w-[17%]" />
          <col className="w-[17%]" />
        </colgroup>
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-border/60">
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={
                  sort.key === column.key ? (sort.desc ? "descending" : "ascending") : "none"
                }
                className={`px-2 py-1 font-data text-xs uppercase tracking-widest text-muted-foreground ${
                  column.numeric ? "text-right" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggle(column.key)}
                  className="inline-flex items-center gap-1 uppercase tracking-widest transition-colors hover:text-foreground"
                >
                  {column.label}
                  {sort.key === column.key &&
                    (sort.desc ? (
                      <ArrowDown className="size-3" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="size-3" aria-hidden="true" />
                    ))}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const delta = activeDelta?.get(row.id) ?? 0;
            const loadStatus = statusOfLoad(row.hospitalLoad);
            return (
              <tr
                key={row.id}
                tabIndex={0}
                aria-current={row.id === selected ? "true" : undefined}
                onClick={() => onSelect(row.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(row.id);
                  }
                }}
                className={`h-7 cursor-pointer border-b border-border/30 font-data text-xs tabular-nums transition-colors hover:bg-muted/40 ${
                  row.id === selected ? "bg-primary/10 text-foreground" : ""
                }`}
              >
                <td className="max-w-0 truncate px-2 py-1 font-display uppercase tracking-wide">
                  {row.name}
                </td>
                <td className="px-2 py-1 text-right">
                  <span className="flex items-center justify-end gap-1">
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
                </td>
                <td
                  className={`px-2 py-1 text-right ${row.rt > 1 ? "text-destructive" : "text-success"}`}
                >
                  {row.rt.toFixed(2)}
                </td>
                <td className={`px-2 py-1 text-right ${LOAD_COLOR[loadStatus]}`}>
                  {Math.round(row.hospitalLoad * 100)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
