import { cn } from "@/lib/utils";
import type { ArchiveEntry } from "@/sim/model/archive";

export interface ArchiveGraphProps {
  entries: ArchiveEntry[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

const COL_W = 190;
const ROW_H = 34;
const NODE_H = 24;
const NODE_W = 174;
const HEADER_H = 24;

/** Most entries the graph draws at once; search narrows it past this. */
export const GRAPH_ENTRY_LIMIT = 60;

/**
 * The archive as an intel graph: chapters are columns, entries stack inside
 * them, and a related id draws an edge between two activated entries. Nodes
 * are real buttons over an SVG edge layer, so the graph keeps the keyboard
 * path the list has. Only entries already visible are drawn - the graph never
 * spoils a sealed entry.
 */
export function ArchiveGraph({ entries, selectedId, onSelect }: ArchiveGraphProps) {
  const shown = entries.slice(0, GRAPH_ENTRY_LIMIT);
  const columns = new Map<string, ArchiveEntry[]>();
  for (const entry of shown) {
    const column = columns.get(entry.chapter) ?? [];
    column.push(entry);
    columns.set(entry.chapter, column);
  }
  const chapterIds = [...columns.keys()];
  const position = new Map<string, { x: number; y: number }>();
  for (const [column, id] of chapterIds.entries()) {
    for (const [row, entry] of (columns.get(id) ?? []).entries()) {
      position.set(entry.id, { x: column * COL_W, y: HEADER_H + row * ROW_H });
    }
  }
  const rows = Math.max(1, ...[...columns.values()].map((column) => column.length));
  const width = Math.max(COL_W, chapterIds.length * COL_W);
  const height = HEADER_H + rows * ROW_H;

  const edges: Array<{
    key: string;
    from: { x: number; y: number };
    to: { x: number; y: number };
  }> = [];
  const seen = new Set<string>();
  for (const entry of shown) {
    for (const related of entry.related ?? []) {
      const to = position.get(related);
      const from = position.get(entry.id);
      if (!to || !from) continue;
      const key = [entry.id, related].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ key, from, to });
    }
  }

  return (
    <div className="max-h-[min(60vh,28rem)] min-w-0 overflow-auto">
      {entries.length > shown.length && (
        <p className="hud-meta hud-meta-sub mb-1">
          {shown.length} of {entries.length} entries drawn - search to narrow the graph.
        </p>
      )}
      <div className="relative" style={{ width, height }}>
        <svg
          width={width}
          height={height}
          className="absolute inset-0"
          aria-hidden="true"
          role="presentation"
        >
          {edges.map((edge) => (
            <line
              key={edge.key}
              x1={edge.from.x + NODE_W / 2}
              y1={edge.from.y + NODE_H / 2}
              x2={edge.to.x + NODE_W / 2}
              y2={edge.to.y + NODE_H / 2}
              className="stroke-border"
              strokeWidth={1}
            />
          ))}
        </svg>
        {chapterIds.map((id, column) => (
          <span
            key={id}
            className="hud-meta hud-meta-sub absolute top-0 truncate"
            style={{ left: column * COL_W, width: NODE_W }}
          >
            {id.replace(/^\d+-/, "").replace(/-/g, " ")}
          </span>
        ))}
        {shown.map((entry) => {
          const at = position.get(entry.id);
          if (!at) return null;
          const selected = entry.id === selectedId;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelect(entry.id)}
              title={entry.title}
              aria-current={selected ? "true" : undefined}
              className={cn(
                "absolute flex items-center gap-1.5 border px-1.5 font-data text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/60",
              )}
              style={{ left: at.x, top: at.y, width: NODE_W, height: NODE_H }}
            >
              <span className="shrink-0">{entry.id}</span>
              <span className="min-w-0 truncate opacity-80">{entry.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
