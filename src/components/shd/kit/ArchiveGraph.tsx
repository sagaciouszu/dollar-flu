import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import {
  clampPan,
  IDENTITY_ZOOM,
  ZOOM_LIMITS,
  type ZoomView,
  zoomAt,
  zoomTransform,
} from "@/lib/zoom";
import { type ArchiveEntry, CHAPTERS, type Chapter } from "@/sim/model/archive";
import { BracketButton } from "./BracketButton";

export interface ArchiveGraphProps {
  entries: ArchiveEntry[];
  /** The chapter registry, in display order; defaults to the full registry. */
  chapters?: Chapter[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

const COL_W = 190;
const ROW_H = 34;
const NODE_H = 24;
const NODE_W = 174;
const HEADER_H = 24;
const ZOOM_STEP = 1.25;

/** Most entries the graph draws at once; search narrows it past this. */
export const GRAPH_ENTRY_LIMIT = 60;

/**
 * The archive as an intel graph: chapters are columns, entries stack inside
 * them, and a related id draws an edge between two activated entries. Nodes
 * are real buttons over an SVG edge layer, so the graph keeps the keyboard
 * path the list has. Only entries already visible are drawn - the graph never
 * spoils a sealed entry.
 *
 * The plane zooms and pans as one view: the controls, the wheel and a drag all
 * move the same ZoomView. Zoom never goes below 1, so node text stays at the
 * 12px floor at every zoom.
 */
export function ArchiveGraph({
  entries,
  chapters = CHAPTERS,
  selectedId,
  onSelect,
}: ArchiveGraphProps) {
  // The drawn page only grows: a shorter filtered set is fully drawn by slice,
  // and a longer one keeps whatever the reader already asked to see.
  const [limit, setLimit] = useState(GRAPH_ENTRY_LIMIT);
  const shown = entries.slice(0, limit);
  const columns = new Map<ArchiveEntry["chapter"], ArchiveEntry[]>();
  for (const entry of shown) {
    const column = columns.get(entry.chapter) ?? [];
    column.push(entry);
    columns.set(entry.chapter, column);
  }
  const orderedChapterIds = [...chapters].sort((a, b) => a.order - b.order).map((c) => c.id);
  const chapterIds = [
    ...orderedChapterIds.filter((id) => columns.has(id)),
    ...[...columns.keys()].filter((id) => !orderedChapterIds.includes(id)),
  ];
  const chapterTitles = new Map<string, string>(
    chapters.map((chapter): [string, string] => [chapter.id, chapter.title]),
  );
  const position = new Map<string, { x: number; y: number }>();
  for (const [column, id] of chapterIds.entries()) {
    for (const [row, entry] of (columns.get(id) ?? []).entries()) {
      position.set(entry.id, { x: column * COL_W, y: HEADER_H + row * ROW_H });
    }
  }
  const rows = Math.max(1, ...[...columns.values()].map((column) => column.length));
  const width = Math.max(COL_W, chapterIds.length * COL_W);
  const height = HEADER_H + rows * ROW_H;
  const frame: [number, number] = [width, height];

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

  const [view, setView] = useState<ZoomView>(IDENTITY_ZOOM);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      setView((current) =>
        clampPan(zoomAt(current, factor, [width / 2, height / 2], [width, height], ZOOM_LIMITS), [
          width,
          height,
        ]),
      );
    };
    pane.addEventListener("wheel", onWheel, { passive: false });
    return () => pane.removeEventListener("wheel", onWheel);
  }, [width, height]);

  const zoomBy = (factor: number) =>
    setView((current) =>
      clampPan(zoomAt(current, factor, [width / 2, height / 2], frame, ZOOM_LIMITS), frame),
    );

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragging(true);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    setView((current) => clampPan({ ...current, x: current.x + dx, y: current.y + dy }, frame));
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="hud-meta hud-meta-sub tabular-nums">{Math.round(view.k * 100)}%</span>
        <div className="flex items-center gap-1">
          <BracketButton
            size="sm"
            variant="ghost"
            aria-label="Zoom out"
            disabled={view.k <= ZOOM_LIMITS.min}
            onClick={() => zoomBy(1 / ZOOM_STEP)}
          >
            −
          </BracketButton>
          <BracketButton
            size="sm"
            variant="ghost"
            aria-label="Zoom in"
            disabled={view.k >= ZOOM_LIMITS.max}
            onClick={() => zoomBy(ZOOM_STEP)}
          >
            +
          </BracketButton>
          <BracketButton
            size="sm"
            variant="ghost"
            aria-label="Fit graph"
            onClick={() => setView(IDENTITY_ZOOM)}
          >
            FIT
          </BracketButton>
        </div>
      </div>
      <div
        ref={paneRef}
        data-testid="archive-graph-pane"
        className={cn(
          "max-h-[min(60vh,28rem)] min-w-0 touch-none overflow-auto",
          dragging ? "cursor-grabbing" : "cursor-grab",
        )}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        {entries.length > shown.length && (
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="hud-meta hud-meta-sub">
              {shown.length} of {entries.length} entries drawn - search to narrow the graph.
            </p>
            <BracketButton
              size="sm"
              variant="ghost"
              onClick={() => setLimit((current) => current + GRAPH_ENTRY_LIMIT)}
            >
              Draw {Math.min(GRAPH_ENTRY_LIMIT, entries.length - shown.length)} more
            </BracketButton>
          </div>
        )}
        <div
          data-testid="archive-graph-plane"
          data-zoom={view.k}
          data-pan={`${view.x},${view.y}`}
          className={cn(
            "relative",
            !reduced && "transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
          )}
          style={{ width, height, transform: zoomTransform(view, frame) }}
        >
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
              {chapterTitles.get(id) ?? id.replace(/^\d+-/, "").replace(/-/g, " ")}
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
                data-entry-node=""
                onPointerDown={(event) => event.stopPropagation()}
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
    </div>
  );
}
