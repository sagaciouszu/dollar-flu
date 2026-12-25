import { type KeyboardEvent, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { type ArchiveSort, sortArchive } from "@/lib/archive-view";
import { cn } from "@/lib/utils";
import type { ArchiveEntry, Chapter } from "@/sim/model/archive";
import { ArchiveCard } from "./ArchiveCard";
import { ArchiveGraph } from "./ArchiveGraph";
import { BracketButton } from "./BracketButton";
import { TabStrip } from "./TabStrip";

export interface ArchiveIndexProps {
  entries: ArchiveEntry[];
  chapters: Chapter[];
  selectedId?: string;
  onSelect: (id: string) => void;
  /** Entries activated in this run, forwarded to the crosslink filter. */
  activated?: ReadonlySet<string>;
  /** Full catalog entries, used to compute total counts for sealed chapters. */
  allEntries?: ArchiveEntry[];
  className?: string;
}

interface EntryButtonProps {
  entry: ArchiveEntry;
  marked: boolean;
  onSelect: (id: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

const VIEW_TABS = [
  { id: "index", label: "INDEX" },
  { id: "graph", label: "GRAPH" },
];

const SORT_TABS = [
  { id: "category", label: "CATEGORY" },
  { id: "chronology", label: "CHRONOLOGY" },
];

/**
 * One archive entry row, shared by known chapters and orphan chapters so
 * the selected cue (orange left bracket plus font-medium/text-foreground)
 * cannot diverge between the two loops.
 */
function EntryButton({ entry, marked, onSelect, onKeyDown }: EntryButtonProps) {
  return (
    <li>
      <button
        type="button"
        data-entry-id={entry.id}
        data-selected={marked ? "" : undefined}
        aria-current={marked ? "true" : undefined}
        onClick={() => onSelect(entry.id)}
        onKeyDown={onKeyDown}
        className={cn(
          "relative flex w-full cursor-pointer flex-col gap-0.5 border-b border-border py-1.5 pr-2 pl-4 text-left transition-colors outline-none last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
          marked && "font-medium text-foreground",
        )}
      >
        {marked && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-0 w-2 border-y border-l-2 border-primary"
          />
        )}
        <span className="hud-meta hud-value">{entry.id}</span>
        <span className="text-sm break-words">{entry.title}</span>
      </button>
    </li>
  );
}

/**
 * The chaptered archive: a two-column index and detail under one sort
 * control (SORT: CATEGORY | CHRONOLOGY, a text tab strip). Category orders
 * chapters by their order field - never insertion - and entries keep their
 * given order inside a chapter; chronology orders every entry by in-universe
 * time (timelineOrder, falling back to registry order). Selection is by id,
 * so the selected entry survives a sort change. The left column lists entry
 * buttons; the selected entry carries data-selected and the same orange left
 * bracket as DataList, moves with ArrowUp/ArrowDown, and activates with
 * Enter/Space (native button keys). The right column is the selected entry's
 * ArchiveCard, falling back to the first entry in the current sort when
 * selectedId matches nothing.
 */
export function ArchiveIndex({
  entries,
  chapters,
  selectedId,
  onSelect,
  activated,
  allEntries,
  className,
}: ArchiveIndexProps) {
  const [sort, setSort] = useState<ArchiveSort>("category");
  const [view, setView] = useState<"index" | "graph">("index");
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const orderedChapters = [...chapters].sort((a, b) => a.order - b.order);
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? entries.filter((entry) =>
        [entry.id, entry.title, entry.body, entry.subject.id].some((value) =>
          value.toLowerCase().includes(needle),
        ),
      )
    : entries;
  const sorted = sortArchive(filtered, sort);
  const byChapter = new Map<string, ArchiveEntry[]>();
  for (const chapter of orderedChapters) byChapter.set(chapter.id, []);
  for (const entry of sorted) {
    const bucket = byChapter.get(entry.chapter);
    if (bucket) bucket.push(entry);
    else byChapter.set(entry.chapter, [entry]);
  }
  // Chapters present only in entries still render, after the known ones.
  const orphanChapters = [...byChapter.keys()].filter(
    (id) => !orderedChapters.some((c) => c.id === id),
  );

  const openedChapters = orderedChapters.filter((chapter) =>
    entries.some((entry) => entry.chapter === chapter.id),
  ).length;
  const orderedEntries =
    sort === "chronology"
      ? sorted
      : orderedChapters.flatMap((chapter) => byChapter.get(chapter.id) ?? []);
  const selected =
    sorted.find((entry) => entry.id === selectedId) ?? orderedEntries[0] ?? sorted[0] ?? null;

  function handleEntryKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>("[data-entry-id]") ?? [],
    );
    const index = buttons.indexOf(event.currentTarget);
    if (index === -1) return;
    event.preventDefault();
    const next =
      buttons[
        event.key === "ArrowDown" ? Math.min(index + 1, buttons.length - 1) : Math.max(index - 1, 0)
      ];
    next?.focus();
    const id = next?.getAttribute("data-entry-id");
    if (id) onSelect(id);
  }

  if (entries.length === 0) {
    return (
      <div className={cn("flex flex-col items-start gap-2 py-4", className)}>
        <p className="hud-title text-sm font-semibold">No archive entries</p>
        <p className="text-sm text-muted-foreground">Nothing has been filed in this archive yet.</p>
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)}>
      <p data-testid="codex-line" className="hud-meta hud-meta-sub">
        CODEX · {openedChapters} OF {orderedChapters.length} CHAPTERS OPENED · {entries.length}{" "}
        ENTRIES FILED
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="hud-meta hud-meta-sub">SORT:</span>
        <TabStrip
          className="min-w-0"
          tabs={SORT_TABS}
          value={sort}
          onValueChange={(id) => setSort(id as ArchiveSort)}
        />
        <span className="hud-meta hud-meta-sub">VIEW:</span>
        <TabStrip
          className="min-w-0"
          tabs={VIEW_TABS}
          value={view}
          onValueChange={(id) => setView(id === "graph" ? "graph" : "index")}
        />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label htmlFor="archive-search" className="hud-meta hud-meta-sub">
          FIND:
        </label>
        <Input
          id="archive-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ID, title or entry text"
          aria-label="Search archive"
          className="h-7 max-w-xs font-data text-xs"
        />
        {needle && (
          <span className="hud-meta hud-meta-sub tabular-nums" aria-live="polite">
            {filtered.length} OF {entries.length}
          </span>
        )}
        {query && (
          <BracketButton size="sm" variant="ghost" onClick={() => setQuery("")}>
            CLEAR
          </BracketButton>
        )}
      </div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-4">
          <p className="hud-title text-sm font-semibold">No entries match "{query.trim()}"</p>
          <p className="text-sm text-muted-foreground">
            Search ids, titles and entry text, or clear the filter.
          </p>
          <BracketButton size="sm" variant="solid" onClick={() => setQuery("")}>
            CLEAR SEARCH
          </BracketButton>
        </div>
      ) : view === "graph" ? (
        <div
          data-testid="archive-graph-layout"
          className="flex min-w-0 flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] xl:items-start"
        >
          <ArchiveGraph
            entries={sorted}
            chapters={orderedChapters}
            selectedId={selected?.id}
            onSelect={onSelect}
          />
          <div
            data-testid="archive-graph-detail"
            className="max-h-56 min-w-0 overflow-y-auto border-border/60 border-t pt-3 xl:max-h-[70vh] xl:border-t-0 xl:border-l xl:pl-4"
          >
            {selected && <ArchiveCard entry={selected} onOpen={onSelect} activated={activated} />}
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <div ref={listRef} className="flex min-w-0 flex-col gap-4">
            {sort === "chronology" ? (
              <ul aria-label="Chronology" className="flex flex-col">
                {sorted.map((entry) => (
                  <EntryButton
                    key={entry.id}
                    entry={entry}
                    marked={entry.id === selected?.id}
                    onSelect={onSelect}
                    onKeyDown={handleEntryKeyDown}
                  />
                ))}
              </ul>
            ) : (
              <>
                {orderedChapters.map((chapter) => {
                  const chapterEntries = byChapter.get(chapter.id) ?? [];
                  const unlockedCount = chapterEntries.length;
                  const totalCount =
                    allEntries?.filter((e) => e.chapter === chapter.id).length ?? unlockedCount;
                  const isSealed = unlockedCount === 0;
                  const displayTitle = isSealed
                    ? `CHAPTER ${chapter.order} · SEALED`
                    : chapter.title;
                  const displayCount = isSealed ? totalCount : unlockedCount;
                  return (
                    <section
                      key={chapter.id}
                      aria-labelledby={`archive-chapter-${chapter.id}`}
                      className="flex flex-col gap-1"
                    >
                      <h4
                        id={`archive-chapter-${chapter.id}`}
                        className="hud-title text-sm font-semibold"
                      >
                        {displayTitle} <span className="hud-value">({displayCount})</span>
                      </h4>
                      {chapter.summary && (
                        <p className="text-xs text-muted-foreground">{chapter.summary}</p>
                      )}
                      {unlockedCount === 0 ? (
                        <p className="text-xs text-muted-foreground">No entries</p>
                      ) : (
                        <ul className="flex flex-col">
                          {chapterEntries.map((entry) => (
                            <EntryButton
                              key={entry.id}
                              entry={entry}
                              marked={entry.id === selected?.id}
                              onSelect={onSelect}
                              onKeyDown={handleEntryKeyDown}
                            />
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
                {orphanChapters.map((chapterId) => (
                  <section key={chapterId} className="flex flex-col gap-1">
                    <ul className="flex flex-col">
                      {(byChapter.get(chapterId) ?? []).map((entry) => (
                        <EntryButton
                          key={entry.id}
                          entry={entry}
                          marked={entry.id === selected?.id}
                          onSelect={onSelect}
                          onKeyDown={handleEntryKeyDown}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </>
            )}
          </div>
          <div className="min-w-0">
            {selected && <ArchiveCard entry={selected} onOpen={onSelect} activated={activated} />}
          </div>
        </div>
      )}
    </div>
  );
}
