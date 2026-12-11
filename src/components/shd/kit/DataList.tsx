import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface DataListSort {
  id: string;
  dir: "asc" | "desc";
}

/** Alias kept for callers that shorten the name. */
export type DataSort = DataListSort;

export interface DataListColumn<T> {
  id: string;
  label: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

/** Alias kept for callers that shorten the name. */
export type DataColumn<T> = DataListColumn<T>;

export interface DataListProps<T> {
  rows: T[];
  columns: Array<DataListColumn<T>>;
  rowKey: (row: T) => string;
  selectedKey?: string | null;
  onSelect?: (row: T) => void;
  sort?: DataListSort;
  onSortChange?: (sort: DataListSort) => void;
  className?: string;
}

/**
 * Dense selectable data table: a semantic table with a sticky header row,
 * hairline row separators and no pill badges. The selected row carries
 * data-selected and an orange left bracket in its
 * first cell - the bracket, not a fill, so the one orange block stays
 * available to the shell tab. Keyboard: rows form a roving-tabindex stop,
 * ArrowUp/ArrowDown/Home/End move focus and selection, Enter/Space select.
 * Sortable headers are buttons only when onSortChange is given; the active
 * column reports aria-sort and shows a direction glyph (state is never
 * colour alone).
 */
export function DataList<T>({
  rows,
  columns,
  rowKey,
  selectedKey,
  onSelect,
  sort,
  onSortChange,
  className,
}: DataListProps<T>) {
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const [focusKey, setFocusKey] = useState<string | null>(null);
  // Revalidate against the current rows: after a filter removes the focused
  // (or selected) row, fall back so exactly one row stays tabbable.
  const focusValid =
    focusKey != null && rows.some((row) => rowKey(row) === focusKey) ? focusKey : null;
  const selectedValid =
    selectedKey != null && rows.some((row) => rowKey(row) === selectedKey) ? selectedKey : null;
  const activeKey = focusValid ?? selectedValid ?? (rows.length > 0 ? rowKey(rows[0]) : null);

  function moveTo(index: number) {
    const clamped = Math.max(0, Math.min(index, rows.length - 1));
    const row = rows[clamped];
    if (!row) return;
    const key = rowKey(row);
    setFocusKey(key);
    rowRefs.current.get(key)?.focus();
    onSelect?.(row);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>, index: number, row: T) {
    // Only the row itself owns navigation/selection keys; keys pressed on a
    // nested interactive control (button, link, input) belong to that control.
    if (event.target !== event.currentTarget) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveTo(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveTo(index - 1);
        break;
      case "Home":
        event.preventDefault();
        moveTo(0);
        break;
      case "End":
        event.preventDefault();
        moveTo(rows.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        setFocusKey(rowKey(row));
        onSelect?.(row);
        break;
    }
  }

  function handleHeaderClick(columnId: string) {
    if (!onSortChange) return;
    if (sort?.id === columnId) {
      onSortChange({ id: columnId, dir: sort.dir === "asc" ? "desc" : "asc" });
    } else {
      onSortChange({ id: columnId, dir: "asc" });
    }
  }

  return (
    <div className={cn("min-w-0 overflow-auto", className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border">
            {columns.map((column) => {
              const isSorted = sort?.id === column.id;
              const align = column.align === "right" ? "text-right" : "text-left";
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={
                    isSorted ? (sort?.dir === "asc" ? "ascending" : "descending") : undefined
                  }
                  className={cn(
                    "hud-meta sticky top-0 z-10 bg-background px-2 py-1.5 font-medium",
                    align,
                  )}
                >
                  {onSortChange ? (
                    <button
                      type="button"
                      onClick={() => handleHeaderClick(column.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
                        column.align === "right" && "flex-row-reverse",
                        isSorted && "text-foreground",
                      )}
                    >
                      {column.label}
                      {isSorted && (
                        <span aria-hidden="true" className="text-xs">
                          {sort?.dir === "asc" ? "▲" : "▼"}
                        </span>
                      )}
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-2 py-4 text-sm text-muted-foreground">
                No rows
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const key = rowKey(row);
              const selected = selectedKey != null && key === selectedKey;
              return (
                <tr
                  key={key}
                  ref={(el) => {
                    if (el) rowRefs.current.set(key, el);
                    else rowRefs.current.delete(key);
                  }}
                  tabIndex={key === activeKey ? 0 : -1}
                  data-selected={selected ? "" : undefined}
                  onClick={(event) => {
                    // A click activated on a nested control (e.g. Space on a
                    // button) bubbles here; activating the control must not
                    // also select the row.
                    const target = event.target as HTMLElement;
                    if (
                      target !== event.currentTarget &&
                      target.closest("button, a, input, select, textarea")
                    ) {
                      return;
                    }
                    setFocusKey(key);
                    onSelect?.(row);
                  }}
                  onFocus={() => setFocusKey(key)}
                  onKeyDown={(event) => handleKeyDown(event, index, row)}
                  className={cn(
                    "cursor-pointer border-b border-border transition-colors outline-none last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
                    selected && "font-medium text-foreground",
                  )}
                >
                  {columns.map((column, columnIndex) => (
                    <td
                      key={column.id}
                      className={cn(
                        "relative px-2 py-1.5 align-middle",
                        columnIndex === 0 && "pl-4",
                        column.align === "right" && "hud-value text-right tabular-nums",
                      )}
                    >
                      {columnIndex === 0 && selected && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-1 left-0 w-2 border-y border-l-2 border-primary"
                        />
                      )}
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
