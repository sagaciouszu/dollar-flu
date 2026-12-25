import { ARCHIVE_ENTRIES, type ArchiveEntry, CHAPTERS } from "@/sim/model/archive";

/** How the archive index orders its entries: by chapter or by in-universe time. */
export type ArchiveSort = "category" | "chronology";

const REGISTRY_INDEX = new Map(ARCHIVE_ENTRIES.map((entry, index) => [entry.id, index]));
const CHAPTER_ORDER = new Map(CHAPTERS.map((chapter) => [chapter.id, chapter.order]));

/**
 * Only the entries activated in this run. Takes the activated set as an
 * argument and never reads storage, so a persistent collection can be merged
 * at the call site without changing this filter.
 */
export function visibleArchive(
  entries: ArchiveEntry[],
  activated: ReadonlySet<string>,
): ArchiveEntry[] {
  return entries.filter((entry) => activated.has(entry.id));
}

/**
 * Category groups by CHAPTERS order then entry order; chronology is
 * chapter-first, then timelineOrder (falling back to registry order). A
 * global timeline sort let a single bad timelineOrder file a Dark Zone or
 * Response document inside Chapter I - the continuity audit's S14 - so the
 * chapter is the outer key and the timeline only orders within it. Returns a
 * new array and leaves the input untouched.
 */
export function sortArchive(entries: ArchiveEntry[], sort: ArchiveSort): ArchiveEntry[] {
  const indexed = entries.map((entry, index) => ({ entry, index }));
  const registryOf = (item: { entry: ArchiveEntry; index: number }): number =>
    REGISTRY_INDEX.get(item.entry.id) ?? item.index;

  if (sort === "chronology") {
    return indexed
      .sort((a, b) => {
        const aChapter = CHAPTER_ORDER.get(a.entry.chapter) ?? Number.MAX_SAFE_INTEGER;
        const bChapter = CHAPTER_ORDER.get(b.entry.chapter) ?? Number.MAX_SAFE_INTEGER;
        if (aChapter !== bChapter) return aChapter - bChapter;
        return (a.entry.timelineOrder ?? registryOf(a)) - (b.entry.timelineOrder ?? registryOf(b));
      })
      .map(({ entry }) => entry);
  }

  return indexed
    .sort((a, b) => {
      const aChapter = CHAPTER_ORDER.get(a.entry.chapter) ?? Number.MAX_SAFE_INTEGER;
      const bChapter = CHAPTER_ORDER.get(b.entry.chapter) ?? Number.MAX_SAFE_INTEGER;
      if (aChapter !== bChapter) return aChapter - bChapter;
      return registryOf(a) - registryOf(b);
    })
    .map(({ entry }) => entry);
}
