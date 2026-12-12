/**
 * The archive codex across runs. Entries activated in any run stay filed, so
 * a new scenario opens with what the player has already read. The view takes
 * the merged set as an argument; this module is the only place that touches
 * storage.
 */
const KEY = "dollar-flu:archive-unlocked";

/** Everything filed in earlier runs. A corrupt or unavailable store reads empty. */
export function loadArchiveUnlocks(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set();
  }
}

/** File these ids and return the whole codex. Persistence failures are silent. */
export function mergeArchiveUnlocks(ids: Iterable<string>): Set<string> {
  const all = loadArchiveUnlocks();
  for (const id of ids) all.add(id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify([...all]));
    } catch {
      // Private mode or quota: the run keeps its own set.
    }
  }
  return all;
}
