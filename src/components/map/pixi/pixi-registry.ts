/**
 * Drops registry entries whose key is no longer live and destroys their
 * display objects. Without it a map-level change leaves the previous level's
 * shapes and labels drawn under the new ones.
 */
export function pruneStale<T extends { destroy: () => void }>(
  registry: Map<string, T>,
  live: ReadonlySet<string>,
): void {
  for (const [id, entry] of registry) {
    if (live.has(id)) continue;
    entry.destroy();
    registry.delete(id);
  }
}
